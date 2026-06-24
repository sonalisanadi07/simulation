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
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const avatarRef = useRef(null);
  const initialSpokenRef = useRef(false);

  const useAvatarVoice = avatarEnabled && avatarStatus === 'ready';

  const {
    speechSupported,
    isListening,
    isSpeaking,
    liveTranscript,
    ttsEnabled,
    setTtsEnabled,
    speak,
    stopSpeaking,
    toggleListening,
    stopListening,
    clearLiveTranscript,
  } = useSpeech();

  const speakCharacter = useCallback(
    (text) => {
      if (!text?.trim()) return;
      if (useAvatarVoice) {
        stopSpeaking();
        avatarRef.current?.speak(text);
      } else if (ttsEnabled) {
        avatarRef.current?.stopSpeaking();
        speak(text);
      }
    },
    [useAvatarVoice, ttsEnabled, speak],
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (avatarStatus === 'ready') setAvatarError(null);
  }, [avatarStatus]);

  useEffect(() => {
    if (avatarEnabled) return;
    if (!initialSpokenRef.current && ttsEnabled) {
      initialSpokenRef.current = true;
      speak(initialGreeting);
    }
  }, [initialGreeting, speak, ttsEnabled, avatarEnabled]);

  useEffect(() => {
    if (!avatarEnabled || avatarStatus !== 'ready') return;
    if (initialSpokenRef.current) return;
    initialSpokenRef.current = true;
    speakCharacter(initialGreeting);
  }, [avatarEnabled, avatarStatus, initialGreeting, speakCharacter]);

  useEffect(() => {
    if (avatarEnabled && avatarStatus === 'error' && ttsEnabled && !initialSpokenRef.current) {
      initialSpokenRef.current = true;
      speak(initialGreeting);
    }
  }, [avatarEnabled, avatarStatus, ttsEnabled, initialGreeting, speak]);

  const handleSend = useCallback(
    async (textOverride) => {
      const text = (textOverride ?? input).trim();
      if (!text || loading) return;

      stopSpeaking();
      avatarRef.current?.stopSpeaking();
      stopListening();
      clearLiveTranscript();
      setInput('');
      setMessages((prev) => [...prev, { role: 'user', content: text }]);
      setLoading(true);

      try {
        const response = await sendInteractionMessage(sessionId, text);
        setMessages((prev) => [...prev, { role: 'assistant', content: response }]);
        speakCharacter(response);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: `Error: ${err.userMessage || err.response?.data?.error || err.message}`,
          },
        ]);
      } finally {
        setLoading(false);
        inputRef.current?.focus();
      }
    },
    [
      input,
      loading,
      sessionId,
      speakCharacter,
      stopListening,
      stopSpeaking,
      clearLiveTranscript,
    ],
  );

  const handleVoiceResult = useCallback((transcript) => {
    setInput(transcript);
  }, []);

  useEffect(() => {
    if (!isListening) return;
    const el = inputRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [isListening, liveTranscript]);

  const handleToggleMic = () => {
    toggleListening(handleVoiceResult, input);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleEndAndFeedback = async () => {
    stopSpeaking();
    avatarRef.current?.stopSpeaking();
    stopListening();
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
            className={`voice-btn mic-btn ${isListening ? 'active' : ''}`}
            onClick={handleToggleMic}
            disabled={loading}
            title={isListening ? 'Click to stop recording' : 'Click to start recording'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
            </svg>
            {isListening ? 'Stop' : 'Speak'}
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

          {useAvatarVoice && avatarIsSpeaking && (
            <span className="voice-status speaking">Avatar speaking…</span>
          )}
          {!useAvatarVoice && isSpeaking && (
            <span className="voice-status speaking">Character speaking…</span>
          )}
          {isListening && (
            <span className="voice-status listening">Recording — click Stop when done</span>
          )}
        </div>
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

      <div className="chat-input-area">
        <div className="chat-input-bar">
          {speechSupported && (
            <button
              type="button"
              className={`chat-mic ${isListening ? 'active' : ''}`}
              onClick={handleToggleMic}
              disabled={loading}
              title={isListening ? 'Click to stop recording' : 'Click to start recording'}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              </svg>
            </button>
          )}
          <textarea
            ref={inputRef}
            className={`chat-input ${isListening ? 'recording' : ''}`}
            placeholder={isListening ? 'Listening…' : 'Type or speak your response…'}
            value={isListening ? liveTranscript : input}
            onChange={(e) => {
              if (!isListening) setInput(e.target.value);
            }}
            onKeyDown={handleKeyDown}
            disabled={loading}
            readOnly={isListening}
            rows={2}
          />
          <button
            className="chat-send"
            onClick={() => handleSend(isListening ? liveTranscript : undefined)}
            disabled={loading || !(isListening ? liveTranscript : input).trim()}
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
    </div>
  );
}
