import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileWarning,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { UITranslations } from '../i18n/translations.ts';
import { ApplicationStage, TrackedApplication } from '../types.ts';

interface ApplicationTrackerProps {
  applications: TrackedApplication[];
  selectedAppId: string | null;
  onSelectApp: (id: string) => void;
  onToggleDocument: (appId: string, docIndex: number) => Promise<void>;
  onAddDocument: (appId: string, name: string, copyType: string) => Promise<void>;
  onRemoveDocument: (appId: string, docIndex: number) => Promise<void>;
  onAdvanceStage: (appId: string) => Promise<void>;
  onExploreSchemes: () => void;
  isLiveConnected: boolean;
  lastSyncedAt: string | null;
  busyAppId: string | null;
  t: UITranslations;
}

const STAGES: ApplicationStage[] = [
  'Submitted',
  'Document Verification',
  'Bank / Nodal Appraisal',
  'Subsidy Sanctioned',
  'Disbursed',
];

function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const ApplicationTracker: React.FC<ApplicationTrackerProps> = ({
  applications,
  selectedAppId,
  onSelectApp,
  onToggleDocument,
  onAddDocument,
  onRemoveDocument,
  onAdvanceStage,
  onExploreSchemes,
  isLiveConnected,
  lastSyncedAt,
  busyAppId,
  t,
}) => {
  const [docFilter, setDocFilter] = useState<'all' | 'pending' | 'verified'>('all');
  const [newDocName, setNewDocName] = useState('');
  const [newDocCopyType, setNewDocCopyType] = useState('Original + Self-Attested Photocopy');

  const selectedApp =
    applications.find((a) => a.id === selectedAppId) || applications[0] || null;

  if (applications.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center space-y-4">
        <h2 className="text-lg font-semibold text-slate-100 font-display">
          {t.noApplicationsTitle}
        </h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          {t.noApplicationsDesc}
        </p>
        <button
          type="button"
          onClick={onExploreSchemes}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.exploreSchemesBtn}
        </button>
      </div>
    );
  }

  const stageIndex = selectedApp ? STAGES.indexOf(selectedApp.currentStage) : 0;

  const filteredDocsWithIndex = selectedApp
    ? selectedApp.documents
        .map((doc, originalIndex) => ({ doc, originalIndex }))
        .filter(({ doc }) => {
          if (docFilter === 'verified') return doc.verified;
          if (docFilter === 'pending') return !doc.verified;
          return true;
        })
    : [];

  const verifiedCount = selectedApp
    ? selectedApp.documents.filter((d) => d.verified).length
    : 0;
  const pendingCount = selectedApp ? selectedApp.documents.length - verifiedCount : 0;

  const handleAddDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !newDocName.trim()) return;
    await onAddDocument(selectedApp.id, newDocName.trim(), newDocCopyType.trim());
    setNewDocName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 font-display">
            {t.trackerTitle}
          </h1>
          <p className="text-sm text-slate-400 mt-1">{t.trackerSubtitle}</p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
            <Radio className="w-3.5 h-3.5" />
            <span>{isLiveConnected ? t.liveStreamLabel : 'Reconnecting...'}</span>
          </span>
          {lastSyncedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-400">
                {formatDateTime(lastSyncedAt)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Applications Data Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-xs font-semibold text-slate-400">
                <th className="py-3 px-4 whitespace-nowrap">{t.colRefId}</th>
                <th className="py-3 px-4 whitespace-nowrap">{t.colScheme}</th>
                <th className="py-3 px-4 whitespace-nowrap">{t.colAgency}</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">{t.colAmount}</th>
                <th className="py-3 px-4 whitespace-nowrap">{t.colDocsStatus}</th>
                <th className="py-3 px-4 whitespace-nowrap">{t.colStage}</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">{t.colUpdated}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-sm">
              {applications.map((app) => {
                const isSelected = selectedApp?.id === app.id;
                const isDisbursed = app.currentStage === 'Disbursed';
                const isSanctioned = app.currentStage === 'Subsidy Sanctioned';
                const appVerified = app.documents.filter((d) => d.verified).length;
                const appPending = app.documents.length - appVerified;

                return (
                  <tr
                    key={app.id}
                    onClick={() => onSelectApp(app.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-indigo-500/10' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-200 whitespace-nowrap tabular-nums">
                      {app.referenceId}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-100 max-w-xs truncate">
                      {app.schemeName}
                    </td>
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                      {app.nodalAgency}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {formatCurrencyINR(app.requestedAmount)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${
                          appPending === 0 ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {appPending === 0 ? (
                          <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <FileWarning className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {appVerified}/{app.documents.length} {t.statusVerified}
                        </span>
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          isDisbursed || isSanctioned
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {isDisbursed || isSanctioned ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{t.stageLabels[app.currentStage]}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-400 whitespace-nowrap">
                      {formatDateTime(app.updatedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Application Live Detail Panel */}
      {selectedApp && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="font-mono font-medium text-slate-200">
                  {selectedApp.referenceId}
                </span>
                <span aria-hidden="true">·</span>
                <span>{selectedApp.nodalAgency}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedApp.estimatedSubsidy}</span>
              </div>
              <h2 className="text-lg font-bold text-slate-100 font-display mt-1">
                {selectedApp.schemeName}
              </h2>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                disabled={
                  busyAppId === selectedApp.id || selectedApp.currentStage === 'Disbursed'
                }
                onClick={() => onAdvanceStage(selectedApp.id)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    busyAppId === selectedApp.id ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  {selectedApp.currentStage === 'Disbursed'
                    ? t.stageLabels.Disbursed
                    : t.btnAdvanceStage}
                </span>
                {selectedApp.currentStage !== 'Disbursed' && (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* 5-Stage Progress Stepper */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {STAGES.map((stage, idx) => {
              const completed = idx <= stageIndex;
              const current = idx === stageIndex;
              return (
                <div
                  key={stage}
                  className={`p-3 rounded-lg border ${
                    current
                      ? 'border-indigo-500/70 bg-indigo-500/15'
                      : completed
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      0{idx + 1}
                    </span>
                    {completed && (
                      <Check
                        className={`w-3.5 h-3.5 ${
                          current ? 'text-indigo-400' : 'text-emerald-400'
                        }`}
                      />
                    )}
                  </div>
                  <p
                    className={`text-xs font-semibold mt-1.5 ${
                      current
                        ? 'text-indigo-200'
                        : completed
                          ? 'text-emerald-200'
                          : 'text-slate-500'
                    }`}
                  >
                    {t.stageLabels[stage]}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
            {/* Physical Document Verification Checklist */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    {t.documentChecklistTitle}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                    {verifiedCount} {t.statusVerified} · {pendingCount} {t.statusPending}
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg self-start">
                  {(
                    [
                      { id: 'all', label: `All (${selectedApp.documents.length})` },
                      { id: 'pending', label: `${t.statusPending} (${pendingCount})` },
                      { id: 'verified', label: `${t.statusVerified} (${verifiedCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDocFilter(tab.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        docFilter === tab.id
                          ? 'bg-slate-800 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950/50">
                {filteredDocsWithIndex.map(({ doc, originalIndex }) => (
                  <div
                    key={`${doc.name}-${originalIndex}`}
                    className="flex items-start justify-between gap-4 px-4 py-3.5 hover:bg-slate-800/40"
                  >
                    <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={doc.verified}
                        disabled={busyAppId === selectedApp.id}
                        onChange={() => onToggleDocument(selectedApp.id, originalIndex)}
                        className="w-4 h-4 mt-0.5 rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100">{doc.name}</p>
                        {(doc.physicalCopyType || doc.issuingOffice) && (
                          <p className="text-xs text-slate-400 mt-0.5">
                            {doc.physicalCopyType}
                            {doc.issuingOffice ? ` · ${doc.issuingOffice}` : ''}
                          </p>
                        )}
                        {doc.verified && doc.verifiedAt && (
                          <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                            {t.statusVerified}: {formatDateTime(doc.verifiedAt)}
                          </p>
                        )}
                      </div>
                    </label>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                          doc.verified ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {doc.verified ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{doc.verified ? t.statusVerified : t.statusPending}</span>
                      </span>

                      {doc.custom && (
                        <button
                          type="button"
                          aria-label={`Remove ${doc.name}`}
                          disabled={busyAppId === selectedApp.id}
                          onClick={() => onRemoveDocument(selectedApp.id, originalIndex)}
                          className="p-1 text-slate-500 hover:text-red-400 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Additional Physical Document */}
              <form
                onSubmit={handleAddDocSubmit}
                className="flex flex-col sm:flex-row gap-2 pt-1"
              >
                <input
                  type="text"
                  value={newDocName}
                  onChange={(e) => setNewDocName(e.target.value)}
                  placeholder={t.addPhysicalDocPlaceholder}
                  className="flex-1 px-3 py-2 text-xs text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-500"
                />
                <select
                  aria-label="Physical copy format"
                  value={newDocCopyType}
                  onChange={(e) => setNewDocCopyType(e.target.value)}
                  className="px-3 py-2 text-xs text-slate-200 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Original + Self-Attested Photocopy" className="bg-slate-900">
                    Original + Self-Attested Copy
                  </option>
                  <option value="Bank-Stamped Copy" className="bg-slate-900">
                    Bank-Stamped Copy
                  </option>
                  <option value="Gazetted Officer Attested Copy" className="bg-slate-900">
                    Gazetted Attested Copy
                  </option>
                  <option value="Signed Printed Copy" className="bg-slate-900">
                    Signed Printed Copy
                  </option>
                </select>
                <button
                  type="submit"
                  disabled={!newDocName.trim() || busyAppId === selectedApp.id}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.addPhysicalDocBtn}</span>
                </button>
              </form>

              <div className="p-4 bg-slate-950 border border-slate-800 rounded-lg space-y-1">
                <p className="text-xs font-medium text-slate-400">
                  {t.officerRemarkLabel}
                </p>
                <p className="text-sm text-slate-200">{selectedApp.officerRemark}</p>
                <p className="text-xs text-slate-400 pt-1">
                  Next: {selectedApp.nextMilestone}
                </p>
              </div>
            </div>

            {/* Chronological Milestone History */}
            <div className="lg:col-span-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-100">
                {t.timelineTitle}
              </h3>

              <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950/50 max-h-[460px] overflow-y-auto">
                {[...selectedApp.timeline].reverse().map((event) => (
                  <div key={event.id} className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-indigo-400">
                        {t.stageLabels[event.stage]}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        {formatDateTime(event.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-100">{event.title}</p>
                    <p className="text-xs text-slate-300">{event.note}</p>
                    <p className="text-xs text-slate-500 pt-0.5">{event.actor}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
