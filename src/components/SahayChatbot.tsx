import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Globe,
  Loader2,
  Mic,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import advisorPortrait from '../assets/images/sahay_advisor_portrait_1795963478876.jpg';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.ts';
import { UITranslations } from '../i18n/translations.ts';
import {
  ChatMessage,
  EntrepreneurProfile,
  SupportedLanguage,
  TrackedApplication,
} from '../types.ts';
import { ChatMessageBody } from './ChatMessageBody.tsx';

interface SahayChatbotProps {
  profile: EntrepreneurProfile;
  applications: TrackedApplication[];
  language: SupportedLanguage;
  t: UITranslations;
  messages: ChatMessage[];
  isSending: boolean;
  streamingMessageId: string | null;
  chatError: string | null;
  useSearchGrounding: boolean;
  onToggleSearchGrounding: (value: boolean) => void;
  onSendMessage: (text: string) => void;
  onStopStreaming: () => void;
  onClearChat: () => void;
}

const STARTER_PROMPTS = [
  'Which physical documents should I carry to the District Industries Centre (DIC) for PMEGP?',
  'What are the latest 2026 updates and interest rates for PM Vishwakarma and Mudra loans?',
  'How do I get a Rural Area Certificate or SC/ST Caste Certificate verified quickly?',
  'Compare Stand-Up India vs PMEGP subsidy benefits for my business plan.',
];

export const SahayChatbot: React.FC<SahayChatbotProps> = ({
  profile,
  applications,
  language,
  t,
  messages,
  isSending,
  streamingMessageId,
  chatError,
  useSearchGrounding,
  onToggleSearchGrounding,
  onSendMessage,
  onStopStreaming,
  onClearChat,
}) => {
  const [input, setInput] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const { isRecording, isTranscribing, voiceError, toggleRecording } = useVoiceRecorder({
    language,
    onTranscript: (transcript) => {
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;
    onSendMessage(input);
    setInput('');
  };

  const pendingDocsCount = applications.reduce(
    (sum, app) => sum + app.documents.filter((d) => !d.verified).length,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {!avatarFailed ? (
            <img
              src={advisorPortrait}
              alt="Sahay.ai Financial Inclusion Chatbot"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-11 h-11 rounded-xl object-cover border border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-sm font-semibold text-indigo-300 shrink-0">
              SA
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-slate-100 font-display">
              {t.advisorTitle}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">{t.advisorSubtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs font-medium text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={useSearchGrounding}
              onChange={(e) => onToggleSearchGrounding(e.target.checked)}
              className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500"
            />
            <Globe className="w-3.5 h-3.5 text-indigo-400" />
            <span>{t.advisorSearchToggle}</span>
          </label>

          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-800 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.advisorClearChat}</span>
          </button>
        </div>
      </div>

      {/* Context strip */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <span>
          <strong className="text-slate-100">{profile.fullName}</strong> ·{' '}
          {profile.casteCategory} · {profile.occupation} · {profile.state}
        </span>
        <span className="font-mono tabular-nums text-slate-400">
          {applications.length} Active Apps · {pendingDocsCount} Pending Physical Docs
        </span>
      </div>

      {/* Main Chat Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl flex flex-col h-[560px]">
        {/* Scrollable Message Thread */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isStreamingThis = streamingMessageId === msg.id;

            if (!isUser && !msg.text.trim() && isStreamingThis) {
              return (
                <div key={msg.id} className="flex items-start">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-300 flex items-center gap-2.5">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                    <span>{t.btnFindingSchemes}</span>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-950 border border-slate-800 text-slate-200'
                  }`}
                >
                  <ChatMessageBody text={msg.text} isUser={isUser} />
                  {isStreamingThis && msg.text.trim() && (
                    <span className="inline-block w-1.5 h-4 ml-1 bg-indigo-400 align-middle animate-pulse" />
                  )}
                </div>

                {!isUser && msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 max-w-3xl space-y-1">
                    <p className="text-xs font-medium text-slate-400">{t.sourcesLabel}:</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {msg.sources.slice(0, 4).map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 hover:underline"
                        >
                          <span className="truncate max-w-[220px]">{src.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {(chatError || voiceError) && (
            <div className="p-3 bg-red-950/60 border border-red-900 rounded-lg text-xs text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{chatError || voiceError}</span>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        {/* Quick Prompts */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/50 flex flex-wrap gap-2">
          {STARTER_PROMPTS.map((promptText) => (
            <button
              key={promptText}
              type="button"
              disabled={isSending}
              onClick={() => onSendMessage(promptText)}
              className="px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-800 rounded-lg transition-colors text-left cursor-pointer disabled:opacity-50"
            >
              {promptText}
            </button>
          ))}
        </div>

        {/* Input & Voice Bar */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-800 flex items-center gap-2.5 bg-slate-900 rounded-b-xl"
        >
          <button
            type="button"
            onClick={toggleRecording}
            disabled={isTranscribing || isSending}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isRecording
                ? 'bg-red-600 text-white hover:bg-red-500'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            } disabled:opacity-50`}
          >
            {isTranscribing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isRecording ? (
              <Square className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
            <span>
              {isTranscribing
                ? t.voiceTranscribing
                : isRecording
                  ? t.voiceRecordStop
                  : t.voiceRecordStart}
            </span>
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.advisorInputPlaceholder}
            disabled={isSending}
            className="flex-1 px-3.5 py-2.5 text-sm text-slate-100 bg-slate-950 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-500"
          />

          {isSending ? (
            <button
              type="button"
              onClick={onStopStreaming}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t.guideSendBtn}</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
