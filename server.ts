import 'dotenv/config';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { z } from 'zod';
import {
  claimFirstRunAdminPasscode,
  clearFailedAdminLogin,
  getPublicPagesConfig,
  hasAdminCredentialConfigured,
  isEnvPasscodeConfigured,
  issueAdminToken,
  recordFailedAdminLogin,
  requireAdminAuth,
  runAutomatedSecurityAudit,
  securityShieldMiddleware,
  testWafProbePayload,
  unbanIpByHash,
  updatePublicPagesConfig,
  updateSecurityPolicy,
  verifyAdminPasscode,
  verifyAdminToken,
} from './server/securityEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().trim().min(1).max(600),
      })
    )
    .min(1)
    .max(10),
  context: z
    .object({
      activeCommune: z.string().trim().max(60).optional(),
      visibleSpotsCount: z.number().int().min(0).max(500).optional(),
      activeActionsCount: z.number().int().min(0).max(500).optional(),
      cheapestSpotSummary: z.string().trim().max(180).optional(),
    })
    .optional(),
});

const claimPasscodeSchema = z.object({
  passcode: z
    .string()
    .min(10, 'Minimum 10 caractères requis.')
    .max(128, 'Mot de passe trop long.')
    .regex(/[A-Z]/, 'Ajoutez au moins une majuscule.')
    .regex(/[a-z]/, 'Ajoutez au moins une minuscule.')
    .regex(/[0-9]/, 'Ajoutez au moins un chiffre.'),
});

const loginPasscodeSchema = z.object({
  passcode: z.string().min(1, 'Mot de passe requis.').max(128),
});

const publicPagesConfigSchema = z.object({
  enabledPages: z.object({
    map: z.boolean(),
    prices: z.boolean(),
    happy_hours: z.boolean(),
    favorites: z.boolean(),
    stats: z.boolean(),
    download: z.boolean(),
    about: z.boolean(),
    best_spot: z.boolean().default(true),
    partners: z.boolean().default(true),
  }),
  chatbotEnabled: z.boolean(),
  maintenanceMode: z.boolean(),
  announcementBanner: z.string().trim().max(180),
});

const securityPolicySchema = z.object({
  wafEnabled: z.boolean(),
  autoBanEnabled: z.boolean(),
  strictValidation: z.boolean(),
  maxRequestsPerMinute: z.number().int().min(20).max(1000),
  banDurationMinutes: z.number().int().min(1).max(1440),
  maxFailedLoginsBeforeBan: z.number().int().min(2).max(20),
});

const auditProbeSchema = z.object({
  attackType: z.enum(['SQL_INJECTION', 'XSS_INJECTION', 'PATH_TRAVERSAL']),
});

const ipHashParamSchema = z.string().regex(/^[a-f0-9]{16}$/);

// Simple sliding-window rate limiter per IP for /api/chat
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const ipRequestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (ipRequestLog.get(ip) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipRequestLog.set(ip, recent);
    return true;
  }

  recent.push(now);
  ipRequestLog.set(ip, recent);

  if (ipRequestLog.size > 500) {
    for (const [key, timestamps] of ipRequestLog.entries()) {
      if (timestamps.every((ts) => ts <= windowStart)) {
        ipRequestLog.delete(key);
      }
    }
  }
  return false;
}

