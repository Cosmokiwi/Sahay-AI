import React, { useEffect, useState } from 'react';
import { Loader2, Lock, Globe, X } from 'lucide-react';
import {
  formatINRDisplay,
  SCHEME_LIMITS,
  SchemeDraftInput,
} from '../services/schemesDb.ts';
import { GovernmentScheme, SchemeCategory } from '../types.ts';

interface SchemeFormModalProps {
  open: boolean;
  editingScheme: GovernmentScheme | null;
  onClose: () => void;
  onSave: (draft: SchemeDraftInput) => Promise<void>;
  isSaving: boolean;
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  authBusy: boolean;
}

const CATEGORIES: SchemeCategory[] = [
  'Loan',
  'Capital Subsidy',
  'Artisan & Vendor',
  'Credit Guarantee',
];

const EMPTY_FORM = {
  code: '',
  name: '',
  shortName: '',
  ministry: '',
  category: 'Capital Subsidy' as SchemeCategory,
  maxBenefitAmount: '500000',
  subsidyRate: '',
  interestRate: '',
  collateralRequired: false,
  targetGroupsText: 'SC, ST, OBC, Women, Artisans',
  eligibleStates: 'All India',
  summary: '',
  eligibilityRulesText: '',
  requiredDocumentsText: 'Aadhaar Card\nBank Account Passbook\nCaste / Category Certificate',
  portalUrl: 'https://www.myscheme.gov.in',
  nodalAgency: '',
  visibility: 'public' as 'public' | 'private',
};

