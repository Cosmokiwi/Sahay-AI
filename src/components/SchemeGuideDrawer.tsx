import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { UITranslations } from '../i18n/translations.ts';
import { EntrepreneurProfile, GovernmentScheme, SupportedLanguage } from '../types.ts';

interface SchemeGuideDrawerProps {
  scheme: GovernmentScheme | null;
  profile: EntrepreneurProfile;
  language: SupportedLanguage;
  t: UITranslations;
  onClose: () => void;
  onStartApplication: (scheme: GovernmentScheme) => Promise<void>;
  isSubmittingApp: boolean;
}

export const SchemeGuideDrawer: React.FC<SchemeGuideDrawerProps> = ({
  scheme,
  profile,
  language,
  t,
  onClose,
  onStartApplication,
  isSubmittingApp,
}) => {
  const [question, setQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    setAiAnswer(null);
    setAiError(null);
    setQuestion('');
  }, [scheme?.id, language]);

  if (!scheme) return null;

  const askGuide = async (promptText: string) => {
    if (!promptText.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schemeId: scheme.id,
          scheme,
          profile,
          question: promptText,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reach Sahay AI guide.');
      }
      setAiAnswer(data.answer);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to fetch guidance.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askGuide(question);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={scheme.name}
        className="relative z-10 w-full max-w-2xl bg-slate-900 h-full overflow-y-auto border-l border-slate-800 flex flex-col"
      >
        <div className="px-6 py-5 border-b border-slate-800 flex items-start justify-between gap-4 sticky top-0 bg-slate-900 z-10">
          <div className="min-w-0">
            <p className="text-xs text-slate-400 truncate">
              {scheme.ministry} · {scheme.code}
            </p>
            <h2 className="text-xl font-bold text-slate-100 font-display mt-1">
              {scheme.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scheme details"
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-6 border-b border-slate-800">
            <div>
              <p className="text-xs text-slate-400">{t.kpiMaxSubsidy}</p>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-100 mt-1">
                {scheme.maxBenefitDisplay}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">{t.estimatedBenefit}</p>
              <p className="text-sm font-semibold text-slate-200 mt-1">{scheme.subsidyRate}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Interest & Security</p>
              <p className="text-sm font-medium text-slate-200 mt-1">
                {scheme.interestRate} ·{' '}
                <span className="text-emerald-400">
                  {scheme.collateralRequired ? t.collateralRequired : t.collateralFree}
                </span>
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">{scheme.summary}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-100 mb-3">
                Eligibility Conditions
              </h3>
              <ul className="space-y-2">
                {scheme.eligibilityRules.map((rule) => (
                  <li key={rule} className="flex items-start gap-2.5 text-sm text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-100 mb-3">
                {t.requiredDocs}
              </h3>
              <ul className="space-y-2">
                {scheme.requiredDocuments.map((doc) => (
                  <li key={doc} className="flex items-start gap-2.5 text-sm text-slate-300">
                    <FileText className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span>{t.guideDrawerTitle}</span>
              </h3>
              <span className="text-xs text-slate-400">
                Tailored to {profile.fullName}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={aiLoading}
                onClick={() =>
                  askGuide(
                    'Explain in simple everyday language if I am eligible for this scheme, how much subsidy or loan I can get, and any special concession for my category.',
                  )
                }
                className="px-3.5 py-2 text-xs font-medium text-indigo-300 bg-indigo-500/15 hover:bg-indigo-500/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {t.guideSimplifyBtn}
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() =>
                  askGuide(
                    'Draft a concise 1-page Detailed Project Report (DPR) outline for my business plan under this scheme, including estimated equipment cost, working capital, and revenue projection.',
                  )
                }
                className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {t.guideDprBtn}
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() =>
                  askGuide(
                    'Tell me step-by-step where and how to obtain the required documents (such as Udyam registration, caste certificate, or DPR) at a Common Service Centre (CSC) or online.',
                  )
                }
                className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {t.guideDocsBtn}
              </button>
            </div>

            <form onSubmit={handleCustomSubmit} className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t.guideCustomPlaceholder}
                className="flex-1 px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={aiLoading || !question.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t.guideSendBtn}</span>
              </button>
            </form>

            {aiLoading && (
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg flex items-center gap-3 text-sm text-slate-300">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400 shrink-0" />
                <span>{t.btnFindingSchemes}</span>
              </div>
            )}

            {aiError && (
              <div className="p-4 bg-red-950/60 border border-red-900 rounded-lg text-sm text-red-300">
                {aiError}
              </div>
            )}

            {aiAnswer && !aiLoading && (
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                {aiAnswer}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950 flex flex-wrap items-center justify-between gap-3 sticky bottom-0">
          <a
            href={scheme.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t.btnViewOfficial} ({scheme.portalLabel})</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            disabled={isSubmittingApp}
            onClick={() => onStartApplication(scheme)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.btnApplyTrack}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
