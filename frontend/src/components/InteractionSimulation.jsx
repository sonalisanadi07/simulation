import { useState, useRef, useEffect, useCallback } from 'react';
import { sendInteractionMessage, getInteractionFeedback } from '../api';
import { useSpeech } from '../hooks/useSpeech';
import HumanAvatar from './HumanAvatar';
import FeedbackReport from './FeedbackReport';

export default function InteractionSimulation({
  sessionId,
  initialGreeting,
  avatarEnabled,
  onReset,
}) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: initialGreeting },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [avatarStatus, setAvatarStatus] = useState('idle');
  const [avatarError, setAvatarError] = useState(null);
  const [avatarIsSpeaking, setAvatarIsSpeaking] = useState(false);
  const [conversationMode, setConversationMode] = useState(true);
  const [micReady, setMicReady] = useState(false);
  const [greetingDone, setGreetingDone] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const avatarRef = useRef(null);
  const initialSpokenRef = useRef(false);
  const conversationModeRef = useRef(true);
  const loadingRef = useRef(false);
  const startUserTurnRef = useRef(null);
  const handleSendRef = useRef(null);
  const sendingRef = useRef(false);
  const greetingDoneRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const avatarIsSpeakingRef = useRef(false);

  const useAvatarVoice = avatarEnabled && avatarStatus === 'ready';

  const {
    speechSupported,
    isListening,
    isCapturing,
    isSpeaking,
    liveTranscript,
    micError,
    ttsEnabled,
    setTtsEnabled,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    clearLiveTranscript,
    ensureMicPermission,
  } = useSpeech();

  const showLiveChat = conversationMode && speechSupported;

  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  useEffect(() => {
    avatarIsSpeakingRef.current = avatarIsSpeaking;
  }, [avatarIsSpeaking]);

  const resumeListening = useCallback(() => {
    if (!conversationModeRef.current || feedback || loadingRef.current) return;
    if (isSpeakingRef.current || avatarIsSpeakingRef.current) return;
    startUserTurnRef.current?.();
  }, [feedback]);

  const speakCharacter = useCallback(
    (text, onComplete) => {
      if (!text?.trim()) {
        onComplete?.();
        return;
      }
      if (useAvatarVoice) {
        stopSpeaking();
        let completed = false;
        const done = () => {
          if (completed) return;
          completed = true;
          onComplete?.();
        };
        avatarRef.current?.speak(text, done);
        const wordCount = text.split(/\s+/).length;
        setTimeout(done, Math.max(5000, wordCount * 400));
      } else if (ttsEnabled) {
        avatarRef.current?.stopSpeaking();
        speak(text, onComplete);
      } else {
        onComplete?.();
      }
    },
    [useAvatarVoice, ttsEnabled, speak, stopSpeaking],
  );

  const beginUserTurn = useCallback(async () => {
    if (!speechSupported || !conversationModeRef.current || loadingRef.current || feedback) {
      return false;
    }
    if (isSpeakingRef.current || avatarIsSpeakingRef.current) {
      return false;
    }

    const started = await startListening(
      () => {},
      '',
      (text) => handleSendRef.current?.(text),
    );

    if (started) {
      setMicReady(true);
    } else if (conversationModeRef.current) {
      setMicReady(false);
    }
    return started;
  }, [speechSupported, feedback, startListening]);

  startUserTurnRef.current = beginUserTurn;

  // Reopen mic after the character finishes responding
  useEffect(() => {
    if (!showLiveChat || !greetingDone || !micReady) return;
    if (loading || isCapturing || isSpeaking || avatarIsSpeaking || feedback) return;

    const timer = setTimeout(resumeListening, 600);
    return () => clearTimeout(timer);
  }, [
    showLiveChat,
    greetingDone,
    micReady,
    loading,
    isCapturing,
    isSpeaking,
    avatarIsSpeaking,
    feedback,
    resumeListening,
  ]);

  const handleSend = useCallback(
    async (textOverride) => {
      const text = (textOverride ?? input).trim();
      if (!text || loadingRef.current || sendingRef.current) return;

      sendingRef.current = true;
      setMessages((prev) => [...prev, { role: 'user', content: text }]);
      stopSpeaking();
      avatarRef.current?.stopSpeaking();
      stopListening();
      clearLiveTranscript();
      setInput('');
      setLoading(true);

      try {
        const response = await sendInteractionMessage(sessionId, text);
        setMessages((prev) => [...prev, { role: 'assistant', content: response }]);
        speakCharacter(response, () => {
          setTimeout(resumeListening, 400);
        });
      } catch (err) {
        setMessages((prev) => {
          const withoutLastUser = err.response?.status === 404
            ? prev.slice(0, -1)
            : prev;
          return [
            ...withoutLastUser,
            {
              role: 'assistant',
              content: `Error: ${err.userMessage || err.response?.data?.error || err.message}`,
            },
          ];
        });
        setTimeout(resumeListening, 400);
      } finally {
        setLoading(false);
        sendingRef.current = false;
      }
    },
    [
      input,
      sessionId,
      speakCharacter,
      stopListening,
      stopSpeaking,
      clearLiveTranscript,
      resumeListening,
    ],
  );

  handleSendRef.current = handleSend;

  const handleStartTalking = async () => {
    conversationModeRef.current = true;
    setConversationMode(true);
    const permitted = await ensureMicPermission();
    if (!permitted) return;
    setMicReady(true);
    await beginUserTurn();
  };

  const afterGreeting = useCallback(() => {
    if (greetingDoneRef.current) return;
    greetingDoneRef.current = true;
    setGreetingDone(true);
    if (conversationModeRef.current) {
      startUserTurnRef.current?.();
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveTranscript, isCapturing, loading]);

  useEffect(() => {
    if (!showLiveChat && !isListening) inputRef.current?.focus();
  }, [showLiveChat, isListening]);

  useEffect(() => {
    if (avatarStatus === 'ready') setAvatarError(null);
  }, [avatarStatus]);

  useEffect(() => {
    if (avatarEnabled) return;
    if (!initialSpokenRef.current && ttsEnabled) {
      initialSpokenRef.current = true;
      speak(initialGreeting, afterGreeting);
    }
  }, [initialGreeting, speak, ttsEnabled, avatarEnabled, afterGreeting]);

  useEffect(() => {
    if (!avatarEnabled || avatarStatus !== 'ready') return;
    if (initialSpokenRef.current) return;
    initialSpokenRef.current = true;
    speakCharacter(initialGreeting, afterGreeting);
  }, [avatarEnabled, avatarStatus, initialGreeting, speakCharacter, afterGreeting]);

  useEffect(() => {
    if (avatarEnabled && avatarStatus === 'error' && ttsEnabled && !initialSpokenRef.current) {
      initialSpokenRef.current = true;
      speak(initialGreeting, afterGreeting);
    }
  }, [avatarEnabled, avatarStatus, ttsEnabled, initialGreeting, speak, afterGreeting]);

  useEffect(() => {
    if (!speechSupported || avatarEnabled || ttsEnabled) return;
    if (!initialSpokenRef.current) {
      initialSpokenRef.current = true;
      afterGreeting();
    }
  }, [speechSupported, avatarEnabled, ttsEnabled, afterGreeting]);

  useEffect(() => {
    if (!speechSupported || greetingDone) return;
    const timer = setTimeout(() => {
      if (!greetingDoneRef.current) afterGreeting();
    }, 8000);
    return () => clearTimeout(timer);
  }, [speechSupported, greetingDone, afterGreeting]);

  const handleToggleConversation = async () => {
    if (conversationModeRef.current) {
      conversationModeRef.current = false;
      setConversationMode(false);
      stopListening();
      clearLiveTranscript();
    } else {
      await handleStartTalking();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleEndAndFeedback = async () => {
    conversationModeRef.current = false;
    setConversationMode(false);
    stopSpeaking();
    avatarRef.current?.stopSpeaking();
    stopListening();
    clearLiveTranscript();
    setFeedbackLoading(true);
    try {
      const report = await getInteractionFeedback(sessionId);
      setFeedback(report);
    } catch (err) {
      setFeedback({
        raw: `Failed to generate feedback: ${err.userMessage || err.response?.data?.error || err.message}`,
      });
    } finally {
      setFeedbackLoading(false);
    }
  };

  const needsMicPrompt =
    speechSupported &&
    conversationMode &&
    !micReady &&
    !isListening &&
    !loading &&
    !isSpeaking &&
    !avatarIsSpeaking &&
    greetingDone;

  const voiceStatus = (() => {
    if (!speechSupported || !conversationMode) return null;
    if (needsMicPrompt || micError) return 'prompt';
    if (loading) return 'thinking';
    if (isSpeaking || avatarIsSpeaking) return 'speaking';
    if (isListening) return 'listening';
    if (isCapturing) return 'listening';
    return 'waiting';
  })();

  if (feedback) {
    return (
      <div className="interaction-ended">
        <FeedbackReport feedback={feedback} onClose={onReset} />
        <button className="new-sim-btn" onClick={onReset}>Start New Simulation</button>
      </div>
    );
  }

  return (
    <div className="interaction-simulation">
      <HumanAvatar
        ref={avatarRef}
        enabled={avatarEnabled}
        onStatusChange={setAvatarStatus}
        onSpeakingChange={setAvatarIsSpeaking}
        onError={setAvatarError}
      />

      {avatarError && avatarEnabled && (
        <div className="avatar-error-banner">{avatarError}</div>
      )}

      {speechSupported && (
        <div className="voice-controls">
          <button
            type="button"
            className={`voice-btn mic-btn ${conversationMode && (isListening || micReady) ? 'active' : ''}`}
            onClick={handleToggleConversation}
            disabled={loading && !conversationMode}
            title={conversationMode ? 'Pause live conversation' : 'Start live conversation'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
            </svg>
            {conversationMode ? 'Live on' : 'Live off'}
          </button>

          {!useAvatarVoice && (
            <button
              type="button"
              className={`voice-btn tts-btn ${ttsEnabled ? 'active' : ''}`}
              onClick={() => {
                if (ttsEnabled) stopSpeaking();
                setTtsEnabled((v) => !v);
              }}
              title={ttsEnabled ? 'Disable voice responses' : 'Enable voice responses'}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {ttsEnabled ? (
                  <>
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </>
                ) : (
                  <>
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </>
                )}
              </svg>
              {ttsEnabled ? 'Voice on' : 'Voice off'}
            </button>
          )}

          {voiceStatus === 'speaking' && (
            <span className="voice-status speaking">Character speaking…</span>
          )}
          {voiceStatus === 'listening' && (
            <span className="voice-status listening">Listening…</span>
          )}
          {voiceStatus === 'thinking' && (
            <span className="voice-status thinking">Character is thinking…</span>
          )}
          {voiceStatus === 'waiting' && (
            <span className="voice-status waiting">Getting ready…</span>
          )}
          {micError && (
            <span className="voice-status error">{micError}</span>
          )}
        </div>
      )}

      {needsMicPrompt && (
        <button type="button" className="start-talking-btn" onClick={handleStartTalking}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
          </svg>
          Start talking
        </button>
      )}

      <div className="chat-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`chat-bubble ${msg.role}`}>
            <div className="bubble-header">
              <div className="bubble-label">
                {msg.role === 'user' ? 'You' : 'Character'}
              </div>
              {msg.role === 'assistant' && !useAvatarVoice && speechSupported && ttsEnabled && (
                <button
                  type="button"
                  className="replay-speech-btn"
                  onClick={() => speak(msg.content)}
                  title="Replay voice"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  </svg>
                </button>
              )}
              {msg.role === 'assistant' && useAvatarVoice && (
                <button
                  type="button"
                  className="replay-speech-btn"
                  onClick={() => avatarRef.current?.speak(msg.content)}
                  title="Replay avatar"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  </svg>
                </button>
              )}
            </div>
            <div className="bubble-content">{msg.content}</div>
          </div>
        ))}

        {showLiveChat && isCapturing && (
          <div className="chat-bubble user live">
            <div className="bubble-label">You</div>
            <div className={`bubble-content ${liveTranscript.trim() ? 'has-text' : ''}`}>
              {liveTranscript.trim() ? (
                <span className="live-transcript-stream">
                  {liveTranscript}
                  <span className="live-cursor" aria-hidden="true" />
                </span>
              ) : (
                <span className="live-listening-dots">
                  <span /><span /><span />
                </span>
              )}
            </div>
          </div>
        )}

        {loading && (
          <div className="chat-bubble assistant">
            <div className="bubble-label">Character</div>
            <div className="bubble-content typing">
              <span /><span /><span />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {showLiveChat ? (
        <div className="live-footer">
          <button
            className="end-feedback-btn"
            onClick={handleEndAndFeedback}
            disabled={feedbackLoading || messages.length < 2}
          >
            {feedbackLoading ? 'Generating Report…' : 'End & Get Feedback'}
          </button>
        </div>
      ) : (
        <div className="chat-input-area">
          <div className="chat-input-bar">
            <textarea
              ref={inputRef}
              className="chat-input"
              placeholder="Type your response…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              rows={2}
            />
            <button
              className="chat-send"
              onClick={() => handleSend()}
              disabled={loading || !input.trim()}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </div>
          <button
            className="end-feedback-btn"
            onClick={handleEndAndFeedback}
            disabled={feedbackLoading || messages.length < 2}
          >
            {feedbackLoading ? 'Generating Report…' : 'End & Get Feedback'}
          </button>
        </div>
      )}
    </div>
  );
}