export const SchemeFormModal: React.FC<SchemeFormModalProps> = ({
  open,
  editingScheme,
  onClose,
  onSave,
  isSaving,
  isSignedIn,
  onSignIn,
  authBusy,
}) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingScheme) {
      setForm({
        code: editingScheme.code,
        name: editingScheme.name,
        shortName: editingScheme.shortName,
        ministry: editingScheme.ministry,
        category: editingScheme.category,
        maxBenefitAmount: String(editingScheme.maxBenefitAmount || 500000),
        subsidyRate: editingScheme.subsidyRate,
        interestRate: editingScheme.interestRate,
        collateralRequired: editingScheme.collateralRequired,
        targetGroupsText: editingScheme.targetGroups.join(', '),
        eligibleStates: editingScheme.eligibleStates,
        summary: editingScheme.summary,
        eligibilityRulesText: editingScheme.eligibilityRules.join('\n'),
        requiredDocumentsText: editingScheme.requiredDocuments.join('\n'),
        portalUrl: editingScheme.portalUrl,
        nodalAgency: editingScheme.nodalAgency,
        visibility: editingScheme.visibility === 'private' ? 'private' : 'public',
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, editingScheme]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.name.trim().length < SCHEME_LIMITS.nameMin) {
      setFormError('Please enter a scheme name (at least 3 characters).');
      return;
    }
    if (form.summary.trim().length < SCHEME_LIMITS.summaryMin) {
      setFormError('Please provide a scheme summary (at least 10 characters).');
      return;
    }
    const maxBenefit = Number(form.maxBenefitAmount);
    if (!Number.isFinite(maxBenefit) || maxBenefit <= 0) {
      setFormError('Please enter a valid positive maximum benefit amount in INR.');
      return;
    }

    const targetGroups = form.targetGroupsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const eligibilityRules = form.eligibilityRulesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const requiredDocuments = form.requiredDocumentsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await onSave({
        code: form.code.trim() || `CUSTOM-${Date.now().toString().slice(-4)}`,
        name: form.name.trim(),
        shortName: form.shortName.trim() || form.name.trim(),
        ministry: form.ministry.trim() || 'State Government / Nodal Department',
        category: form.category,
        maxBenefitAmount: maxBenefit,
        maxBenefitDisplay: formatINRDisplay(maxBenefit),
        subsidyRate: form.subsidyRate.trim() || 'Capital / Interest Assistance',
        interestRate: form.interestRate.trim() || 'Concessional Rate',
        collateralRequired: form.collateralRequired,
        targetGroups: targetGroups.length > 0 ? targetGroups : ['All Micro-Entrepreneurs'],
        eligibleStates: form.eligibleStates.trim() || 'All India',
        summary: form.summary.trim(),
        eligibilityRules:
          eligibilityRules.length > 0
            ? eligibilityRules
            : ['Registered Indian micro-entrepreneur aged 18+'],
        requiredDocuments:
          requiredDocuments.length > 0
            ? requiredDocuments
            : ['Aadhaar Card', 'Bank Account Passbook'],
        portalUrl: form.portalUrl.trim() || 'https://www.myscheme.gov.in',
        nodalAgency: form.nodalAgency.trim() || 'District Industries Centre (DIC)',
        visibility: form.visibility,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save scheme.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingScheme ? 'Edit Scheme' : 'Add Scheme to Database'}
        className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-xl flex flex-col"
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 sticky top-0 bg-slate-900 z-10">
          <div>
            <h2 className="text-lg font-bold text-slate-100 font-display">
              {editingScheme ? 'Edit Database Scheme' : 'Add Scheme to Database'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Saved schemes sync to your database and work with AI matching and tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scheme editor"
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isSignedIn ? (
          <div className="p-8 text-center space-y-4">
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Sign in with Google to save custom schemes into your Firestore database and manage them across sessions.
            </p>
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Sign in with Google</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {formError && (
              <div className="p-3.5 bg-red-950/60 border border-red-900 rounded-lg text-xs text-red-300">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Scheme Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEME_LIMITS.nameMax}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Tamil Nadu Women Artisan Equipment Subsidy"
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Short Name
                </label>
                <input
                  type="text"
                  maxLength={SCHEME_LIMITS.shortNameMax}
                  value={form.shortName}
                  onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                  placeholder="e.g., TN Artisan Subsidy"
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Scheme Code
                </label>
                <input
                  type="text"
                  maxLength={SCHEME_LIMITS.codeMax}
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="e.g., TN-ART-2026"
                  className="w-full px-3.5 py-2 text-sm font-mono text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Category *
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as SchemeCategory })
                  }
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-slate-900">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Ministry / Department *
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEME_LIMITS.ministryMax}
                  value={form.ministry}
                  onChange={(e) => setForm({ ...form, ministry: e.target.value })}
                  placeholder="e.g., State Dept. of Handlooms & Textiles"
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Max Benefit / Loan Limit (₹) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={SCHEME_LIMITS.maxBenefitMax}
                  value={form.maxBenefitAmount}
                  onChange={(e) => setForm({ ...form, maxBenefitAmount: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm font-mono text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Subsidy / Benefit Summary *
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEME_LIMITS.subsidyRateMax}
                  value={form.subsidyRate}
                  onChange={(e) => setForm({ ...form, subsidyRate: e.target.value })}
                  placeholder="e.g., 30% Capital Subsidy up to ₹1.5L"
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Interest Rate
                </label>
                <input
                  type="text"
                  maxLength={SCHEME_LIMITS.interestRateMax}
                  value={form.interestRate}
                  onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
                  placeholder="e.g., 5% p.a. or Zero Interest Grant"
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Eligible States / Region
                </label>
                <input
                  type="text"
                  maxLength={SCHEME_LIMITS.eligibleStatesMax}
                  value={form.eligibleStates}
                  onChange={(e) => setForm({ ...form, eligibleStates: e.target.value })}
                  placeholder="All India or State Name"
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Nodal Agency
                </label>
                <input
                  type="text"
                  maxLength={SCHEME_LIMITS.nodalAgencyMax}
                  value={form.nodalAgency}
                  onChange={(e) => setForm({ ...form, nodalAgency: e.target.value })}
                  placeholder="e.g., District Industries Centre (DIC)"
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Official Portal URL
                </label>
                <input
                  type="url"
                  maxLength={SCHEME_LIMITS.portalUrlMax}
                  value={form.portalUrl}
                  onChange={(e) => setForm({ ...form, portalUrl: e.target.value })}
                  placeholder="https://www.myscheme.gov.in"
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Target Groups (comma-separated, up to 12)
                </label>
                <input
                  type="text"
                  value={form.targetGroupsText}
                  onChange={(e) => setForm({ ...form, targetGroupsText: e.target.value })}
                  placeholder="SC, ST, OBC, Women, Artisans, Rural"
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Scheme Overview *
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={SCHEME_LIMITS.summaryMax}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Describe what the scheme funds, who benefits, and key concessions..."
                  className="w-full px-3.5 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Eligibility Rules (one per line)
                </label>
                <textarea
                  rows={3}
                  value={form.eligibilityRulesText}
                  onChange={(e) => setForm({ ...form, eligibilityRulesText: e.target.value })}
                  placeholder={'Applicant aged 18+ years\nAnnual family income below ₹3 Lakh'}
                  className="w-full px-3.5 py-2 text-xs text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Required Physical Documents (one per line)
                </label>
                <textarea
                  rows={3}
                  value={form.requiredDocumentsText}
                  onChange={(e) => setForm({ ...form, requiredDocumentsText: e.target.value })}
                  placeholder={'Aadhaar Card\nCaste Certificate\nEquipment Quotation'}
                  className="w-full px-3.5 py-2 text-xs text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-600"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.collateralRequired}
                  onChange={(e) => setForm({ ...form, collateralRequired: e.target.checked })}
                  className="rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500"
                />
                <span>Collateral required</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, visibility: 'public' })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    form.visibility === 'public'
                      ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Public Catalog</span>
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, visibility: 'private' })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    form.visibility === 'private'
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Only Me</span>
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{editingScheme ? 'Update Scheme' : 'Save Scheme to Database'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
