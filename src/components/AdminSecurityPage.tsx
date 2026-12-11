import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSliders,
  Flame,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Wrench,
} from 'lucide-react';
import {
  BarSpot,
  ManagedPageId,
  PublicPagesConfig,
  SecurityAuditReport,
  SecurityPolicyConfig,
} from '../types/kinbiere';
import { buildApiUrl, hasBackendApi } from '../utils/apiConfig';

interface AdminSecurityPageProps {
  spots: BarSpot[];
  pagesConfig: PublicPagesConfig;
  onPagesConfigUpdated: (next: PublicPagesConfig) => void;
  onClearPromo: (placeId: string) => void;
  onDeleteCustomSpot: (spotId: string) => void;
  onOpenSpotDetail: (spot: BarSpot) => void;
}

type AdminSubTab = 'pages' | 'audit' | 'moderation';

interface AdminStatusResponse {
  configuredViaEnv: boolean;
  hasClaimedAdmin: boolean;
  authenticated: boolean;
}

const MANAGED_PAGE_META: {
  id: ManagedPageId;
  label: string;
  description: string;
}[] = [
  {
    id: 'map',
    label: 'Carte interactive (Kinshasa)',
    description: 'Carte Google Maps avec marqueurs clignotants et itinéraires',
  },
  {
    id: 'prices',
    label: 'Comparateur Prix CDF',
    description: 'Liste des bars, filtres par marque et graphique par commune',
  },
  {
    id: 'happy_hours',
    label: 'Action Bière (Promos)',
    description: 'Bars et dépôts proposant des promotions confirmées',
  },
  {
    id: 'favorites',
    label: 'Favoris',
    description: 'Spots sauvegardés par les utilisateurs',
  },
  {
    id: 'stats',
    label: 'Statistiques',
    description: 'Tendances des prix moyens par bière et par commune',
  },
  {
    id: 'best_spot',
    label: 'Meilleur endroit',
    description: 'Top terrasses, ngandas et bars les mieux notés',
  },
  {
    id: 'partners',
    label: 'Partenaires & Sponsors',
    description: 'Réseau brassicole, partenaires et demandes de sponsoring',
  },
  {
    id: 'download',
    label: 'Télécharger l’app (PWA)',
    description: 'Guide d’installation hors-ligne sur Android et iOS',
  },
  {
    id: 'about',
    label: 'À propos',
    description: 'Présentation du comparateur collaboratif BièreNaCoin',
  },
];

const CATEGORY_LABELS: Record<string, string> = {
  SQL_INJECTION: 'Injection SQL',
  XSS_INJECTION: 'Script XSS',
  PATH_TRAVERSAL: 'Traversée chemin',
  COMMAND_INJECTION: 'Injection commande / SSRF',
  PROTOTYPE_POLLUTION: 'Pollution prototype',
  BRUTE_FORCE: 'Force brute',
  RATE_LIMIT_FLOOD: 'Flood / Anti-DDoS',
};

