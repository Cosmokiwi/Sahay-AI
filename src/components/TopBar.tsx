import React from 'react';
import { Globe, LogIn, LogOut, Menu, Sparkles } from 'lucide-react';
import { User } from 'firebase/auth';
import { SUPPORTED_LANGUAGES, UITranslations } from '../i18n/translations.ts';
import { SupportedLanguage } from '../types.ts';
import { NavTab } from './Sidebar.tsx';

interface TopBarProps {
  activeTab: NavTab;
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onPrimaryAction: () => void;
  isMatching: boolean;
  t: UITranslations;
  onOpenMobileMenu: () => void;
  user: User | null;
  authBusy: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  language,
  onChangeLanguage,
  onPrimaryAction,
  isMatching,
  t,
  onOpenMobileMenu,
  user,
  authBusy,
  onSignIn,
  onSignOut,
}) => {
  const pageTitleMap: Record<NavTab, string> = {
    overview: t.navOverview,
    schemes: t.navSchemes,
    explore3d: '3D Scheme Studio',
    tracker: t.navTracker,
    advisor: t.navAdvisor,
    profile: t.navProfile,
  };

  return (
    <header className="h-16 bg-slate-900 border-b border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-slate-100 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="lg:hidden font-bold text-slate-100 font-display whitespace-nowrap shrink-0">
            {t.brandName}
          </span>
          <span className="lg:hidden text-slate-700" aria-hidden="true">
            /
          </span>
          <span className="font-medium text-slate-200 truncate">
            {pageTitleMap[activeTab]}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <label className="relative flex items-center">
          <Globe className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <select
            aria-label="Select Language"
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value as SupportedLanguage)}
            className="pl-9 pr-7 py-2 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-800 rounded-lg hover:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer whitespace-nowrap"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code} className="bg-slate-900 text-slate-100">
                {lang.nativeLabel} ({lang.englishLabel})
              </option>
            ))}
          </select>
        </label>

        {user ? (
          <button
            type="button"
            disabled={authBusy}
            onClick={onSignOut}
            title={`Signed in as ${user.email || user.displayName || 'User'} — Sign out`}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="max-w-[110px] truncate">{user.displayName || user.email}</span>
            <LogOut className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            disabled={authBusy}
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="hidden sm:inline">Sign In</span>
          </button>
        )}

        <button
          type="button"
          onClick={onPrimaryAction}
          disabled={isMatching}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 focus-visible:ring-indigo-500"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{isMatching ? t.btnFindingSchemes : t.primaryCtaMatch}</span>
        </button>
      </div>
    </header>
  );
};
