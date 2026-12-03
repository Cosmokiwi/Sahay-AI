import { useCallback, useRef, useState } from 'react';
import {
  ChatMessage,
  EntrepreneurProfile,
  GovernmentScheme,
  GroundingSource,
  SupportedLanguage,
  TrackedApplication,
} from '../types.ts';

interface UseSahayChatOptions {
  profile: EntrepreneurProfile;
  applications: TrackedApplication[];
  schemes: GovernmentScheme[];
  language: SupportedLanguage;
}

export function useSahayChat({
  profile,
  schemes,
  language,
}: UseSahayChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-msg',
      role: 'model',
      text: `Namaste **${profile.fullName}**. I am your **Sahay.ai Chatbot**. Ask me about central or custom schemes, exact physical document checklists, subsidy limits, or your live application status.`,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [isSending, setIsSending] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [useSearchGrounding, setUseSearchGrounding] = useState(true);

  const abortRef = useRef<AbortController | null>(null);

  const stopStreaming = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsSending(false);
    setStreamingMessageId(null);
  }, []);

  const clearChat = useCallback(() => {
    stopStreaming();
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'model',
        text: `Namaste **${profile.fullName}**. Conversation cleared. How can I assist you with government schemes, subsidies, or document verification today?`,
        timestamp: new Date().toISOString(),
      },
    ]);
    setChatError(null);
  }, [profile.fullName, stopStreaming]);

  const sendMessage = useCallback(
    async (textToSend: string) => {
      const trimmed = textToSend.trim();
      if (!trimmed || isSending) return;

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
      };

      const modelId = `model-${Date.now() + 1}`;
      const placeholderModelMsg: ChatMessage = {
        id: modelId,
        role: 'model',
        text: '',
        timestamp: new Date().toISOString(),
        sources: [],
      };

      const historyPayload = [...messages, userMsg].map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setMessages((prev) => [...prev, userMsg, placeholderModelMsg]);
      setIsSending(true);
      setStreamingMessageId(modelId);
      setChatError(null);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/ai/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            messages: historyPayload,
            profile,
            schemes,
            language,
            useSearchGrounding,
          }),
        });

        if (!res.ok || !res.body) {
          let errMessage = 'Unable to reach Sahay AI Chatbot.';
          try {
            const errJson = (await res.json()) as { error?: string };
            if (errJson.error) errMessage = errJson.error;
          } catch {
            // Keep generic message
          }
          throw new Error(errMessage);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulatedText = '';
        let finalSources: GroundingSource[] = [];

        const processEventBlock = (block: string) => {
          const lines = block.split('\n');
          let eventType = 'message';
          const dataParts: string[] = [];

          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventType = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataParts.push(line.slice(5).trim());
            }
          }

          if (dataParts.length === 0) return;
          const payload = JSON.parse(dataParts.join('\n')) as {
            text?: string;
            sources?: GroundingSource[];
            error?: string;
          };

          if (eventType === 'chunk' && payload.text) {
            accumulatedText += payload.text;
            setMessages((prev) =>
              prev.map((m) => (m.id === modelId ? { ...m, text: accumulatedText } : m)),
            );
          } else if (eventType === 'done') {
            finalSources = payload.sources || [];
            setMessages((prev) =>
              prev.map((m) =>
                m.id === modelId
                  ? {
                      ...m,
                      text:
                        accumulatedText ||
                        'I could not formulate a response. Please try asking again.',
                      sources: finalSources,
                    }
                  : m,
              ),
            );
          } else if (eventType === 'error') {
            throw new Error(payload.error || 'AI Chatbot stream failed.');
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let separatorIdx = buffer.indexOf('\n\n');
          while (separatorIdx !== -1) {
            const rawBlock = buffer.slice(0, separatorIdx).trim();
            buffer = buffer.slice(separatorIdx + 2);
            if (rawBlock) {
              processEventBlock(rawBlock);
            }
            separatorIdx = buffer.indexOf('\n\n');
          }
        }

        if (buffer.trim()) {
          processEventBlock(buffer.trim());
        }
      } catch (err) {
        if ((err as { name?: string }).name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === modelId && !m.text.trim()
                ? { ...m, text: 'Response stopped.' }
                : m,
            ),
          );
        } else {
          setChatError(err instanceof Error ? err.message : 'Chat request failed.');
          setMessages((prev) => prev.filter((m) => m.id !== modelId || m.text.trim() !== ''));
        }
      } finally {
        abortRef.current = null;
        setIsSending(false);
        setStreamingMessageId(null);
      }
    },
    [isSending, language, messages, profile, schemes, useSearchGrounding],
  );

  return {
    messages,
    isSending,
    streamingMessageId,
    chatError,
    useSearchGrounding,
    setUseSearchGrounding,
    sendMessage,
    stopStreaming,
    clearChat,
  };
}
