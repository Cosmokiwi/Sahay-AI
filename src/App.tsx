import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Box,
  CheckCircle2,
  ExternalLink,
  Globe,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import workshopBanner from './assets/images/workshop_banner_reversed_1795964387652.jpg';
import { ApplicationTracker } from './components/ApplicationTracker.tsx';
import { FloatingChatbot } from './components/FloatingChatbot.tsx';
import { ProfileForm } from './components/ProfileForm.tsx';
import { SahayChatbot } from './components/SahayChatbot.tsx';
import { SchemeFormModal } from './components/SchemeFormModal.tsx';
import { SchemeGuideDrawer } from './components/SchemeGuideDrawer.tsx';
import { SchemeStudio3D } from './components/SchemeStudio3D.tsx';
import { NavTab, Sidebar } from './components/Sidebar.tsx';
import { TopBar } from './components/TopBar.tsx';
import { useFirebase } from './contexts/FirebaseContext.tsx';
import { DEFAULT_PROFILE, INDIAN_GOVERNMENT_SCHEMES } from './data/schemes.ts';
import { useSahayChat } from './hooks/useSahayChat.ts';
import { TRANSLATIONS } from './i18n/translations.ts';
import {
  createCustomSchemeInDb,
  deleteSchemeFromDb,
  fetchPublicSchemesOnce,
  loadUserProfileFromDb,
  saveUserProfileToDb,
  SchemeDraftInput,
  seedCatalogSchemesIfNeeded,
  subscribeOwnerSchemes,
  subscribePublicSchemes,
  toggleSchemeVisibilityInDb,
  updateSchemeInDb,
} from './services/schemesDb.ts';
import {
  AIRecommendationResponse,
  EntrepreneurProfile,
  GovernmentScheme,
  SchemeCategory,
  SupportedLanguage,
  TrackedApplication,
} from './types.ts';

