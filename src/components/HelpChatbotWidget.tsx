import React, { useEffect, useRef, useState } from 'react';
import { Bot, RotateCcw, Send, X } from 'lucide-react';
import { buildApiUrl, hasBackendApi } from '../utils/apiConfig';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface HelpChatbotContext {
  activeCommune: string;
  visibleSpotsCount: number;
  activeActionsCount: number;
  cheapestSpotSummary?: string;
}

interface HelpChatbotWidgetProps {
  isOnline: boolean;
  context: HelpChatbotContext;
  hasBanner?: boolean;
  onAdminVisibilityChange?: (visible: boolean) => void;
}

// Empreintes SHA-256 des signaux de déverrouillage / verrouillage (Zero-Trust, aucun secret en clair)
const ADMIN_PORTAL_UNLOCK_DIGEST =
  'ed893e02d0d3b0c3e4af6e9323fc027f26601042869dfe909f84692d98a8cd39';
const ADMIN_PORTAL_LOCK_DIGEST =
  '7ab74ac64fd9a732609f768e00ca317591dbe8d6c340bc4d848fb1a79fa00d97';

async function computeSha256Hex(text: string): Promise<string> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return '';
  }
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(text.trim());
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return '';
  }
}

const INITIAL_GREETING: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Mbote ! Je suis l’assistant BièreNaCoin. Posez-moi une question pour trouver la bière la moins chère à Kinshasa, repérer une Action Bière ou utiliser l’application.',
};

const QUICK_PROMPTS = [
  'Où trouver la bière la moins chère ?',
  'Comment publier une Action Bière ?',
  'Comment partager un bar sur WhatsApp ?',
];

const buildStaticAssistantReply = (
  question: string,
  context: HelpChatbotContext
): string => {
  const q = question.toLowerCase();
  if (q.includes('cher') || q.includes('prix') || q.includes('moins')) {
    return context.cheapestSpotSummary
      ? `Sur ${context.activeCommune}, le spot le moins cher repéré actuellement est ${context.cheapestSpotSummary}. Ouvrez l’onglet Comparateur pour trier tous les ${context.visibleSpotsCount} spots par prix en CDF.`
      : `Sur ${context.activeCommune}, ${context.visibleSpotsCount} spots sont affichés. Utilisez les filtres Primus, Turbo King, Tembo, Skol ou Nkoyi dans le Comparateur pour voir les meilleurs prix en CDF.`;
  }
  if (q.includes('action') || q.includes('happy') || q.includes('promo')) {
    return `Il y a actuellement ${context.activeActionsCount} Action(s) Bière actives. Pour en publier une, cliquez sur « Ajouter un spot » ou ouvrez la fiche d’un bar puis activez « Action Bière / Happy Hour ».`;
  }
  if (q.includes('whatsapp') || q.includes('partage')) {
    return 'Ouvrez la fiche d’un bar ou nganda puis touchez le bouton « Partager sur WhatsApp » : le nom, le prix en CDF et la position GPS seront envoyés automatiquement.';
  }
  if (q.includes('bracongo') || q.includes('bralima') || q.includes('bière')) {
    return 'BièreNaCoin compare les bières Bralima (Primus, Turbo King, Mützig, Legend, Heineken), Bracongo (Skol, Nkoyi, Castel, Beaufort, Doppel, 33 Export, Guinness) et Brasimba (Simba). Retrouvez les brasseries dans Menu → Partenaires & Sponsors.';
  }
  return `Sur ${context.activeCommune}, vous avez accès à ${context.visibleSpotsCount} spots et ${context.activeActionsCount} Action(s) Bière. Consultez aussi Menu → Meilleur endroit pour voir les terrasses les mieux notées.`;
};

