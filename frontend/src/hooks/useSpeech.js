import { useState, useRef, useCallback, useEffect } from 'react';

const SpeechRecognition =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

const FATAL_ERRORS = new Set(['not-allowed', 'service-not-allowed', 'audio-capture']);
const PAUSE_MS = 1500;

export function useSpeech() {
  const [isListening, setIsListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const [micError, setMicError] = useState(null);
  const [speechSupported] = useState(() => !!(SpeechRecognition && window.speechSynthesis));

  const recognitionRef = useRef(null);
  const onResultRef = useRef(null);
  const onUtteranceCompleteRef = useRef(null);
  const listeningIntentRef = useRef(false);
  const pauseTimerRef = useRef(null);
  const isListeningRef = useRef(false);
  const submittingRef = useRef(false);
  const micPermissionGrantedRef = useRef(false);
  const pendingTextRef = useRef('');

  const clearPauseTimer = () => {
    if (pauseTimerRef.current) {
      clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  };

  const readEventText = (event) => {
    if (!event?.results?.length) return '';
    let text = '';
    for (let i = 0; i < event.results.length; i++) {
      text += event.results[i][0].transcript;
    }
    return text.trim();
  };

  const updateTranscript = useCallback((text) => {
    pendingTextRef.current = text;
    setLiveTranscript(text);
    onResultRef.current?.(text);
  }, []);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text, onEnd) => {
      if (!ttsEnabled || !text || !window.speechSynthesis) {
        onEnd?.();
        return;
      }

      stopSpeaking();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1;
      utterance.pitch = 1;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.startsWith('en') && !v.name.toLowerCase().includes('google')) ||
        voices.find((v) => v.lang.startsWith('en')) ||
        voices[0];
      if (preferred) utterance.voice = preferred;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        onEnd?.();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        onEnd?.();
      };

      window.speechSynthesis.speak(utterance);
    },
    [ttsEnabled, stopSpeaking],
  );

  const ensureMicPermission = useCallback(async () => {
    if (micPermissionGrantedRef.current) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      micPermissionGrantedRef.current = true;
      return true;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      micPermissionGrantedRef.current = true;
      setMicError(null);
      return true;
    } catch {
      setMicError('Microphone access denied. Click "Start talking" and allow mic access.');
      return false;
    }
  }, []);

  const haltRecognition = useCallback(() => {
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onend = null;
      recognition.onresult = null;
      recognition.onerror = null;
      try {
        recognition.stop();
      } catch {
        try {
          recognition.abort();
        } catch {
          // already stopped
        }
      }
    }
    recognitionRef.current = null;
    isListeningRef.current = false;
    setIsListening(false);
  }, []);

  const endCapture = useCallback(() => {
    listeningIntentRef.current = false;
    clearPauseTimer();
    haltRecognition();
    setIsCapturing(false);
  }, [haltRecognition]);

  const submitUtterance = useCallback(() => {
    if (submittingRef.current) return false;

    const callback = onUtteranceCompleteRef.current;
    const finalText = pendingTextRef.current.trim();
    if (!callback || !finalText || !listeningIntentRef.current) return false;

    submittingRef.current = true;
    clearPauseTimer();
    onUtteranceCompleteRef.current = null;
    listeningIntentRef.current = false;

    pendingTextRef.current = '';
    setLiveTranscript('');
    endCapture();

    submittingRef.current = false;
    callback(finalText);
    return true;
  }, [endCapture]);

  const schedulePauseSubmit = useCallback(() => {
    clearPauseTimer();
    if (!listeningIntentRef.current || !onUtteranceCompleteRef.current) return;
    if (!pendingTextRef.current.trim()) return;

    pauseTimerRef.current = setTimeout(() => {
      pauseTimerRef.current = null;
      submitUtterance();
    }, PAUSE_MS);
  }, [submitUtterance]);

  const stopListening = useCallback(() => {
    clearPauseTimer();
    onUtteranceCompleteRef.current = null;
    listeningIntentRef.current = false;
    const finalText = pendingTextRef.current.trim();
    pendingTextRef.current = '';
    endCapture();
    return finalText;
  }, [endCapture]);

  const attachRecognitionHandlers = useCallback(
    (recognition) => {
      recognition.onresult = (event) => {
        setMicError(null);
        const text = readEventText(event);
        if (!text) return;

        updateTranscript(text);
        schedulePauseSubmit();
      };

      recognition.onerror = (event) => {
        if (event.error === 'aborted' || event.error === 'no-speech') return;

        if (event.error === 'not-allowed' || FATAL_ERRORS.has(event.error)) {
          micPermissionGrantedRef.current = false;
          onUtteranceCompleteRef.current = null;
          listeningIntentRef.current = false;
          clearPauseTimer();
          endCapture();
          setMicError(
            event.error === 'not-allowed'
              ? 'Microphone blocked. Click "Start talking" and allow mic access.'
              : 'Could not access microphone. Check your device and browser settings.',
          );
        }
      };

      recognition.onend = () => {
        if (!listeningIntentRef.current) return;

        // Browser detected end of speech — submit soon if we have words
        if (pendingTextRef.current.trim() && onUtteranceCompleteRef.current) {
          clearPauseTimer();
          pauseTimerRef.current = setTimeout(() => {
            pauseTimerRef.current = null;
            submitUtterance();
          }, 400);
          return;
        }

        // Still listening but no words yet — start a fresh recognition pass
        if (!listeningIntentRef.current) return;
        try {
          recognition.start();
        } catch {
          // startListening will be called again from the app
        }
      };
    },
    [endCapture, schedulePauseSubmit, submitUtterance, updateTranscript],
  );

  const startListening = useCallback(
    async (onResult, initialText = '', onUtteranceComplete = null) => {
      if (!SpeechRecognition) return false;

      if (listeningIntentRef.current) {
        if (recognitionRef.current) return false;
        listeningIntentRef.current = false;
      }

      const permitted = await ensureMicPermission();
      if (!permitted) return false;

      stopSpeaking();
      clearPauseTimer();
      submittingRef.current = false;
      pendingTextRef.current = initialText.trim();

      onResultRef.current = onResult;
      onUtteranceCompleteRef.current = onUtteranceComplete;
      listeningIntentRef.current = true;
      setIsCapturing(true);

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        isListeningRef.current = true;
        setIsListening(true);
        setMicError(null);
      };

      attachRecognitionHandlers(recognition);
      recognitionRef.current = recognition;

      try {
        recognition.start();
        return true;
      } catch {
        onUtteranceCompleteRef.current = null;
        listeningIntentRef.current = false;
        pendingTextRef.current = '';
        endCapture();
        setMicError('Could not start microphone. Click "Start talking" to try again.');
        return false;
      }
    },
    [attachRecognitionHandlers, endCapture, ensureMicPermission, stopSpeaking],
  );

  const clearLiveTranscript = useCallback(() => {
    pendingTextRef.current = '';
    setLiveTranscript('');
  }, []);

  useEffect(() => {
    const loadVoices = () => window.speechSynthesis?.getVoices();
    loadVoices();
    window.speechSynthesis?.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis?.removeEventListener('voiceschanged', loadVoices);
      stopSpeaking();
      stopListening();
    };
  }, [stopSpeaking, stopListening]);

  return {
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
    isListeningRef,
  };
}