export const AdminSecurityPage: React.FC<AdminSecurityPageProps> = ({
  spots,
  pagesConfig,
  onPagesConfigUpdated,
  onClearPromo,
  onDeleteCustomSpot,
  onOpenSpotDetail,
}) => {
  // Token kept strictly in React memory (never persisted to localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [subTab, setSubTab] = useState<AdminSubTab>('audit');

  // Pages management draft state
  const [draftPages, setDraftPages] = useState<PublicPagesConfig>(pagesConfig);
  const [pagesSaving, setPagesSaving] = useState(false);
  const [pagesNotice, setPagesNotice] = useState<string | null>(null);

  // Security & automated audit state
  const [auditReport, setAuditReport] = useState<SecurityAuditReport | null>(null);
  const [policyDraft, setPolicyDraft] = useState<SecurityPolicyConfig | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [policySaving, setPolicySaving] = useState(false);
  const [autoMonitor, setAutoMonitor] = useState(true);
  const [probeMessage, setProbeMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

  useEffect(() => {
    setDraftPages(pagesConfig);
  }, [pagesConfig]);

  const fetchAuthStatus = useCallback(async () => {
    if (!hasBackendApi()) {
      setStatusLoading(false);
      setAuthError(
        'Serveur d’administration indisponible sur cet hébergement statique. Lancez le serveur Node (Express) pour activer la console Admin.'
      );
      return;
    }
    setStatusLoading(true);
    try {
      const res = await fetch(buildApiUrl('/api/admin/status'));
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as AdminStatusResponse;
        setAuthStatus(data);
        setAuthError(null);
      } else {
        setAuthError(
          'Serveur d’administration indisponible sur cet hébergement statique. Lancez le serveur Node (Express) pour activer la console Admin.'
        );
      }
    } catch {
      setAuthError('Impossible de joindre le serveur de sécurité.');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  const authFetch = useCallback(
    async (url: string, init?: RequestInit): Promise<Response> => {
      if (!adminToken) {
        throw new Error('Session administrateur expirée.');
      }
      const res = await fetch(buildApiUrl(url), {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          ...(init?.headers ?? {}),
        },
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAuthError('Votre session administrateur a expiré. Reconnectez-vous.');
      }
      return res;
    },
    [adminToken]
  );

  const loadAuditReport = useCallback(
    async (runFresh = false) => {
      if (!adminToken) return;
      setAuditLoading(true);
      setAdminError(null);
      try {
        const res = await authFetch(
          runFresh ? '/api/admin/audit/run' : '/api/admin/audit',
          { method: runFresh ? 'POST' : 'GET' }
        );
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setAdminError(data.error ?? 'Erreur lors de la lecture de l’audit.');
          return;
        }
        const report = (await res.json()) as SecurityAuditReport;
        setAuditReport(report);
        setPolicyDraft((prev) => prev ?? report.policy);
      } catch {
        setAdminError('Erreur réseau lors du chargement de l’audit.');
      } finally {
        setAuditLoading(false);
      }
    },
    [adminToken, authFetch]
  );

  useEffect(() => {
    if (adminToken) {
      void loadAuditReport(false);
    }
  }, [adminToken, loadAuditReport]);

  // Automatic live polling when Audit Automatique & autoMonitor are active
  useEffect(() => {
    if (!adminToken || !autoMonitor || subTab !== 'audit') return;
    const timer = window.setInterval(() => {
      void loadAuditReport(false);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [adminToken, autoMonitor, subTab, loadAuditReport]);

  const handleClaimOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const isClaimFlow =
      authStatus && !authStatus.configuredViaEnv && !authStatus.hasClaimedAdmin;

    if (isClaimFlow) {
      if (passcodeInput !== confirmPasscodeInput) {
        setAuthError('Les deux mots de passe ne correspondent pas.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = isClaimFlow ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(buildApiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };

      if (!res.ok || !data.token) {
        setAuthError(data.error ?? 'Échec de l’authentification.');
        return;
      }

      setAdminToken(data.token);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setAuthStatus((prev) =>
        prev ? { ...prev, hasClaimedAdmin: true, authenticated: true } : prev
      );
    } catch {
      setAuthError('Impossible de contacter le serveur d’authentification.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setAuditReport(null);
    setPolicyDraft(null);
    setProbeMessage(null);
  };

  const handleSavePagesConfig = async () => {
    setPagesSaving(true);
    setPagesNotice(null);
    setAdminError(null);
    try {
      const res = await authFetch('/api/admin/pages-config', {
        method: 'PUT',
        body: JSON.stringify({
          enabledPages: draftPages.enabledPages,
          chatbotEnabled: draftPages.chatbotEnabled,
          maintenanceMode: draftPages.maintenanceMode,
          announcementBanner: draftPages.announcementBanner,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as PublicPagesConfig & {
        error?: string;
      };
      if (!res.ok) {
        setAdminError(data.error ?? 'Impossible d’enregistrer la configuration.');
        return;
      }
      onPagesConfigUpdated(data);
      setPagesNotice('Configuration des pages appliquée en direct sur tout le site.');
    } catch {
      setAdminError('Erreur réseau pendant la sauvegarde.');
    } finally {
      setPagesSaving(false);
    }
  };

  const handleSaveSecurityPolicy = async () => {
    if (!policyDraft) return;
    setPolicySaving(true);
    setAdminError(null);
    try {
      const res = await authFetch('/api/admin/security-policy', {
        method: 'PUT',
        body: JSON.stringify(policyDraft),
      });
      const data = (await res.json().catch(() => ({}))) as SecurityAuditReport & {
        error?: string;
      };
      if (!res.ok) {
        setAdminError(data.error ?? 'Impossible de mettre à jour la politique.');
        return;
      }
      setAuditReport(data);
      setPolicyDraft(data.policy);
    } catch {
      setAdminError('Erreur réseau lors de la mise à jour de la politique.');
    } finally {
      setPolicySaving(false);
    }
  };

  const handleProbeWaf = async (
    attackType: 'SQL_INJECTION' | 'XSS_INJECTION' | 'PATH_TRAVERSAL'
  ) => {
    setProbeMessage(null);
    setAdminError(null);
    try {
      const res = await authFetch('/api/admin/audit/probe', {
        method: 'POST',
        body: JSON.stringify({ attackType }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        probe?: { blocked: boolean; detail: string };
        report?: SecurityAuditReport;
        error?: string;
      };
      if (!res.ok || !data.probe || !data.report) {
        setAdminError(data.error ?? 'Impossible d’exécuter le test WAF.');
        return;
      }
      setAuditReport(data.report);
      setProbeMessage({
        ok: data.probe.blocked,
        text: data.probe.detail,
      });
    } catch {
      setAdminError('Erreur lors du test de blocage WAF.');
    }
  };

  const handleUnbanIp = async (ipHash: string) => {
    setAdminError(null);
    try {
      const res = await authFetch(`/api/admin/blocked-ips/${ipHash}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const report = (await res.json()) as SecurityAuditReport;
        setAuditReport(report);
      }
    } catch {
      setAdminError('Impossible de lever le bannissement.');
    }
  };

  const customSpotsList = useMemo(
    () => spots.filter((s) => s.source === 'community'),
    [spots]
  );
  const activePromosList = useMemo(
    () => spots.filter((s) => s.community?.happyHourActive),
    [spots]
  );

  // Unauthenticated view: First-run Claim OR Admin Login
  if (!adminToken) {
    const isClaimFlow =
      authStatus && !authStatus.configuredViaEnv && !authStatus.hasClaimedAdmin;

    return (
      <div className="p-4 lg:p-6 max-w-xl mx-auto w-full space-y-4">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-stone-900">
                {isClaimFlow
                  ? 'Initialiser le compte Administrateur'
                  : 'Espace Administrateur & Sécurité'}
              </h1>
              <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
                {isClaimFlow
                  ? 'Créez le mot de passe administrateur maître pour gérer toutes les pages et activer la surveillance automatique.'
                  : 'Accès protégé par jeton signé côté serveur, hachage scrypt et blocage anti-brute-force.'}
              </p>
            </div>
          </div>

          {statusLoading ? (
            <div className="py-6 text-center text-xs text-stone-500">
              Vérification de l’état de sécurité serveur...
            </div>
          ) : (
            <form onSubmit={(e) => void handleClaimOrLogin(e)} className="space-y-3">
              <div>
                <label
                  htmlFor="admin-passcode"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  {isClaimFlow
                    ? 'Nouveau mot de passe maître'
                    : 'Mot de passe administrateur'}
                </label>
                <div className="relative">
                  <KeyRound
                    className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-passcode"
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete={isClaimFlow ? 'new-password' : 'current-password'}
                    required
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder={
                      isClaimFlow
                        ? 'Min. 10 caractères (Maj, min, chiffre)'
                        : 'Saisissez votre mot de passe'
                    }
                    className="w-full min-h-[44px] pl-9 pr-11 rounded-xl border border-stone-300 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((prev) => !prev)}
                    aria-label={
                      showPasscode
                        ? 'Masquer le mot de passe'
                        : 'Afficher le mot de passe'
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-stone-500 hover:text-stone-800 cursor-pointer"
                  >
                    {showPasscode ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {isClaimFlow && (
                <div>
                  <label
                    htmlFor="admin-passcode-confirm"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Confirmer le mot de passe
                  </label>
                  <input
                    id="admin-passcode-confirm"
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPasscodeInput}
                    onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                    placeholder="Ressaisissez le mot de passe"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-stone-300 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <p className="mt-1.5 text-[11px] text-stone-500">
                    Exigences : au moins 10 caractères, 1 majuscule, 1 minuscule et 1 chiffre.
                  </p>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-800 flex items-start gap-2"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[44px] rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {authSubmitting
                    ? 'Vérification...'
                    : isClaimFlow
                      ? 'Activer l’accès Administrateur'
                      : 'Déverrouiller l’administration'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {/* Top Session Bar */}
      <div className="bg-stone-900 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-base font-bold leading-tight">
              Administration BièreNaCoin
            </h1>
            <p className="text-[11px] text-stone-300">
              Gestion des pages · WAF & Audit automatique actif
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Verrouiller</span>
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="Sections d'administration"
        className="grid grid-cols-3 gap-1.5 bg-stone-200/70 p-1 rounded-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'audit'}
          onClick={() => setSubTab('audit')}
          className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            subTab === 'audit'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Shield className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
          <span className="truncate">Audit Auto</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'pages'}
          onClick={() => setSubTab('pages')}
          className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            subTab === 'pages'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <FileSliders className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
          <span className="truncate">Pages ({Object.values(draftPages.enabledPages).filter(Boolean).length}/7)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'moderation'}
          onClick={() => setSubTab('moderation')}
          className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            subTab === 'moderation'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <MapPin className="w-3.5 h-3.5 text-orange-600" aria-hidden="true" />
          <span className="truncate">Spots ({spots.length})</span>
        </button>
      </div>

      {adminError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{adminError}</span>
        </div>
      )}

      {/* TAB 1: AUDIT AUTOMATIQUE & PROTECTION ACTIVE */}
      {subTab === 'audit' && (
        <div className="space-y-4">
          {/* Score & Live Controls */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Score de sécurité en temps réel
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="font-mono text-3xl font-bold text-stone-900 tabular-nums">
                    {auditReport ? `${auditReport.score}%` : '--'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                      (auditReport?.score ?? 0) >= 90
                        ? 'bg-emerald-100 text-emerald-800'
                        : (auditReport?.score ?? 0) >= 65
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {(auditReport?.score ?? 0) >= 90
                      ? 'Protection maximale'
                      : 'Vigilance requise'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoMonitor((prev) => !prev)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                    autoMonitor
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-stone-50 border-stone-200 text-stone-600'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{autoMonitor ? 'Auto-scan 10s ON' : 'Auto-scan OFF'}</span>
                </button>

                <button
                  type="button"
                  disabled={auditLoading}
                  onClick={() => void loadAuditReport(true)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Lancer un audit</span>
                </button>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
                <div className="text-[11px] text-stone-500">Requêtes inspectées</div>
                <div className="font-mono text-lg font-bold text-stone-900 tabular-nums mt-0.5">
                  {auditReport?.totalInspectedRequests ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
                <div className="text-[11px] text-amber-800">Attaques bloquées</div>
                <div className="font-mono text-lg font-bold text-amber-950 tabular-nums mt-0.5">
                  {auditReport?.totalBlockedAttacks ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-red-50/70 border border-red-200 p-3">
                <div className="text-[11px] text-red-800">IPs auto-bannies</div>
                <div className="font-mono text-lg font-bold text-red-900 tabular-nums mt-0.5">
                  {auditReport?.activeBannedIpsCount ?? 0}
                </div>
              </div>
            </div>
          </div>

          {/* WAF Live Probe Test */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-stone-900">
                  Test en direct du blocage automatique (WAF)
                </h2>
                <p className="text-xs text-stone-600">
                  Simulez une attaque réelle pour vérifier l’interception immédiate sans bloquer votre session.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void handleProbeWaf('SQL_INJECTION')}
                className="min-h-[40px] px-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-800 cursor-pointer"
              >
                Tester SQL Injection
              </button>
              <button
                type="button"
                onClick={() => void handleProbeWaf('XSS_INJECTION')}
                className="min-h-[40px] px-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-800 cursor-pointer"
              >
                Tester Script XSS
              </button>
              <button
                type="button"
                onClick={() => void handleProbeWaf('PATH_TRAVERSAL')}
                className="min-h-[40px] px-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-800 cursor-pointer"
              >
                Tester Traversée ../
              </button>
            </div>

            {probeMessage && (
              <div
                className={`rounded-xl px-3 py-2.5 text-xs flex items-center gap-2 border ${
                  probeMessage.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {probeMessage.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
                )}
                <span>{probeMessage.text}</span>
              </div>
            )}
          </div>

          {/* Security Policy Controls */}
          {policyDraft && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
              <h2 className="font-display text-sm font-bold text-stone-900">
                Règles de défense automatique
              </h2>

              <div className="space-y-2">
                <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-50">
                  <div>
                    <div className="text-xs font-semibold text-stone-900">
                      Pare-feu applicatif WAF (SQLi, XSS, LFI, Commandes, Prototype)
                    </div>
                    <div className="text-[11px] text-stone-500">
                      Inspecte chaque URL, paramètre et payload JSON et bloque en 403.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={policyDraft.wafEnabled}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, wafEnabled: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-amber-600"
                  />
                </label>

                <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-50">
                  <div>
                    <div className="text-xs font-semibold text-stone-900">
                      Bannissement IP automatique (récidives & force brute)
                    </div>
                    <div className="text-[11px] text-stone-500">
                      Isole automatiquement toute IP après 3 attaques WAF ou échecs répétés.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={policyDraft.autoBanEnabled}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, autoBanEnabled: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-amber-600"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <label
                    htmlFor="policy-rpm"
                    className="block text-[11px] font-medium text-stone-600 mb-1"
                  >
                    Max req/min
                  </label>
                  <input
                    id="policy-rpm"
                    type="number"
                    min={20}
                    max={1000}
                    value={policyDraft.maxRequestsPerMinute}
                    onChange={(e) =>
                      setPolicyDraft({
                        ...policyDraft,
                        maxRequestsPerMinute: Number(e.target.value) || 120,
                      })
                    }
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-stone-300 text-xs font-mono text-stone-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="policy-logins"
                    className="block text-[11px] font-medium text-stone-600 mb-1"
                  >
                    Essais login
                  </label>
                  <input
                    id="policy-logins"
                    type="number"
                    min={2}
                    max={20}
                    value={policyDraft.maxFailedLoginsBeforeBan}
                    onChange={(e) =>
                      setPolicyDraft({
                        ...policyDraft,
                        maxFailedLoginsBeforeBan: Number(e.target.value) || 5,
                      })
                    }
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-stone-300 text-xs font-mono text-stone-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="policy-ban-min"
                    className="block text-[11px] font-medium text-stone-600 mb-1"
                  >
                    Ban (min)
                  </label>
                  <input
                    id="policy-ban-min"
                    type="number"
                    min={1}
                    max={1440}
                    value={policyDraft.banDurationMinutes}
                    onChange={(e) =>
                      setPolicyDraft({
                        ...policyDraft,
                        banDurationMinutes: Number(e.target.value) || 15,
                      })
                    }
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-stone-300 text-xs font-mono text-stone-900"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={policySaving}
                onClick={() => void handleSaveSecurityPolicy()}
                className="w-full min-h-[40px] rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {policySaving ? 'Application...' : 'Enregistrer la politique WAF'}
              </button>
            </div>
          )}

          {/* Automated Audit Checklist */}
          {auditReport && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
              <h2 className="font-display text-sm font-bold text-stone-900">
                Contrôles d’audit automatique ({auditReport.checks.length})
              </h2>
              <div className="space-y-2">
                {auditReport.checks.map((check) => (
                  <div
                    key={check.id}
                    className="rounded-xl border border-stone-200 p-3 flex items-start gap-2.5"
                  >
                    {check.status === 'pass' ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : check.status === 'warn' ? (
                      <AlertTriangle
                        className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldAlert
                        className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-stone-900">
                          {check.label}
                        </span>
                        <span className="text-[10px] font-medium text-stone-500 shrink-0">
                          {check.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-600 mt-0.5 leading-relaxed">
                        {check.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Banned IPs */}
          {auditReport && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
              <h2 className="font-display text-sm font-bold text-stone-900 flex items-center gap-1.5">
                <Ban className="w-4 h-4 text-red-600" aria-hidden="true" />
                <span>IPs bloquées automatiquement ({auditReport.blockedIps.length})</span>
              </h2>
              {auditReport.blockedIps.length === 0 ? (
                <p className="text-xs text-stone-500">
                  Aucune IP actuellement en quarantaine.
                </p>
              ) : (
                <div className="space-y-2">
                  {auditReport.blockedIps.map((entry) => (
                    <div
                      key={entry.ipHash}
                      className="rounded-xl border border-red-200 bg-red-50/60 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-bold text-red-950">
                          {entry.ipMasked} · {entry.hits} tentative(s)
                        </div>
                        <div className="text-[11px] text-red-800 truncate">
                          {entry.reason}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleUnbanIp(entry.ipHash)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-white border border-red-200 text-[11px] font-semibold text-red-900 hover:bg-red-100 flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Unlock className="w-3 h-3" aria-hidden="true" />
                        <span>Débloquer</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Real-time Blocked Attacks Journal */}
          {auditReport && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
              <h2 className="font-display text-sm font-bold text-stone-900">
                Journal des attaques bloquées ({auditReport.incidents.length})
              </h2>
              {auditReport.incidents.length === 0 ? (
                <p className="text-xs text-stone-500">
                  Aucune attaque détectée pour le moment. Utilisez les boutons de test ci-dessus pour vérifier la détection.
                </p>
              ) : (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {auditReport.incidents.map((inc) => (
                    <div
                      key={inc.id}
                      className="rounded-xl border border-stone-200 p-2.5 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-stone-900">
                          {CATEGORY_LABELS[inc.category] ?? inc.category}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                            inc.action === 'AUTO_BANNED'
                              ? 'bg-red-100 text-red-800'
                              : inc.action === 'RATE_LIMITED_429'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-stone-900 text-white'
                          }`}
                        >
                          {inc.action}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-600">{inc.detail}</div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-stone-500">
                        <span>
                          {inc.method} {inc.path} · {inc.ipMasked}
                        </span>
                        <span>
                          {new Date(inc.timestamp).toLocaleTimeString('fr-CD', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GESTION DE TOUTES LES PAGES */}
      {subTab === 'pages' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <div>
              <h2 className="font-display text-sm font-bold text-stone-900">
                Visibilité des pages de l’application
              </h2>
              <p className="text-xs text-stone-600">
                Activez ou masquez chaque onglet en direct pour les visiteurs. La page Admin reste toujours accessible.
              </p>
            </div>

            <div className="space-y-2">
              {MANAGED_PAGE_META.map((page) => {
                const enabled = draftPages.enabledPages[page.id];
                return (
                  <label
                    key={page.id}
                    className="flex items-start justify-between gap-3 p-3 rounded-xl border border-stone-200 hover:bg-stone-50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-stone-900">
                        {page.label}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {page.description}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) =>
                        setDraftPages((prev) => ({
                          ...prev,
                          enabledPages: {
                            ...prev.enabledPages,
                            [page.id]: e.target.checked,
                          },
                        }))
                      }
                      className="mt-0.5 h-4 w-4 accent-amber-600 shrink-0"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <h2 className="font-display text-sm font-bold text-stone-900">
              Options globales & Maintenance
            </h2>

            <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-50">
              <div>
                <div className="text-xs font-semibold text-stone-900">
                  Assistant IA (Mini Chatbot d’aide)
                </div>
                <div className="text-[11px] text-stone-500">
                  Affiche ou masque le bouton d’assistance rapide en bas à droite.
                </div>
              </div>
              <input
                type="checkbox"
                checked={draftPages.chatbotEnabled}
                onChange={(e) =>
                  setDraftPages((prev) => ({
                    ...prev,
                    chatbotEnabled: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 accent-amber-600 shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-amber-200 bg-amber-50/40 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-amber-950 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                  <span>Mode maintenance</span>
                </div>
                <div className="text-[11px] text-amber-800">
                  Affiche un écran de maintenance aux visiteurs tout en gardant l’espace Admin ouvert.
                </div>
              </div>
              <input
                type="checkbox"
                checked={draftPages.maintenanceMode}
                onChange={(e) =>
                  setDraftPages((prev) => ({
                    ...prev,
                    maintenanceMode: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 accent-amber-600 shrink-0"
              />
            </label>

            <div>
              <label
                htmlFor="admin-announcement"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Bannière d’annonce publique (optionnelle)
              </label>
              <input
                id="admin-announcement"
                type="text"
                maxLength={180}
                value={draftPages.announcementBanner}
                onChange={(e) =>
                  setDraftPages((prev) => ({
                    ...prev,
                    announcementBanner: e.target.value,
                  }))
                }
                placeholder="Ex: Week-end Primus fraîcheur à Bandal & Matonge !"
                className="w-full min-h-[42px] px-3 rounded-xl border border-stone-300 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {pagesNotice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>{pagesNotice}</span>
              </div>
            )}

            <button
              type="button"
              disabled={pagesSaving}
              onClick={() => void handleSavePagesConfig()}
              className="w-full min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              {pagesSaving
                ? 'Enregistrement...'
                : 'Publier la configuration des pages'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: MODÉRATION SPOTS & PROMOS */}
      {subTab === 'moderation' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
            <h2 className="font-display text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-600" aria-hidden="true" />
              <span>Actions Bière actives ({activePromosList.length})</span>
            </h2>
            {activePromosList.length === 0 ? (
              <p className="text-xs text-stone-500">
                Aucune promotion active pour le moment.
              </p>
            ) : (
              <div className="space-y-2">
                {activePromosList.map((spot) => (
                  <div
                    key={spot.id}
                    className="rounded-xl border border-stone-200 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-stone-900 truncate">
                        {spot.name}
                      </div>
                      <div className="text-[11px] text-orange-700 truncate">
                        {spot.community?.happyHourPromo || 'Promo en cours'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenSpotDetail(spot)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-stone-200 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                      >
                        Éditer
                      </button>
                      <button
                        type="button"
                        onClick={() => onClearPromo(spot.id)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
                      >
                        Retirer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
            <h2 className="font-display text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Spots communautaires ajoutés ({customSpotsList.length})</span>
            </h2>
            {customSpotsList.length === 0 ? (
              <p className="text-xs text-stone-500">
                Aucun spot local ajouté manuellement sur cet appareil.
              </p>
            ) : (
              <div className="space-y-2">
                {customSpotsList.map((spot) => (
                  <div
                    key={spot.id}
                    className="rounded-xl border border-stone-200 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-stone-900 truncate">
                        {spot.name}
                      </div>
                      <div className="text-[11px] text-stone-500 truncate">
                        {spot.address}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenSpotDetail(spot)}
                        className="min-h-[34px] px-2.5 rounded-lg border border-stone-200 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                      >
                        Voir
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomSpot(spot.id)}
                        aria-label={`Supprimer ${spot.name}`}
                        className="min-h-[34px] min-w-[34px] rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
