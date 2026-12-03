import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  ExternalLink,
  Globe,
  Loader2,
  Maximize2,
  Mic,
  Send,
  Square,
  Trash2,
  X,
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

interface FloatingChatbotProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExpandFullView: () => void;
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

const QUICK_CHIPS = [
  'Which schemes match my category and income?',
  'Check my pending physical documents',
  'How do I get a Rural Area or Caste Certificate?',
  'Compare PMEGP vs PM Vishwakarma',
];

export const FloatingChatbot: React.FC<FloatingChatbotProps> = ({
  open,
  onOpenChange,
  onExpandFullView,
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
  const inputRef = useRef<HTMLInputElement | null>(null);

  const { isRecording, isTranscribing, voiceError, toggleRecording } = useVoiceRecorder({
    language,
    onTranscript: (transcript) => {
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    },
  });

  useEffect(() => {
    if (open) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages, isSending]);

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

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

  if (!open) {
    return (
      <div className="fixed bottom-5 right-5 z-40">
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open Sahay AI Chatbot"
          className="inline-flex items-center gap-2.5 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-xl shadow-black/40 border border-indigo-400/40 transition-colors cursor-pointer"
        >
          <Bot className="w-5 h-5 shrink-0" />
          <span>AI Chatbot</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Sahay AI Chatbot"
      className="fixed bottom-5 right-5 z-40 w-[min(420px,calc(100vw-2rem))] h-[min(590px,calc(100vh-5.5rem))] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl shadow-black/60 flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {!avatarFailed ? (
            <img
              src={advisorPortrait}
              alt="Sahay AI Chatbot"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-8 h-8 rounded-lg object-cover border border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-300 shrink-0">
              <Bot className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-100 truncate">Sahay AI Chatbot</h2>
            <p className="text-[11px] text-slate-400 truncate">
              {profile.casteCategory} · {profile.state} · {pendingDocsCount} pending docs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title={
              useSearchGrounding
                ? 'Live Google Search Grounding: On'
                : 'Live Google Search Grounding: Off'
            }
            onClick={() => onToggleSearchGrounding(!useSearchGrounding)}
            className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
              useSearchGrounding
                ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title="Expand to Full Chatbot View"
            onClick={() => {
              onOpenChange(false);
              onExpandFullView();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title={t.advisorClearChat}
            onClick={onClearChat}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title="Close Chatbot"
            onClick={() => onOpenChange(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Message Thread */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-900">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const isStreamingThis = streamingMessageId === msg.id;

          if (!isUser && !msg.text.trim() && isStreamingThis) {
            return (
              <div key={msg.id} className="flex items-start">
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-300 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                  <span>Thinking...</span>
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
                className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-950 border border-slate-800 text-slate-200'
                }`}
              >
                <ChatMessageBody text={msg.text} isUser={isUser} />
                {isStreamingThis && msg.text.trim() && (
                  <span className="inline-block w-1.5 h-3.5 ml-1 bg-indigo-400 align-middle animate-pulse" />
                )}
              </div>

              {!isUser && msg.sources && msg.sources.length > 0 && (
                <div className="mt-1.5 max-w-[90%] flex flex-wrap gap-x-3 gap-y-1">
                  {msg.sources.slice(0, 3).map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 hover:underline"
                    >
                      <span className="truncate max-w-[170px]">{src.title}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {(chatError || voiceError) && (
          <div className="p-2.5 bg-red-950/60 border border-red-900 rounded-lg text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{chatError || voiceError}</span>
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      {/* Starter Chips */}
      {messages.length <= 2 && (
        <div className="px-3.5 py-2.5 border-t border-slate-800 bg-slate-950/60 flex flex-wrap gap-1.5 shrink-0">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isSending}
              onClick={() => onSendMessage(chip)}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-300 bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-800 rounded-lg transition-colors text-left cursor-pointer disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-800 bg-slate-950 flex items-center gap-2 shrink-0"
      >
        <button
          type="button"
          onClick={toggleRecording}
          disabled={isTranscribing || isSending}
          title={isRecording ? t.voiceRecordStop : t.voiceRecordStart}
          className={`p-2 rounded-lg transition-colors shrink-0 cursor-pointer ${
            isRecording
              ? 'bg-red-600 text-white hover:bg-red-500'
              : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
          } disabled:opacity-50`}
        >
          {isTranscribing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isRecording ? (
            <Square className="w-4 h-4 fill-current" />
          ) : (
            <Mic className="w-4 h-4" />
          )}
        </button>

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about schemes, subsidies, docs..."
          disabled={isSending}
          className="flex-1 min-w-0 px-3 py-2 text-xs text-slate-100 bg-slate-900 border border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-500"
        />

        {isSending ? (
          <button
            type="button"
            onClick={onStopStreaming}
            title="Stop response"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors shrink-0 cursor-pointer"
          >
            <Square className="w-4 h-4 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            title={t.guideSendBtn}
            className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        )}
      </form>
    </section>
  );
};
