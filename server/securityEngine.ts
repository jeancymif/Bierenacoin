import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

export type ManagedPageId =
  | 'map'
  | 'prices'
  | 'happy_hours'
  | 'favorites'
  | 'stats'
  | 'download'
  | 'about'
  | 'best_spot'
  | 'partners';

export interface PublicPagesConfig {
  enabledPages: Record<ManagedPageId, boolean>;
  chatbotEnabled: boolean;
  maintenanceMode: boolean;
  announcementBanner: string;
  updatedAt: string;
}

export interface SecurityPolicyConfig {
  wafEnabled: boolean;
  autoBanEnabled: boolean;
  strictValidation: boolean;
  maxRequestsPerMinute: number;
  banDurationMinutes: number;
  maxFailedLoginsBeforeBan: number;
}

export type AttackCategory =
  | 'SQL_INJECTION'
  | 'XSS_INJECTION'
  | 'PATH_TRAVERSAL'
  | 'COMMAND_INJECTION'
  | 'PROTOTYPE_POLLUTION'
  | 'BRUTE_FORCE'
  | 'RATE_LIMIT_FLOOD';

export interface SecurityIncident {
  id: string;
  timestamp: string;
  ipMasked: string;
  method: string;
  path: string;
  category: AttackCategory;
  severity: 'high' | 'critical' | 'medium';
  action: 'BLOCKED_403' | 'AUTO_BANNED' | 'RATE_LIMITED_429';
  detail: string;
}

export interface BlockedIpEntry {
  ipMasked: string;
  ipHash: string;
  reason: string;
  blockedAt: string;
  expiresAt: string;
  hits: number;
}

export interface AuditCheckItem {
  id: string;
  label: string;
  category: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface SecurityAuditReport {
  generatedAt: string;
  score: number;
  totalInspectedRequests: number;
  totalBlockedAttacks: number;
  activeBannedIpsCount: number;
  policy: SecurityPolicyConfig;
  checks: AuditCheckItem[];
  incidents: SecurityIncident[];
  blockedIps: BlockedIpEntry[];
}

interface PersistedAdminState {
  claimedPasswordHash?: string;
  pagesConfig: PublicPagesConfig;
  securityPolicy: SecurityPolicyConfig;
  incidents: SecurityIncident[];
  totalInspectedRequests: number;
  totalBlockedAttacks: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = path.join(DATA_DIR, 'security-state.json');

// Session signing secret: uses env var if provided, otherwise ephemeral random 32-byte key in memory
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const DEFAULT_PAGES_CONFIG: PublicPagesConfig = {
  enabledPages: {
    map: true,
    prices: true,
    happy_hours: true,
    favorites: true,
    stats: true,
    download: true,
    about: true,
    best_spot: true,
    partners: true,
  },
  chatbotEnabled: true,
  maintenanceMode: false,
  announcementBanner: '',
  updatedAt: new Date().toISOString(),
};

const DEFAULT_SECURITY_POLICY: SecurityPolicyConfig = {
  wafEnabled: true,
  autoBanEnabled: true,
  strictValidation: true,
  maxRequestsPerMinute: 120,
  banDurationMinutes: 15,
  maxFailedLoginsBeforeBan: 5,
};

function loadPersistedState(): PersistedAdminState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedAdminState>;
      return {
        claimedPasswordHash:
          typeof parsed.claimedPasswordHash === 'string'
            ? parsed.claimedPasswordHash
            : undefined,
        pagesConfig: {
          ...DEFAULT_PAGES_CONFIG,
          ...(parsed.pagesConfig ?? {}),
          enabledPages: {
            ...DEFAULT_PAGES_CONFIG.enabledPages,
            ...(parsed.pagesConfig?.enabledPages ?? {}),
          },
        },
        securityPolicy: {
          ...DEFAULT_SECURITY_POLICY,
          ...(parsed.securityPolicy ?? {}),
        },
        incidents: Array.isArray(parsed.incidents) ? parsed.incidents.slice(0, 80) : [],
        totalInspectedRequests:
          typeof parsed.totalInspectedRequests === 'number'
            ? parsed.totalInspectedRequests
            : 0,
        totalBlockedAttacks:
          typeof parsed.totalBlockedAttacks === 'number'
            ? parsed.totalBlockedAttacks
            : 0,
      };
    }
  } catch {
    // Fallback to clean defaults if state file is unreadable
  }
  return {
    pagesConfig: { ...DEFAULT_PAGES_CONFIG },
    securityPolicy: { ...DEFAULT_SECURITY_POLICY },
    incidents: [],
    totalInspectedRequests: 0,
    totalBlockedAttacks: 0,
  };
}

