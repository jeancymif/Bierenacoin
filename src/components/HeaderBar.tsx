import React, { useEffect, useRef, useState } from 'react';
import { Award, BarChart3, Bell, Download, Handshake, Info, Menu, Plus, ShieldCheck } from 'lucide-react';
import { AppTab, ManagedPageId } from '../types/kinbiere';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderBarProps {
  activeTab: AppTab;
  enabledPages: Record<ManagedPageId, boolean>;
  alertsUnreadCount: number;
  alertsEnabled: boolean;
  isAdminVisible?: boolean;
  onSelectTab: (tab: AppTab) => void;
  onOpenAddSpot: () => void;
  onOpenAlerts: () => void;
}

const DESKTOP_NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'map', label: 'Carte' },
  { id: 'prices', label: 'Comparateur' },
  { id: 'happy_hours', label: 'Action Bière' },
  { id: 'favorites', label: 'Favoris' },
  { id: 'stats', label: 'Statistiques' },
  { id: 'admin', label: 'Admin' },
];

const MENU_DROPDOWN_ITEMS: {
  id: Extract<AppTab, 'stats' | 'best_spot' | 'partners' | 'download' | 'about' | 'admin'>;
  label: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'stats',
    label: 'Statistiques',
    description: 'Prix moyens par commune et par bière à Kinshasa',
    icon: BarChart3,
  },
  {
    id: 'best_spot',
    label: 'Meilleur endroit',
    description: 'Top terrasses, ngandas et bars les mieux notés',
    icon: Award,
  },
  {
    id: 'partners',
    label: 'Partenaires & Sponsors',
    description: 'Brasseries, distributeurs et partenaires officiels',
    icon: Handshake,
  },
  {
    id: 'download',
    label: 'Télécharger l’app',
    description: 'Installer BièreNaCoin pour le mode hors-ligne',
    icon: Download,
  },
  {
    id: 'about',
    label: 'À propos',
    description: 'Comment fonctionne le comparateur collaboratif',
    icon: Info,
  },
  {
    id: 'admin',
    label: 'Admin & Sécurité',
    description: 'Gestion des pages et audit automatique WAF',
    icon: ShieldCheck,
  },
];

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeTab,
  enabledPages,
  alertsUnreadCount,
  alertsEnabled,
  isAdminVisible = false,
  onSelectTab,
  onOpenAddSpot,
  onOpenAlerts,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

  const visibleDesktopItems = DESKTOP_NAV_ITEMS.filter((item) =>
    item.id === 'admin' ? Boolean(isAdminVisible) : Boolean(enabledPages[item.id])
  );

  const visibleDropdownItems = MENU_DROPDOWN_ITEMS.filter((item) =>
    item.id === 'admin' ? Boolean(isAdminVisible) : enabledPages[item.id] !== false
  );

  const handleDropdownSelect = (tab: AppTab) => {
    onSelectTab(tab);
    setDropdownOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 h-[52px] bg-white/95 backdrop-blur-md border-b border-stone-200 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 lg:gap-8">
      {/* Zone 1: Single text wordmark */}
      <button
        type="button"
        onClick={() =>
          handleDropdownSelect(
            enabledPages.map ? 'map' : isAdminVisible ? 'admin' : 'prices'
          )
        }
        className="font-display text-lg font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0 cursor-pointer"
      >
        BièreNaCoin
      </button>

      {/* Zone 2: Desktop single-line nav links */}
      <nav
        aria-label="Navigation principale"
        className="hidden lg:flex items-center gap-6 text-sm font-medium"
      >
        {visibleDesktopItems.map((item) => {
          const isInfoTab =
            item.id === 'stats' &&
            (activeTab === 'stats' ||
              activeTab === 'download' ||
              activeTab === 'about' ||
              activeTab === 'best_spot' ||
              activeTab === 'partners');
          const isActive = activeTab === item.id || isInfoTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 inline-flex items-center gap-1.5 ${
                isActive
                  ? 'border-amber-600 text-stone-900 font-semibold'
                  : 'border-transparent text-stone-600 hover:text-stone-900'
              }`}
            >
              {item.id === 'admin' && (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Alerts bell + Desktop primary CTA / Unified Menu Dropdown button */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenAlerts}
          aria-label="Alertes prix et Happy Hours"
          title="Alertes locales (baisses de prix & Happy Hours)"
          className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-800 hover:bg-stone-50 transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" aria-hidden="true" />
          {alertsUnreadCount > 0 ? (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-orange-500 text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums shadow-xs">
              {alertsUnreadCount > 9 ? '9+' : alertsUnreadCount}
            </span>
          ) : alertsEnabled ? (
            <span
              aria-hidden="true"
              className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500"
            />
          ) : null}
        </button>

        <div className="hidden lg:flex items-center gap-2.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenAddSpot}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ajouter un spot</span>
          </button>
        </div>

        {/* Unified Dropdown Menu Button (Mobile & Desktop) */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
            aria-label="Ouvrir le menu"
            className={`min-h-[40px] px-3 py-1.5 rounded-xl border transition-colors inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
              ['stats', 'best_spot', 'partners', 'download', 'about', 'admin'].includes(activeTab)
                ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                : 'bg-white text-stone-800 border-stone-200 hover:bg-stone-50'
            }`}
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
            <span>Menu</span>
          </button>

          {dropdownOpen && (
            <div
              role="menu"
              aria-label="Pages supplémentaires"
              className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-24px)] bg-white border border-stone-200 rounded-2xl shadow-2xl py-2 z-50 space-y-0.5"
            >
              {visibleDropdownItems.map((dropdownItem) => {
                const Icon = dropdownItem.icon;
                const isCurrent = activeTab === dropdownItem.id;
                return (
                  <button
                    key={dropdownItem.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleDropdownSelect(dropdownItem.id)}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-amber-50 text-amber-950 font-bold border-l-4 border-amber-600'
                        : 'text-stone-900 hover:bg-stone-50'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isCurrent ? 'bg-amber-600 text-white' : 'bg-stone-100 text-stone-700'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{dropdownItem.label}</div>
                      <div className="text-[11px] text-stone-500 truncate">{dropdownItem.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