function buildSystemInstruction(
  context?: z.infer<typeof chatRequestSchema>['context']
): string {
  const contextLines = [
    context?.activeCommune
      ? `- Commune active dans l'application : ${context.activeCommune}`
      : '',
    typeof context?.visibleSpotsCount === 'number'
      ? `- Nombre de bars/dépôts visibles actuellement : ${context.visibleSpotsCount}`
      : '',
    typeof context?.activeActionsCount === 'number'
      ? `- Nombre d'Actions Bière (promos) confirmées : ${context.activeActionsCount}`
      : '',
    context?.cheapestSpotSummary
      ? `- Bon plan le moins cher visible : ${context.cheapestSpotSummary}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    "Tu es l'assistant d'aide rapide de BièreNaCoin, une application web mobile dédiée aux consommateurs de bière à Kinshasa (RDC).",
    'Règles strictes :',
    '- Réponds toujours en français clair, chaleureux et très concis (2 à 4 phrases courtes maximum, ou 3 puces courtes).',
    '- Aide les utilisateurs à : trouver la bière la moins chère en Francs Congolais (CDF), filtrer par marque (Primus 72cl, Turbo King, Mutzig, Doppel, Castel, Simba, Tembo, Beaufort, Heineken) ou par commune (Bandalungwa, Kalamu/Matonge, Limete, Gombe, Ngaliema, Kintambo), repérer les Actions Bière (promotions), vérifier si la bière est glacée ou si le groupe SNEL est disponible, ajouter un nganda, partager un spot sur WhatsApp ou activer les alertes push locales.',
    "- N'invente jamais de faux bars, de fausses adresses ni de faux prix non présents dans le contexte.",
    "- Si l'utilisateur demande un bar précis moins cher, appuie-toi uniquement sur le contexte ci-dessous ou invite-le à utiliser le filtre « Moins cher » dans l'onglet Prix CDF / Comparateur.",
    contextLines ? `\nContexte actuel de l'écran utilisateur :\n${contextLines}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

async function createApp() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use(securityShieldMiddleware);

  // Public page visibility & maintenance config
  app.get('/api/public/pages-config', (_req: Request, res: Response) => {
    res.json(getPublicPagesConfig());
  });

  // Admin auth status
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const authenticated = token ? verifyAdminToken(token) : false;

    res.json({
      configuredViaEnv: isEnvPasscodeConfigured(),
      hasClaimedAdmin: hasAdminCredentialConfigured(),
      authenticated,
    });
  });

  // First-run admin claim when ADMIN_PASSCODE env var is not configured
  app.post('/api/admin/claim', (req: Request, res: Response) => {
    const parsed = claimPasscodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error:
          parsed.error.issues[0]?.message ??
          'Mot de passe invalide (min. 10 caractères avec majuscule, minuscule et chiffre).',
      });
      return;
    }

    const result = claimFirstRunAdminPasscode(parsed.data.passcode);
    if (!result.ok) {
      res.status(409).json({ error: result.error });
      return;
    }

    const session = issueAdminToken();
    res.status(201).json(session);
  });

  // Admin login with brute-force auto-ban protection
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const parsed = loginPasscodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Veuillez saisir le mot de passe administrateur.' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!hasAdminCredentialConfigured()) {
      res.status(409).json({
        error: 'Aucun mot de passe administrateur n’est encore configuré.',
      });
      return;
    }

    if (!verifyAdminPasscode(parsed.data.passcode)) {
      const outcome = recordFailedAdminLogin(clientIp);
      res.status(outcome.bannedNow ? 429 : 401).json({
        error: outcome.bannedNow
          ? 'Trop de tentatives échouées : votre IP a été bloquée automatiquement.'
          : 'Mot de passe administrateur incorrect.',
      });
      return;
    }

    clearFailedAdminLogin(clientIp);
    const session = issueAdminToken();
    res.json(session);
  });

  // Admin protected page management
  app.get('/api/admin/pages-config', requireAdminAuth, (_req: Request, res: Response) => {
    res.json(getPublicPagesConfig());
  });

  app.put('/api/admin/pages-config', requireAdminAuth, (req: Request, res: Response) => {
    const parsed = publicPagesConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Configuration des pages invalide.' });
      return;
    }
    const updated = updatePublicPagesConfig({
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    });
    res.json(updated);
  });

  // Admin protected automated security audit & real-time WAF management
  app.get('/api/admin/audit', requireAdminAuth, (_req: Request, res: Response) => {
    res.json(runAutomatedSecurityAudit());
  });

  app.post('/api/admin/audit/run', requireAdminAuth, (_req: Request, res: Response) => {
    res.json(runAutomatedSecurityAudit());
  });

  app.put('/api/admin/security-policy', requireAdminAuth, (req: Request, res: Response) => {
    const parsed = securityPolicySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Politique de sécurité invalide.' });
      return;
    }
    updateSecurityPolicy(parsed.data);
    res.json(runAutomatedSecurityAudit());
  });

  app.post('/api/admin/audit/probe', requireAdminAuth, (req: Request, res: Response) => {
    const parsed = auditProbeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Type de sonde invalide.' });
      return;
    }
    const clientIp = req.ip || 'unknown';
    const probe = testWafProbePayload(clientIp, parsed.data.attackType);
    const report = runAutomatedSecurityAudit();
    res.json({ probe, report });
  });

  app.delete('/api/admin/blocked-ips/:ipHash', requireAdminAuth, (req: Request, res: Response) => {
    const parsed = ipHashParamSchema.safeParse(req.params.ipHash);
    if (!parsed.success) {
      res.status(400).json({ error: 'Identifiant IP invalide.' });
      return;
    }
    unbanIpByHash(parsed.data);
    res.json(runAutomatedSecurityAudit());
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Trop de messages envoyés. Patientez quelques instants avant de réessayer.',
      });
      return;
    }

    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Message invalide. Saisissez une question courte (max 600 caractères).',
      });
      return;
    }

    // Validation Zero-Trust : détection des signaux de déverrouillage/verrouillage
    // par empreinte cryptographique SHA-256 à temps constant (aucun code en clair)
    const latestUserMessage =
      parsed.data.messages[parsed.data.messages.length - 1]?.text?.trim() ?? '';
    const incomingDigest = crypto
      .createHash('sha256')
      .update(latestUserMessage)
      .digest('hex');

    const UNLOCK_PORTAL_HASH =
      'ed893e02d0d3b0c3e4af6e9323fc027f26601042869dfe909f84692d98a8cd39';
    const LOCK_PORTAL_HASH =
      '7ab74ac64fd9a732609f768e00ca317591dbe8d6c340bc4d848fb1a79fa00d97';

    const isUnlockMatch =
      incomingDigest.length === UNLOCK_PORTAL_HASH.length &&
      crypto.timingSafeEqual(
        Buffer.from(incomingDigest, 'utf8'),
        Buffer.from(UNLOCK_PORTAL_HASH, 'utf8')
      );

    const isLockMatch =
      incomingDigest.length === LOCK_PORTAL_HASH.length &&
      crypto.timingSafeEqual(
        Buffer.from(incomingDigest, 'utf8'),
        Buffer.from(LOCK_PORTAL_HASH, 'utf8')
      );

    if (isUnlockMatch) {
      res.json({
        reply:
          "Accès Administrateur déverrouillé avec succès. L'onglet Admin & Sécurité est désormais accessible dans la barre de navigation.",
        adminUnlocked: true,
      });
      return;
    }

    if (isLockMatch) {
      res.json({
        reply:
          "Accès Administrateur verrouillé. L'onglet Admin & Sécurité a été masqué de la navigation publique.",
        adminUnlocked: false,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: "L'assistant IA n'est pas configuré sur ce serveur.",
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents = parsed.data.messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text }],
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: buildSystemInstruction(parsed.data.context),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({
          error: "L'assistant n'a pas pu formuler de réponse. Réessayez.",
        });
        return;
      }

      res.json({ reply });
    } catch {
      res.status(502).json({
        error: "Service d'aide momentanément indisponible. Réessayez dans un instant.",
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BièreNaCoin server listening on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
