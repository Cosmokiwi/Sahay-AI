import React from 'react';
import {
  Activity,
  BookOpen,
  Box,
  LayoutDashboard,
  MessageSquareText,
  UserCheck,
  X,
} from 'lucide-react';
import { UITranslations } from '../i18n/translations.ts';
import { EntrepreneurProfile } from '../types.ts';

export type NavTab = 'overview' | 'schemes' | 'explore3d' | 'tracker' | 'advisor' | 'profile';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  t: UITranslations;
  profile: EntrepreneurProfile;
  activeAppCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  t,
  profile,
  activeAppCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems: { id: NavTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'overview', label: t.navOverview, icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { id: 'schemes', label: t.navSchemes, icon: <BookOpen className="w-4 h-4 shrink-0" /> },
    { id: 'explore3d', label: '3D Studio', icon: <Box className="w-4 h-4 shrink-0" /> },
    {
      id: 'tracker',
      label: t.navTracker,
      icon: <Activity className="w-4 h-4 shrink-0" />,
      count: activeAppCount,
    },
    { id: 'advisor', label: t.navAdvisor, icon: <MessageSquareText className="w-4 h-4 shrink-0" /> },
    { id: 'profile', label: t.navProfile, icon: <UserCheck className="w-4 h-4 shrink-0" /> },
  ];

  const handleNavClick = (id: NavTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  const sidebarBody = (
    <div className="flex flex-col h-full bg-slate-900 border-r border-slate-800 w-64 shrink-0">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800">
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="text-xl font-bold tracking-tight text-slate-100 font-display whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded cursor-pointer"
        >
          {t.brandName}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 text-slate-400 hover:text-slate-100 rounded-md cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-1.5" aria-label="Primary navigation">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isActive
                  ? 'bg-indigo-500/15 text-indigo-300'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className={isActive ? 'text-indigo-400' : 'text-slate-500'}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="text-xs font-mono tabular-nums text-slate-400 ml-2">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <button
          type="button"
          onClick={() => handleNavClick('profile')}
          className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800/70 transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <div className="w-9 h-9 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-xs font-semibold text-indigo-300 shrink-0 font-mono">
            {getInitials(profile.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-100 truncate">{profile.fullName}</p>
            <p className="text-xs text-slate-400 truncate">
              {profile.casteCategory} · {profile.state}
            </p>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{sidebarBody}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
};