function formatINRCompact(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(1).replace(/\.0$/, '')} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(1).replace(/\.0$/, '')} L`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function App() {
  const { user, authReady, authBusy, authError, signInWithGoogle, signOutUser } = useFirebase();

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [profile, setProfile] = useState<EntrepreneurProfile>(DEFAULT_PROFILE);

  // Schemes backed by Firestore (merged with default catalog before/during sync)
  const [publicDbSchemes, setPublicDbSchemes] = useState<GovernmentScheme[]>([]);
  const [ownerDbSchemes, setOwnerDbSchemes] = useState<GovernmentScheme[]>([]);
  const [schemeModalOpen, setSchemeModalOpen] = useState(false);
  const [editingScheme, setEditingScheme] = useState<GovernmentScheme | null>(null);
  const [isSavingScheme, setIsSavingScheme] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dbActionError, setDbActionError] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'custom'>('all');

  const [aiResult, setAiResult] = useState<AIRecommendationResponse | null>(null);
  const [isMatching, setIsMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);

  const [applications, setApplications] = useState<TrackedApplication[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [busyAppId, setBusyAppId] = useState<string | null>(null);

  const [drawerScheme, setDrawerScheme] = useState<GovernmentScheme | null>(null);
  const [chatbotOpen, setChatbotOpen] = useState(false);
  const [isSubmittingApp, setIsSubmittingApp] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);

  // Directory filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | SchemeCategory>('All');
  const [groupFilter, setGroupFilter] = useState<string>('All');

  const t = TRANSLATIONS[language];

  const schemes = useMemo(() => {
    const map = new Map<string, GovernmentScheme>();
    for (const s of INDIAN_GOVERNMENT_SCHEMES) {
      map.set(s.id, { ...s, source: 'catalog', visibility: 'public' });
    }
    for (const s of publicDbSchemes) {
      map.set(s.id, s);
    }
    for (const s of ownerDbSchemes) {
      map.set(s.id, s);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.source === 'custom' && b.source !== 'custom') return -1;
      if (a.source !== 'custom' && b.source === 'custom') return 1;
      return 0;
    });
  }, [publicDbSchemes, ownerDbSchemes]);

  const sahayChat = useSahayChat({
    profile,
    applications,
    schemes,
    language,
  });

  // Initial public schemes read + authenticated real-time listeners & seeding
  useEffect(() => {
    if (!authReady) return;

    if (!user) {
      setOwnerDbSchemes([]);
      let cancelled = false;
      fetchPublicSchemesOnce()
        .then((list) => {
          if (!cancelled) setPublicDbSchemes(list);
        })
        .catch(() => {
          // Graceful fallback to static catalog when unauthenticated
        });
      return () => {
        cancelled = true;
      };
    }

    let cancelled = false;
    seedCatalogSchemesIfNeeded(user).catch((err) => {
      if (!cancelled) {
        setDbActionError(err instanceof Error ? err.message : 'Could not sync catalog.');
      }
    });

    loadUserProfileFromDb(user.uid)
      .then((savedProfile) => {
        if (!cancelled && savedProfile) {
          setProfile(savedProfile);
        }
      })
      .catch(() => {
        // Keep current local profile if none stored yet
      });

    const unsubPublic = subscribePublicSchemes(
      (list) => setPublicDbSchemes(list),
      (err) => {
        setDbActionError(err instanceof Error ? err.message : 'Unable to load public schemes.');
      },
    );

    const unsubOwner = subscribeOwnerSchemes(
      user.uid,
      (list) => setOwnerDbSchemes(list),
      (err) => {
        setDbActionError(err instanceof Error ? err.message : 'Unable to load your schemes.');
      },
    );

    return () => {
      cancelled = true;
      unsubPublic();
      unsubOwner();
    };
  }, [authReady, user]);

  // Real-time SSE connection for application tracking
  useEffect(() => {
    const source = new EventSource('/api/applications/stream');

    source.onopen = () => {
      setIsLiveConnected(true);
    };

    source.addEventListener('applications', (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as {
          applications: TrackedApplication[];
          serverTime: string;
        };
        setApplications(parsed.applications || []);
        setLastSyncedAt(parsed.serverTime || new Date().toISOString());
        setIsLiveConnected(true);
      } catch {
        // Ignore malformed SSE event
      }
    });

    source.onerror = () => {
      setIsLiveConnected(false);
    };

    return () => {
      source.close();
    };
  }, []);

  const runAIMatch = useCallback(
    async (
      targetProfile: EntrepreneurProfile,
      targetLang: SupportedLanguage,
      activeSchemes: GovernmentScheme[],
    ) => {
      setIsMatching(true);
      setMatchError(null);
      try {
        const res = await fetch('/api/ai/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profile: targetProfile,
            language: targetLang,
            schemes: activeSchemes,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to compute AI recommendations.');
        }
        setAiResult(data as AIRecommendationResponse);
      } catch (err) {
        setMatchError(err instanceof Error ? err.message : 'Unable to reach AI matcher.');
      } finally {
        setIsMatching(false);
      }
    },
    [],
  );

  // Initial AI match on first load
  useEffect(() => {
    runAIMatch(DEFAULT_PROFILE, 'en', INDIAN_GOVERNMENT_SCHEMES);
  }, [runAIMatch]);

  const handleLanguageChange = (newLang: SupportedLanguage) => {
    setLanguage(newLang);
    if (aiResult) {
      runAIMatch(profile, newLang, schemes);
    }
  };

  const handleSaveScheme = async (draft: SchemeDraftInput) => {
    if (!user) return;
    setIsSavingScheme(true);
    setDbActionError(null);
    try {
      if (editingScheme) {
        await updateSchemeInDb(editingScheme.id, draft);
      } else {
        await createCustomSchemeInDb(user, draft);
      }
      setSchemeModalOpen(false);
      setEditingScheme(null);
    } finally {
      setIsSavingScheme(false);
    }
  };

  const handleToggleVisibility = async (scheme: GovernmentScheme) => {
    setDbActionError(null);
    const nextVis = scheme.visibility === 'private' ? 'public' : 'private';
    await toggleSchemeVisibilityInDb(scheme.id, nextVis);
  };

  const handleDeleteScheme = async (schemeId: string) => {
    setDbActionError(null);
    await deleteSchemeFromDb(schemeId);
    setConfirmDeleteId(null);
  };

  const handleStartApplication = async (
    scheme: GovernmentScheme,
    estimatedSubsidy?: string,
  ) => {
    setIsSubmittingApp(true);
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schemeId: scheme.id,
          scheme,
          applicantName: profile.fullName,
          requestedAmount: Math.min(profile.fundingNeeded || 200000, scheme.maxBenefitAmount),
          estimatedSubsidy: estimatedSubsidy || scheme.subsidyRate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not start application.');
      }
      if (data.applications) {
        setApplications(data.applications);
      }
      if (data.application?.id) {
        setSelectedAppId(data.application.id);
      }
      setDrawerScheme(null);
      setActiveTab('tracker');
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Failed to start application.');
    } finally {
      setIsSubmittingApp(false);
    }
  };

  const handleToggleDocument = async (appId: string, docIndex: number) => {
    setBusyAppId(appId);
    try {
      const res = await fetch(`/api/applications/${appId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_doc', documentIndex: docIndex }),
      });
      const data = await res.json();
      if (res.ok && data.applications) {
        setApplications(data.applications);
      }
    } finally {
      setBusyAppId(null);
    }
  };

  const handleAddDocument = async (appId: string, name: string, copyType: string) => {
    setBusyAppId(appId);
    try {
      const res = await fetch(`/api/applications/${appId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_doc',
          documentName: name,
          physicalCopyType: copyType,
        }),
      });
      const data = await res.json();
      if (res.ok && data.applications) {
        setApplications(data.applications);
      }
    } finally {
      setBusyAppId(null);
    }
  };

  const handleRemoveDocument = async (appId: string, docIndex: number) => {
    setBusyAppId(appId);
    try {
      const res = await fetch(`/api/applications/${appId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove_doc', documentIndex: docIndex }),
      });
      const data = await res.json();
      if (res.ok && data.applications) {
        setApplications(data.applications);
      }
    } finally {
      setBusyAppId(null);
    }
  };

  const handleAdvanceStage = async (appId: string) => {
    setBusyAppId(appId);
    try {
      const res = await fetch(`/api/applications/${appId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'advance_stage' }),
      });
      const data = await res.json();
      if (res.ok && data.applications) {
        setApplications(data.applications);
      }
    } finally {
      setBusyAppId(null);
    }
  };

  const handleProfileSave = async () => {
    if (user) {
      await saveUserProfileToDb(user.uid, profile);
    }
    setProfileSavedNotice(true);
    setTimeout(() => setProfileSavedNotice(false), 3000);
    runAIMatch(profile, language, schemes);
  };

  const matchedSchemesWithData = useMemo(() => {
    if (!aiResult?.recommendations) return [];
    return aiResult.recommendations
      .map((rec) => {
        const scheme = schemes.find((s) => s.id === rec.schemeId);
        return scheme ? { rec, scheme } : null;
      })
      .filter((item): item is { rec: NonNullable<typeof item>['rec']; scheme: GovernmentScheme } =>
        Boolean(item),
      );
  }, [aiResult, schemes]);

  const topFinancingLimit = useMemo(() => {
    if (matchedSchemesWithData.length > 0) {
      return Math.max(...matchedSchemesWithData.map((m) => m.scheme.maxBenefitAmount));
    }
    return 10000000;
  }, [matchedSchemesWithData]);

  const verifiedDocStats = useMemo(() => {
    const total = applications.reduce((sum, app) => sum + app.documents.length, 0);
    const verified = applications.reduce(
      (sum, app) => sum + app.documents.filter((d) => d.verified).length,
      0,
    );
    return { verified, total };
  }, [applications]);

  const customSchemesCount = useMemo(
    () => schemes.filter((s) => s.source === 'custom').length,
    [schemes],
  );

  const filteredDirectorySchemes = useMemo(() => {
    return schemes.filter((scheme) => {
      if (sourceFilter === 'custom' && scheme.source !== 'custom') {
        return false;
      }
      if (categoryFilter !== 'All' && scheme.category !== categoryFilter) {
        return false;
      }
      if (groupFilter !== 'All' && !scheme.targetGroups.includes(groupFilter)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const haystack = [
          scheme.name,
          scheme.ministry,
          scheme.summary,
          scheme.targetGroups.join(' '),
          scheme.subsidyRate,
          scheme.code,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [schemes, sourceFilter, categoryFilter, groupFilter, searchQuery]);

  const canManageScheme = (scheme: GovernmentScheme) =>
    Boolean(
      user &&
        (scheme.ownerId === user.uid ||
          (user.email === 'th8gamerpro@gmail.com' && user.emailVerified)),
    );

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        t={t}
        profile={profile}
        activeAppCount={applications.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeTab={activeTab}
          language={language}
          onChangeLanguage={handleLanguageChange}
          onPrimaryAction={() => {
            setActiveTab('overview');
            runAIMatch(profile, language, schemes);
          }}
          isMatching={isMatching}
          t={t}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          user={user}
          authBusy={authBusy}
          onSignIn={signInWithGoogle}
          onSignOut={signOutUser}
        />

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-8">
          {(authError || dbActionError) && (
            <div className="bg-red-950/50 border border-red-900 rounded-xl p-4 flex items-center justify-between gap-4 text-sm text-red-300">
              <span>{authError || dbActionError}</span>
              <button
                type="button"
                onClick={() => setDbActionError(null)}
                className="text-xs font-medium text-red-200 underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <>
              {/* Hero Split Section */}
              <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-indigo-400">
                      {profile.state} · {profile.casteCategory} · {profile.areaType}
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 font-display text-balance">
                      {t.heroTitle}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                      {t.heroSubtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={isMatching}
                      onClick={() => runAIMatch(profile, language, schemes)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>{isMatching ? t.btnFindingSchemes : t.heroAction}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('schemes')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{t.navSchemes}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('explore3d')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-indigo-300 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Box className="w-4 h-4 shrink-0" />
                      <span>Explore 3D Studio</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setChatbotOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Bot className="w-4 h-4 text-indigo-400 shrink-0" />
                      <span>Ask AI Chatbot</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 relative aspect-[16/10] lg:aspect-auto lg:min-h-[260px] bg-slate-950">
                  {!bannerFailed ? (
                    <img
                      src={workshopBanner}
                      alt="Indian micro-entrepreneur reviewing business schemes on a tablet in a workshop"
                      referrerPolicy="no-referrer"
                      onError={() => setBannerFailed(true)}
                      className="w-full h-full lg:h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 via-indigo-950 to-slate-950 flex items-center justify-center p-6">
                      <p className="text-sm font-medium text-slate-200 text-center">
                        Sahay.ai · Empowering Indian Micro-Entrepreneurs
                      </p>
                    </div>
                  )}
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex items-end p-5"
                    aria-hidden="true"
                  >
                    <p className="text-xs text-slate-200 font-medium">
                      PMMY Mudra · Stand-Up India · PMEGP · PM Vishwakarma
                    </p>
                  </div>
                </div>
              </section>

              {/* 4-Column KPI Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-400">{t.kpiMatchedSchemes}</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-100 mt-1.5">
                    {matchedSchemesWithData.length}
                  </p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-400">{t.kpiMaxSubsidy}</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-100 mt-1.5">
                    {formatINRCompact(topFinancingLimit)}
                  </p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-400">{t.kpiActiveApps}</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-100 mt-1.5">
                    {applications.length}
                  </p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-400">{t.kpiVerifiedDocs}</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-100 mt-1.5">
                    {verifiedDocStats.verified}/{verifiedDocStats.total || 0}
                  </p>
                </div>
              </section>

              {/* Compact Profile Builder */}
              <ProfileForm
                profile={profile}
                onChange={setProfile}
                onSubmit={() => runAIMatch(profile, language, schemes)}
                isLoading={isMatching}
                t={t}
                language={language}
                compact
              />

              {/* AI Recommendations Feed */}
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                  <h2 className="text-xl font-bold text-slate-100 font-display">
                    {t.recommendationsHeading}
                  </h2>
                  {aiResult?.generatedAt && (
                    <p className="text-xs text-slate-400 font-mono tabular-nums">
                      {profile.fullName} · {profile.occupation}
                    </p>
                  )}
                </div>

                {aiResult?.summary && !isMatching && !matchError && (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 text-sm text-slate-300 leading-relaxed">
                    {aiResult.summary}
                  </div>
                )}

                {matchError && (
                  <div className="bg-red-950/50 border border-red-900 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3 text-sm text-red-300">
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                      <span>{matchError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => runAIMatch(profile, language, schemes)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {isMatching && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {[1, 2, 3, 4].map((skeleton) => (
                      <div
                        key={skeleton}
                        className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 animate-pulse"
                      >
                        <div className="h-3 w-48 bg-slate-800 rounded" />
                        <div className="h-6 w-3/4 bg-slate-800 rounded" />
                        <div className="h-14 w-full bg-slate-950 rounded" />
                        <div className="h-9 w-40 bg-slate-800 rounded" />
                      </div>
                    ))}
                  </div>
                )}

                {!isMatching && !matchError && matchedSchemesWithData.length === 0 && (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center space-y-3">
                    <h3 className="text-base font-semibold text-slate-100">
                      {t.recommendationsEmptyTitle}
                    </h3>
                    <p className="text-sm text-slate-400 max-w-lg mx-auto">
                      {t.recommendationsEmptyDesc}
                    </p>
                  </div>
                )}

                {!isMatching && matchedSchemesWithData.length > 0 && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {matchedSchemesWithData.map(({ rec, scheme }) => {
                      const isHigh = rec.matchLabel === 'High Fit';
                      return (
                        <article
                          key={scheme.id}
                          className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5"
                        >
                          <div className="space-y-4">
                            <div className="flex items-start justify-between gap-4">
                              <div className="min-w-0">
                                <p className="text-xs text-slate-400 truncate">
                                  {scheme.ministry} ·{' '}
                                  {scheme.collateralRequired
                                    ? t.collateralRequired
                                    : t.collateralFree}
                                </p>
                                <h3 className="text-lg font-bold text-slate-100 font-display mt-1">
                                  {scheme.name}
                                </h3>
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                                  isHigh ? 'text-emerald-400' : 'text-indigo-400'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{rec.matchLabel}</span>
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-4 py-3 border-y border-slate-800">
                              <div>
                                <p className="text-xs text-slate-400">{t.kpiMaxSubsidy}</p>
                                <p className="text-base font-bold font-mono tabular-nums text-slate-100 mt-0.5">
                                  {scheme.maxBenefitDisplay}
                                </p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-400">{t.estimatedBenefit}</p>
                                <p className="text-xs font-semibold text-slate-200 mt-1">
                                  {rec.estimatedBenefit}
                                </p>
                              </div>
                            </div>

                            <div>
                              <p className="text-xs font-semibold text-slate-200 mb-1">
                                {t.whyQualify}
                              </p>
                              <p className="text-sm text-slate-300 leading-relaxed">
                                {rec.eligibilityReason}
                              </p>
                            </div>

                            <div className="space-y-2">
                              <p className="text-xs font-semibold text-slate-200">
                                {t.actionSteps}
                              </p>
                              <ol className="space-y-1 text-xs text-slate-300 list-decimal list-inside">
                                {rec.actionSteps.slice(0, 3).map((step) => (
                                  <li key={step}>{step}</li>
                                ))}
                              </ol>
                            </div>

                            <p className="text-xs text-slate-400">
                              <span className="font-semibold text-slate-200">
                                {t.requiredDocs}:
                              </span>{' '}
                              {rec.priorityDocuments.join(' · ')}
                            </p>
                          </div>

                          <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setDrawerScheme(scheme)}
                              className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {t.btnAskGuide}
                            </button>

                            <button
                              type="button"
                              disabled={isSubmittingApp}
                              onClick={() =>
                                handleStartApplication(scheme, rec.estimatedBenefit)
                              }
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>{t.btnApplyTrack}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === 'schemes' && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-100 font-display">
                    {t.directoryTitle}
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">{t.directorySubtitle}</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingScheme(null);
                    setSchemeModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add My Scheme</span>
                </button>
              </div>

              {/* Search & Segmented Filters */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
                <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="w-full pl-10 pr-4 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                    {(
                      [
                        { key: 'All', label: t.filterAll },
                        { key: 'Loan', label: t.filterLoan },
                        { key: 'Capital Subsidy', label: t.filterSubsidy },
                        { key: 'Artisan & Vendor', label: t.filterArtisan },
                        { key: 'Credit Guarantee', label: t.filterGuarantee },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setCategoryFilter(cat.key)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          categoryFilter === cat.key
                            ? 'bg-slate-800 text-slate-100'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-400 mr-1">Target Group:</span>
                    {['All', 'SC', 'ST', 'OBC', 'Women', 'Minority', 'Artisans'].map((grp) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setGroupFilter(grp)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          groupFilter === grp
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {grp}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setSourceFilter('all')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        sourceFilter === 'all'
                          ? 'bg-slate-800 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      All ({schemes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceFilter('custom')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        sourceFilter === 'custom'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      My Schemes ({customSchemesCount})
                    </button>
                  </div>
                </div>
              </div>

              {filteredDirectorySchemes.length === 0 ? (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-200">
                    No schemes match the selected filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceFilter('all');
                      setCategoryFilter('All');
                      setGroupFilter('All');
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 text-xs font-medium text-indigo-300 bg-indigo-500/15 hover:bg-indigo-500/25 rounded-lg cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredDirectorySchemes.map((scheme) => {
                    const editable = canManageScheme(scheme);
                    const isDeleting = confirmDeleteId === scheme.id;
                    return (
                      <article
                        key={scheme.id}
                        className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs text-slate-400 truncate">
                              {scheme.category} · {scheme.ministry}
                            </p>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {scheme.source === 'custom' && (
                                <span className="text-[11px] font-medium text-indigo-300 bg-indigo-500/15 px-2 py-0.5 rounded">
                                  Custom
                                </span>
                              )}
                              {scheme.visibility === 'private' && (
                                <span
                                  title="Private — visible only to you"
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>Private</span>
                                </span>
                              )}
                            </div>
                          </div>

                          <h2 className="text-lg font-bold text-slate-100 font-display">
                            {scheme.name}
                          </h2>
                          <p className="text-sm text-slate-300 leading-relaxed">
                            {scheme.summary}
                          </p>
                          <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-800">
                            <div>
                              <p className="text-xs text-slate-400">{t.kpiMaxSubsidy}</p>
                              <p className="text-base font-bold font-mono tabular-nums text-slate-100 mt-0.5">
                                {scheme.maxBenefitDisplay}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-400">{t.estimatedBenefit}</p>
                              <p className="text-xs font-semibold text-slate-200 mt-1">
                                {scheme.subsidyRate}
                              </p>
                            </div>
                          </div>
                          <p className="text-xs text-slate-400">
                            Target: {scheme.targetGroups.join(' · ')}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-slate-800 space-y-3">
                          {editable && (
                            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingScheme(scheme);
                                    setSchemeModalOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleVisibility(scheme)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
                                >
                                  {scheme.visibility === 'private' ? (
                                    <>
                                      <Globe className="w-3 h-3" />
                                      <span>Make Public</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3 h-3" />
                                      <span>Make Private</span>
                                    </>
                                  )}
                                </button>
                              </div>

                              {isDeleting ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteScheme(scheme.id)}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-500 rounded cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(scheme.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-3">
                            <a
                              href={scheme.portalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-100 whitespace-nowrap shrink-0"
                            >
                              <span>{scheme.portalLabel}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setDrawerScheme(scheme)}
                                className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {t.btnAskGuide}
                              </button>
                              <button
                                type="button"
                                disabled={isSubmittingApp}
                                onClick={() => handleStartApplication(scheme)}
                                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {t.btnApplyTrack}
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === 'tracker' && (
            <ApplicationTracker
              applications={applications}
              selectedAppId={selectedAppId}
              onSelectApp={setSelectedAppId}
              onToggleDocument={handleToggleDocument}
              onAddDocument={handleAddDocument}
              onRemoveDocument={handleRemoveDocument}
              onAdvanceStage={handleAdvanceStage}
              onExploreSchemes={() => setActiveTab('schemes')}
              isLiveConnected={isLiveConnected}
              lastSyncedAt={lastSyncedAt}
              busyAppId={busyAppId}
              t={t}
            />
          )}

          {activeTab === 'advisor' && (
            <SahayChatbot
              profile={profile}
              applications={applications}
              language={language}
              t={t}
              messages={sahayChat.messages}
              isSending={sahayChat.isSending}
              streamingMessageId={sahayChat.streamingMessageId}
              chatError={sahayChat.chatError}
              useSearchGrounding={sahayChat.useSearchGrounding}
              onToggleSearchGrounding={sahayChat.setUseSearchGrounding}
              onSendMessage={sahayChat.sendMessage}
              onStopStreaming={sahayChat.stopStreaming}
              onClearChat={sahayChat.clearChat}
            />
          )}

          {activeTab === 'explore3d' && (
            <SchemeStudio3D
              schemes={schemes}
              profile={profile}
              onExit={() => setActiveTab('overview')}
              onInspectScheme={(scheme) => setDrawerScheme(scheme)}
              onStartApplication={(scheme) => handleStartApplication(scheme)}
            />
          )}

          {activeTab === 'profile' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-100 font-display">
                  {t.navProfile}
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Keep your category, income, and business details updated for accurate scheme eligibility matching.
                </p>
              </div>
              <ProfileForm
                profile={profile}
                onChange={setProfile}
                onSubmit={handleProfileSave}
                isLoading={isMatching}
                t={t}
                language={language}
                savedNotice={profileSavedNotice}
              />
            </section>
          )}
        </main>
      </div>

      <SchemeGuideDrawer
        scheme={drawerScheme}
        profile={profile}
        language={language}
        t={t}
        onClose={() => setDrawerScheme(null)}
        onStartApplication={(scheme) => handleStartApplication(scheme)}
        isSubmittingApp={isSubmittingApp}
      />

      <SchemeFormModal
        open={schemeModalOpen}
        editingScheme={editingScheme}
        onClose={() => {
          setSchemeModalOpen(false);
          setEditingScheme(null);
        }}
        onSave={handleSaveScheme}
        isSaving={isSavingScheme}
        isSignedIn={Boolean(user)}
        onSignIn={signInWithGoogle}
        authBusy={authBusy}
      />

      {activeTab !== 'explore3d' && activeTab !== 'advisor' && (
        <FloatingChatbot
          open={chatbotOpen}
          onOpenChange={setChatbotOpen}
          onExpandFullView={() => setActiveTab('advisor')}
          profile={profile}
          applications={applications}
          language={language}
          t={t}
          messages={sahayChat.messages}
          isSending={sahayChat.isSending}
          streamingMessageId={sahayChat.streamingMessageId}
          chatError={sahayChat.chatError}
          useSearchGrounding={sahayChat.useSearchGrounding}
          onToggleSearchGrounding={sahayChat.setUseSearchGrounding}
          onSendMessage={sahayChat.sendMessage}
          onStopStreaming={sahayChat.stopStreaming}
          onClearChat={sahayChat.clearChat}
        />
      )}
    </div>
  );
}
