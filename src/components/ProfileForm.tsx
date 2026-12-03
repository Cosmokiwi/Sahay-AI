import React from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { INDIAN_STATES, PRESET_PROFILES } from '../data/schemes.ts';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.ts';
import { UITranslations } from '../i18n/translations.ts';
import {
  AreaType,
  BusinessStage,
  CasteCategory,
  EntrepreneurProfile,
  GenderOption,
  SupportedLanguage,
} from '../types.ts';

interface ProfileFormProps {
  profile: EntrepreneurProfile;
  onChange: (updated: EntrepreneurProfile) => void;
  onSubmit: () => void;
  isLoading: boolean;
  t: UITranslations;
  language: SupportedLanguage;
  compact?: boolean;
  savedNotice?: boolean;
}

const CASTE_CATEGORIES: CasteCategory[] = ['SC', 'ST', 'OBC', 'Minority', 'EWS', 'General'];
const GENDERS: GenderOption[] = ['Female', 'Male', 'Other'];
const AREA_TYPES: AreaType[] = ['Rural', 'Urban'];
const BUSINESS_STAGES: BusinessStage[] = ['Idea', 'New Enterprise', 'Existing MSME'];

export const ProfileForm: React.FC<ProfileFormProps> = ({
  profile,
  onChange,
  onSubmit,
  isLoading,
  t,
  language,
  compact = false,
  savedNotice = false,
}) => {
  const updateField = <K extends keyof EntrepreneurProfile>(
    key: K,
    value: EntrepreneurProfile[K],
  ) => {
    onChange({ ...profile, [key]: value });
  };

  const { isRecording, isTranscribing, voiceError, toggleRecording } = useVoiceRecorder({
    language,
    onTranscript: (transcript) => {
      updateField(
        'businessRequirement',
        profile.businessRequirement
          ? `${profile.businessRequirement} ${transcript}`
          : transcript,
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  const inputClass =
    'w-full px-3 py-2 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-500';

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h2 className="text-lg font-semibold text-slate-100 font-display">
            {t.profileCardTitle}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {profile.fullName} · {profile.casteCategory} · {profile.district}, {profile.state}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400 mr-1">{t.profilePresetsLabel}:</span>
          {PRESET_PROFILES.map((preset) => {
            const isSelected = profile.fullName === preset.profile.fullName;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange(preset.profile)}
                title={preset.subtitle}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-slate-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldFullName}
          </label>
          <input
            type="text"
            required
            value={profile.fullName}
            onChange={(e) => updateField('fullName', e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldCaste}
          </label>
          <select
            value={profile.casteCategory}
            onChange={(e) => updateField('casteCategory', e.target.value as CasteCategory)}
            className={inputClass}
          >
            {CASTE_CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-slate-900">
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldGender}
          </label>
          <select
            value={profile.gender}
            onChange={(e) => updateField('gender', e.target.value as GenderOption)}
            className={inputClass}
          >
            {GENDERS.map((g) => (
              <option key={g} value={g} className="bg-slate-900">
                {g}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldAreaType}
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {AREA_TYPES.map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => updateField('areaType', area)}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  profile.areaType === area
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {area}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldOccupation}
          </label>
          <input
            type="text"
            required
            value={profile.occupation}
            onChange={(e) => updateField('occupation', e.target.value)}
            placeholder="e.g. Handloom Weaver, Street Food Vendor, Dairy Unit"
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldState}
          </label>
          <select
            value={profile.state}
            onChange={(e) => updateField('state', e.target.value)}
            className={inputClass}
          >
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st} className="bg-slate-900">
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldDistrict}
          </label>
          <input
            type="text"
            value={profile.district}
            onChange={(e) => updateField('district', e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldAnnualIncome}
          </label>
          <input
            type="number"
            min={0}
            step={5000}
            value={profile.annualIncome}
            onChange={(e) => updateField('annualIncome', Number(e.target.value) || 0)}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldFundingNeeded}
          </label>
          <input
            type="number"
            min={10000}
            step={10000}
            value={profile.fundingNeeded}
            onChange={(e) => updateField('fundingNeeded', Number(e.target.value) || 0)}
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t.fieldBusinessStage}
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {BUSINESS_STAGES.map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => updateField('businessStage', stage)}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 truncate cursor-pointer ${
                  profile.businessStage === stage
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {stage}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!compact && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-medium text-slate-300">
              {t.fieldBusinessRequirement}
            </label>
            <button
              type="button"
              onClick={toggleRecording}
              disabled={isTranscribing}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isRecording
                  ? 'bg-red-600 text-white hover:bg-red-500'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              } disabled:opacity-50`}
            >
              {isTranscribing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isRecording ? (
                <Square className="w-3 h-3 fill-current" />
              ) : (
                <Mic className="w-3.5 h-3.5" />
              )}
              <span>
                {isTranscribing
                  ? t.voiceTranscribing
                  : isRecording
                    ? t.voiceRecordStop
                    : t.voiceRecordStart}
              </span>
            </button>
          </div>
          <textarea
            rows={2}
            value={profile.businessRequirement}
            onChange={(e) => updateField('businessRequirement', e.target.value)}
            className={inputClass}
          />
          {voiceError && <p className="text-xs text-red-400">{voiceError}</p>}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-800">
        <div className="flex flex-wrap items-center gap-6">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={profile.hasUdyam}
              onChange={(e) => updateField('hasUdyam', e.target.checked)}
              className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500"
            />
            <span>{t.fieldHasUdyam}</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={profile.hasCasteCertificate}
              onChange={(e) => updateField('hasCasteCertificate', e.target.checked)}
              className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500"
            />
            <span>{t.fieldHasCasteCert}</span>
          </label>
        </div>

        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-400">{t.profileSavedNote}</span>
          )}
          <button
            type="submit"
            disabled={isLoading}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 focus-visible:ring-indigo-500"
          >
            {isLoading ? t.btnFindingSchemes : compact ? t.btnFindSchemes : t.saveProfileBtn}
          </button>
        </div>
      </div>
    </form>
  );
};