function savePersistedState(state: PersistedAdminState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
  } catch {
    // Non-fatal in read-only runtimes; in-memory state remains authoritative
  }
}

const state: PersistedAdminState = loadPersistedState();

// In-memory brute-force & WAF auto-ban registries
const ipRateWindows = new Map<string, number[]>();
const ipStrikeCounts = new Map<string, { count: number; lastAt: number }>();
const failedLoginAttempts = new Map<string, { count: number; lastAt: number }>();
const bannedIps = new Map<
  string,
  { ipMasked: string; reason: string; blockedAt: number; expiresAt: number; hits: number }
>();

export function maskIp(ip: string): string {
  if (!ip) return 'inconnue';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.***.***` : 'ipv4-masquee';
  }
  return `${ip.slice(0, 8)}:**`;
}

export function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(`${SESSION_SECRET}:${ip}`).digest('hex').slice(0, 16);
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasscodeHash(passcode: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = crypto.scryptSync(passcode, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function isEnvPasscodeConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE?.trim());
}

export function hasAdminCredentialConfigured(): boolean {
  return isEnvPasscodeConfigured() || Boolean(state.claimedPasswordHash);
}

export function claimFirstRunAdminPasscode(passcode: string): { ok: boolean; error?: string } {
  if (isEnvPasscodeConfigured()) {
    return {
      ok: false,
      error: 'Un mot de passe administrateur est déjà configuré via les variables serveur.',
    };
  }
  if (state.claimedPasswordHash) {
    return {
      ok: false,
      error: 'Le compte administrateur a déjà été initialisé.',
    };
  }
  state.claimedPasswordHash = hashPasscode(passcode);
  savePersistedState(state);
  return { ok: true };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    // Compare fixed-length SHA-256 digests to avoid timing leaks on length mismatch
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (state.claimedPasswordHash) {
    return verifyPasscodeHash(passcode, state.claimedPasswordHash);
  }
  return false;
}

interface AdminTokenPayload {
  sub: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

export function issueAdminToken(): { token: string; expiresAt: string } {
  const now = Date.now();
  const exp = now + 2 * 60 * 60 * 1000; // 2 hours
  const payload: AdminTokenPayload = {
    sub: 'admin',
    iat: now,
    exp,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return {
    token: `${encoded}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyAdminToken(token: string): boolean {
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return false;
  try {
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as AdminTokenPayload;
    return payload.sub === 'admin' && typeof payload.exp === 'number' && payload.exp > Date.now();
  } catch {
    return false;
  }
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Session administrateur expirée ou invalide.' });
    return;
  }
  next();
}

interface AttackSignature {
  category: AttackCategory;
  severity: 'high' | 'critical' | 'medium';
  label: string;
  regex: RegExp;
}

const ATTACK_SIGNATURES: AttackSignature[] = [
  {
    category: 'SQL_INJECTION',
    severity: 'critical',
    label: 'Injection SQL détectée',
    regex:
      /(\bunion\b\s+\bselect\b|\bselect\b\s+.*\bfrom\b|\bdrop\b\s+\btable\b|\binsert\b\s+\binto\b|'\s*(or|and)\s*['\d]+\s*=\s*['\d]+|\bsleep\s*\(\s*\d+\s*\)|;\s*--)/i,
  },
  {
    category: 'XSS_INJECTION',
    severity: 'high',
    label: 'Script XSS malveillant détecté',
    regex:
      /(<\s*script\b|javascript\s*:|on(error|load|click|mouseover|focus)\s*=|<\s*iframe\b|document\.cookie|window\.location\s*=)/i,
  },
  {
    category: 'PATH_TRAVERSAL',
    severity: 'critical',
    label: 'Tentative de traversée de répertoire / lecture sensible',
    regex: /(\.\.[\\/]|\/etc\/passwd|\/proc\/self|\.env\b|\.git\/)/i,
  },
  {
    category: 'COMMAND_INJECTION',
    severity: 'critical',
    label: 'Tentative d’injection de commande système ou SSRF',
    regex: /(;\s*(rm|cat|wget|curl|bash|sh)\b|\$\(\s*[^)]+\)|169\.254\.169\.254)/i,
  },
  {
    category: 'PROTOTYPE_POLLUTION',
    severity: 'high',
    label: 'Tentative de pollution de prototype JSON',
    regex: /(__proto__|constructor\s*\.\s*prototype|\["constructor"\])/i,
  },
];