export const HelpChatbotWidget: React.FC<HelpChatbotWidgetProps> = ({
  isOnline,
  context,
  hasBanner = false,
  onAdminVisibilityChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_GREETING]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, isSending]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    // Détection instantanée des codes secrets par empreinte SHA-256 (aucun code en clair)
    const digest = await computeSha256Hex(trimmed);
    const isUnlockSignal = digest === ADMIN_PORTAL_UNLOCK_DIGEST;
    const isLockSignal = digest === ADMIN_PORTAL_LOCK_DIGEST;

    if (isUnlockSignal || isLockSignal) {
      setError(null);
      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: trimmed,
      };
      const assistantText = isUnlockSignal
        ? "Accès Administrateur déverrouillé avec succès. L'onglet Admin & Sécurité est désormais accessible dans la barre de navigation."
        : "Accès Administrateur verrouillé. L'onglet Admin & Sécurité a été masqué de la navigation publique.";

      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: assistantText,
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setInput('');
      onAdminVisibilityChange?.(isUnlockSignal);

      // Notification en arrière-plan au serveur pour journalisation de sécurité
      if (isOnline && hasBackendApi()) {
        void fetch(buildApiUrl('/api/chat'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', text: trimmed }],
            context,
          }),
        }).catch(() => {});
      }
      return;
    }

    setError(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);

    try {
      if (!isOnline || !hasBackendApi()) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: buildStaticAssistantReply(trimmed, context),
          },
        ]);
        return;
      }

      const payloadMessages = nextHistory
        .filter((m) => m.id !== 'welcome')
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch(buildApiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          context,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.status === 404 || res.status === 405 || !contentType.includes('application/json')) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: buildStaticAssistantReply(trimmed, context),
          },
        ]);
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        adminUnlocked?: boolean;
      };

      if (typeof data.adminUnlocked === 'boolean') {
        onAdminVisibilityChange?.(data.adminUnlocked);
      }

      if (!res.ok || !data.reply) {
        setError(
          data.error || 'Impossible de joindre l’assistant pour le moment.'
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply as string,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: buildStaticAssistantReply(trimmed, context),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleReset = () => {
    setMessages([INITIAL_GREETING]);
    setError(null);
  };

  const hasUserMessages = messages.some((m) => m.role === 'user');

  const bottomClass = hasBanner
    ? 'fixed bottom-[112px] right-3 lg:bottom-5 lg:right-5 z-40'
    : 'fixed bottom-[70px] right-3 lg:bottom-5 lg:right-5 z-40';

  const drawerBottomClass = hasBanner
    ? 'fixed bottom-[112px] right-3 left-3 sm:left-auto sm:w-[360px] lg:bottom-5 lg:right-5 z-50 bg-white rounded-2xl border border-stone-200 shadow-2xl flex flex-col max-h-[68vh] overflow-hidden'
    : 'fixed bottom-[70px] right-3 left-3 sm:left-auto sm:w-[360px] lg:bottom-5 lg:right-5 z-50 bg-white rounded-2xl border border-stone-200 shadow-2xl flex flex-col max-h-[68vh] overflow-hidden';

  return (
    <>
      {/* Mini floating chatbot trigger button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Ouvrir l’assistant d’aide BièreNaCoin"
          className={`${bottomClass} min-h-[44px] px-3 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white border border-stone-700 shadow-lg flex items-center gap-1.5 text-xs font-semibold transition-transform active:scale-95 cursor-pointer`}
        >
          <Bot className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span>Aide</span>
        </button>
      )}

      {/* Compact chatbot drawer */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="Assistant d’aide BièreNaCoin"
          className={drawerBottomClass}
        >
          {/* Header */}
          <div className="px-4 py-3 bg-stone-900 text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs font-bold truncate">
                  Assistant BièreNaCoin
                </div>
                <div className="text-[11px] text-stone-300 truncate">
                  Aide rapide · Kinshasa
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {hasUserMessages && (
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Nouvelle conversation"
                  title="Nouvelle conversation"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-300 hover:text-white hover:bg-stone-800 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fermer l’assistant"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-300 hover:text-white hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#F8F7F4]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-amber-600 text-white rounded-br-sm'
                      : 'bg-white border border-stone-200 text-stone-800 rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {!hasUserMessages && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="text-left px-2.5 py-1.5 rounded-xl bg-white border border-amber-200 hover:bg-amber-50 text-[11px] font-medium text-amber-950 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {isSending && (
              <div className="flex justify-start" aria-live="polite">
                <div className="rounded-2xl rounded-bl-sm bg-white border border-stone-200 px-3 py-2 text-xs text-stone-500">
                  Réflexion en cours...
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[11px] text-red-700"
              >
                {error}
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 bg-white border-t border-stone-200 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              maxLength={600}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Posez votre question..."
              aria-label="Question pour l’assistant BièreNaCoin"
              className="flex-1 min-h-[40px] px-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              aria-label="Envoyer"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
    </>
  );
};