export function detectAttackSignature(input: string): AttackSignature | null {
  if (!input) return null;
  let decoded = input;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    decoded = input;
  }
  for (const sig of ATTACK_SIGNATURES) {
    if (sig.regex.test(input) || sig.regex.test(decoded)) {
      return sig;
    }
  }
  return null;
}

function recordIncident(incident: Omit<SecurityIncident, 'id' | 'timestamp'>): void {
  const full: SecurityIncident = {
    ...incident,
    id: `inc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
  };
  state.totalBlockedAttacks += 1;
  state.incidents = [full, ...state.incidents].slice(0, 80);
  savePersistedState(state);
}

function registerStrikeAndMaybeBan(ip: string, reason: string): boolean {
  if (!state.securityPolicy.autoBanEnabled) return false;
  const key = hashIp(ip);
  const now = Date.now();
  const prev = ipStrikeCounts.get(key);
  const count = prev && now - prev.lastAt < 10 * 60 * 1000 ? prev.count + 1 : 1;
  ipStrikeCounts.set(key, { count, lastAt: now });

  if (count >= 3) {
    const durationMs = state.securityPolicy.banDurationMinutes * 60 * 1000;
    bannedIps.set(key, {
      ipMasked: maskIp(ip),
      reason,
      blockedAt: now,
      expiresAt: now + durationMs,
      hits: 1,
    });
    return true;
  }
  return false;
}

export function recordFailedAdminLogin(ip: string): { bannedNow: boolean } {
  const key = hashIp(ip);
  const now = Date.now();
  const prev = failedLoginAttempts.get(key);
  const count = prev && now - prev.lastAt < 10 * 60 * 1000 ? prev.count + 1 : 1;
  failedLoginAttempts.set(key, { count, lastAt: now });

  if (
    state.securityPolicy.autoBanEnabled &&
    count >= state.securityPolicy.maxFailedLoginsBeforeBan
  ) {
    const durationMs = state.securityPolicy.banDurationMinutes * 60 * 1000;
    bannedIps.set(key, {
      ipMasked: maskIp(ip),
      reason: 'Force brute sur connexion Admin',
      blockedAt: now,
      expiresAt: now + durationMs,
      hits: count,
    });
    recordIncident({
      ipMasked: maskIp(ip),
      method: 'POST',
      path: '/api/admin/login',
      category: 'BRUTE_FORCE',
      severity: 'critical',
      action: 'AUTO_BANNED',
      detail: `${count} tentatives de connexion échouées — IP bloquée automatiquement.`,
    });
    return { bannedNow: true };
  }

  recordIncident({
    ipMasked: maskIp(ip),
    method: 'POST',
    path: '/api/admin/login',
    category: 'BRUTE_FORCE',
    severity: 'medium',
    action: 'BLOCKED_403',
    detail: `Mot de passe administrateur invalide (tentative ${count}).`,
  });
  return { bannedNow: false };
}

export function clearFailedAdminLogin(ip: string): void {
  failedLoginAttempts.delete(hashIp(ip));
}

/**
 * Middleware Express de sécurité en temps réel :
 * - En-têtes HTTP de sécurité stricts compatibles iframe + Google Maps
 * - Vérification de bannissement automatique IP
 * - Limitation de débit anti-flood sur les routes API
 * - Inspection WAF des payloads/URL contre SQLi, XSS, traversée de chemin, injection commande & prototype pollution
 */
export function securityShieldMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Real security HTTP headers on every response
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), payment=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://maps.googleapis.com https://maps.gstatic.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://*.googleapis.com https://*.gstatic.com https://*.googleusercontent.com",
      "connect-src 'self' https://maps.googleapis.com https://places.googleapis.com https://routes.googleapis.com https://*.gstatic.com ws: wss:",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; ')
  );

  // Skip static Vite internal HMR modules for inspection speed, inspect all API and page requests
  const isApiRequest = req.path.startsWith('/api/');
  const isViteInternal =
    req.path.startsWith('/@') ||
    req.path.startsWith('/src/') ||
    req.path.startsWith('/node_modules/');

  if (isViteInternal) {
    next();
    return;
  }

  state.totalInspectedRequests += 1;

  const clientIp = req.ip || 'unknown';
  const ipHashKey = hashIp(clientIp);
  const now = Date.now();

  // 1. Check active auto-ban for API routes
  const banEntry = bannedIps.get(ipHashKey);
  if (banEntry) {
    if (banEntry.expiresAt > now) {
      if (isApiRequest) {
        banEntry.hits += 1;
        res.status(403).json({
          error:
            'Accès temporairement bloqué par la protection automatique suite à une activité suspecte.',
        });
        return;
      }
    } else {
      bannedIps.delete(ipHashKey);
    }
  }

  // 2. Global API flood rate limiting
  if (isApiRequest) {
    const windowStart = now - 60_000;
    const recent = (ipRateWindows.get(ipHashKey) ?? []).filter((ts) => ts > windowStart);
    if (recent.length >= state.securityPolicy.maxRequestsPerMinute) {
      ipRateWindows.set(ipHashKey, recent);
      recordIncident({
        ipMasked: maskIp(clientIp),
        method: req.method,
        path: req.path,
        category: 'RATE_LIMIT_FLOOD',
        severity: 'high',
        action: 'RATE_LIMITED_429',
        detail: `Seuil dépassé (${state.securityPolicy.maxRequestsPerMinute} req/min).`,
      });
      res.status(429).json({
        error: 'Trop de requêtes détectées. Protection anti-flood activée.',
      });
      return;
    }
    recent.push(now);
    ipRateWindows.set(ipHashKey, recent);
  }

  // 3. WAF signature inspection on URL, query, and body (excluding admin audit probe route which runs self-check)
  if (state.securityPolicy.wafEnabled && req.path !== '/api/admin/audit/probe') {
    const serializedBody =
      req.body && typeof req.body === 'object' ? JSON.stringify(req.body) : '';
    const candidateSurface = `${req.originalUrl}\n${serializedBody}`;
    const detected = detectAttackSignature(candidateSurface);

    if (detected) {
      const bannedNow = registerStrikeAndMaybeBan(clientIp, detected.label);
      recordIncident({
        ipMasked: maskIp(clientIp),
        method: req.method,
        path: req.path.slice(0, 120),
        category: detected.category,
        severity: detected.severity,
        action: bannedNow ? 'AUTO_BANNED' : 'BLOCKED_403',
        detail: `${detected.label}${bannedNow ? ' — IP bannie automatiquement.' : ''}`,
      });

      res.status(403).json({
        error: 'Requête bloquée automatiquement par le pare-feu applicatif (WAF).',
        category: detected.category,
      });
      return;
    }
  }

  next();
}

export function getPublicPagesConfig(): PublicPagesConfig {
  return state.pagesConfig;
}

export function updatePublicPagesConfig(nextConfig: PublicPagesConfig): PublicPagesConfig {
  state.pagesConfig = {
    ...nextConfig,
    updatedAt: new Date().toISOString(),
  };
  savePersistedState(state);
  return state.pagesConfig;
}

export function getSecurityPolicy(): SecurityPolicyConfig {
  return state.securityPolicy;
}

export function updateSecurityPolicy(nextPolicy: SecurityPolicyConfig): SecurityPolicyConfig {
  state.securityPolicy = { ...nextPolicy };
  savePersistedState(state);
  return state.securityPolicy;
}

export function unbanIpByHash(ipHash: string): boolean {
  return bannedIps.delete(ipHash);
}

export function runAutomatedSecurityAudit(): SecurityAuditReport {
  const now = Date.now();
  const activeBannedList: BlockedIpEntry[] = [];
  for (const [key, entry] of bannedIps.entries()) {
    if (entry.expiresAt > now) {
      activeBannedList.push({
        ipMasked: entry.ipMasked,
        ipHash: key,
        reason: entry.reason,
        blockedAt: new Date(entry.blockedAt).toISOString(),
        expiresAt: new Date(entry.expiresAt).toISOString(),
        hits: entry.hits,
      });
    } else {
      bannedIps.delete(key);
    }
  }

  const checks: AuditCheckItem[] = [
    {
      id: 'waf_shield',
      label: 'Pare-feu applicatif (WAF) & blocage auto',
      category: 'Protection active',
      status: state.securityPolicy.wafEnabled ? 'pass' : 'fail',
      detail: state.securityPolicy.wafEnabled
        ? 'SQLi, XSS, traversée de chemin, injection commande et pollution prototype bloqués automatiquement.'
        : 'Le WAF est désactivé — réactivez-le immédiatement.',
    },
    {
      id: 'autoban_bruteforce',
      label: 'Bannissement automatique & anti-brute-force',
      category: 'Contrôle d’accès',
      status: state.securityPolicy.autoBanEnabled ? 'pass' : 'warn',
      detail: state.securityPolicy.autoBanEnabled
        ? `IP bannie ${state.securityPolicy.banDurationMinutes} min après ${state.securityPolicy.maxFailedLoginsBeforeBan} échecs ou 3 attaques WAF.`
        : 'Bannissement automatique désactivé.',
    },
    {
      id: 'admin_credential',
      label: 'Mot de passe Administrateur chiffré (scrypt / secret)',
      category: 'Authentification',
      status: hasAdminCredentialConfigured() ? 'pass' : 'warn',
      detail: isEnvPasscodeConfigured()
        ? 'Mot de passe géré via variable serveur sécurisée (ADMIN_PASSCODE).'
        : state.claimedPasswordHash
          ? 'Compte administrateur protégé par hachage scrypt salé côté serveur.'
          : 'Aucun mot de passe admin encore défini.',
    },
    {
      id: 'gemini_key_boundary',
      label: 'Clé Gemini API isolée côté serveur',
      category: 'Secrets',
      status: process.env.GEMINI_API_KEY?.trim() ? 'pass' : 'warn',
      detail: process.env.GEMINI_API_KEY?.trim()
        ? 'La clé GEMINI_API_KEY est strictement utilisée par le proxy Express /api/chat.'
        : 'GEMINI_API_KEY absente de l’environnement serveur.',
    },
    {
      id: 'security_headers',
      label: 'En-têtes HTTP (CSP, nosniff, Referrer, Permissions)',
      category: 'Durcissement navigateur',
      status: 'pass',
      detail: 'Content-Security-Policy, X-Content-Type-Options et Permissions-Policy appliqués sur chaque réponse.',
    },
    {
      id: 'input_validation',
      label: 'Validation stricte des entrées (Zod) & limite JSON 16 Ko',
      category: 'Intégrité des données',
      status: state.securityPolicy.strictValidation ? 'pass' : 'warn',
      detail: 'Validation stricte des formulaires, payloads API et limite anti-saturation activée.',
    },
  ];

  const earned = checks.reduce((acc, c) => {
    if (c.status === 'pass') return acc + 1;
    if (c.status === 'warn') return acc + 0.5;
    return acc;
  }, 0);
  const score = Math.round((earned / checks.length) * 100);

  return {
    generatedAt: new Date().toISOString(),
    score,
    totalInspectedRequests: state.totalInspectedRequests,
    totalBlockedAttacks: state.totalBlockedAttacks,
    activeBannedIpsCount: activeBannedList.length,
    policy: { ...state.securityPolicy },
    checks,
    incidents: state.incidents.slice(0, 40),
    blockedIps: activeBannedList,
  };
}

export function testWafProbePayload(
  ip: string,
  attackType: 'SQL_INJECTION' | 'XSS_INJECTION' | 'PATH_TRAVERSAL'
): { blocked: boolean; category: AttackCategory; detail: string } {
  const sampleMap: Record<'SQL_INJECTION' | 'XSS_INJECTION' | 'PATH_TRAVERSAL', string> = {
    SQL_INJECTION: "/api/search?q=' OR 1=1 UNION SELECT * FROM users --",
    XSS_INJECTION: '<script>document.cookie</script>',
    PATH_TRAVERSAL: '/api/files?path=../../etc/passwd',
  };
  const payload = sampleMap[attackType];
  const sig = detectAttackSignature(payload);
  if (sig && state.securityPolicy.wafEnabled) {
    recordIncident({
      ipMasked: maskIp(ip),
      method: 'PROBE',
      path: '/api/admin/audit/probe',
      category: sig.category,
      severity: sig.severity,
      action: 'BLOCKED_403',
      detail: `Test de vérification WAF : ${sig.label} (bloqué avec succès).`,
    });
    return {
      blocked: true,
      category: sig.category,
      detail: `${sig.label} — bloqué automatiquement par le WAF.`,
    };
  }
  return {
    blocked: false,
    category: attackType,
    detail: 'Le WAF est actuellement désactivé : la sonde n’a pas été bloquée.',
  };
}
