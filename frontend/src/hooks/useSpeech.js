import { useState, useRef, useCallback, useEffect } from 'react';

const SpeechRecognition =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

const FATAL_ERRORS = new Set(['not-allowed', 'service-not-allowed', 'audio-capture']);

export function useSpeech() {
  const [isListening, setIsListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [speechSupported] = useState(() => !!(SpeechRecognition && window.speechSynthesis));

  const recognitionRef = useRef(null);
  const onResultRef = useRef(null);
  const listeningIntentRef = useRef(false);
  const accumulatedRef = useRef('');
  const restartTimerRef = useRef(null);

  const clearRestartTimer = () => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  };

  const updateTranscript = useCallback((text) => {
    setLiveTranscript(text);
    onResultRef.current?.(text);
  }, []);

  const flushSessionToAccumulated = useCallback((recognition) => {
    if (!recognition?.results) return;
    let sessionText = '';
    for (let i = 0; i < recognition.results.length; i++) {
      sessionText += recognition.results[i][0].transcript;
    }
    if (sessionText) {
      accumulatedRef.current += sessionText;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text) => {
      if (!ttsEnabled || !text || !window.speechSynthesis) return;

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
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [ttsEnabled, stopSpeaking],
  );

  const stopListening = useCallback(() => {
    listeningIntentRef.current = false;
    clearRestartTimer();

    const recognition = recognitionRef.current;
    if (recognition) {
      flushSessionToAccumulated(recognition);
      const finalText = accumulatedRef.current.trim();
      if (finalText) updateTranscript(finalText);

      recognition.onend = null;
      recognition.onresult = null;
      recognition.onerror = null;
      try {
        recognition.abort();
      } catch {
        // already stopped
      }
    }
    recognitionRef.current = null;
    setIsListening(false);
  }, [flushSessionToAccumulated, updateTranscript]);

  const scheduleRestart = useCallback(
    (recognition) => {
      clearRestartTimer();
      restartTimerRef.current = setTimeout(() => {
        restartTimerRef.current = null;
        if (!listeningIntentRef.current) return;

        try {
          recognition.start();
        } catch {
          if (listeningIntentRef.current) {
            scheduleRestart(recognition);
          }
        }
      }, 250);
    },
    [],
  );

  const bindRecognition = useCallback(
    (recognition) => {
      recognition.onresult = (event) => {
        let sessionText = '';
        for (let i = 0; i < event.results.length; i++) {
          sessionText += event.results[i][0].transcript;
        }
        const display = accumulatedRef.current + sessionText;
        updateTranscript(display);
      };

      recognition.onerror = (event) => {
        if (event.error === 'aborted' || event.error === 'no-speech') return;
        if (FATAL_ERRORS.has(event.error)) {
          listeningIntentRef.current = false;
          clearRestartTimer();
          setIsListening(false);
        }
      };

      recognition.onend = () => {
        if (!listeningIntentRef.current) {
          setIsListening(false);
          return;
        }
        flushSessionToAccumulated(recognition);
        scheduleRestart(recognition);
      };
    },
    [flushSessionToAccumulated, scheduleRestart, updateTranscript],
  );

  const startListening = useCallback(
    (onResult, initialText = '') => {
      if (!SpeechRecognition || listeningIntentRef.current) return;

      stopSpeaking();
      clearRestartTimer();

      onResultRef.current = onResult;
      listeningIntentRef.current = true;
      accumulatedRef.current = initialText.trim() ? `${initialText.trim()} ` : '';

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        updateTranscript(accumulatedRef.current);
      };
      bindRecognition(recognition);

      recognitionRef.current = recognition;

      try {
        recognition.start();
      } catch {
        listeningIntentRef.current = false;
        setIsListening(false);
      }
    },
    [bindRecognition, stopSpeaking, updateTranscript],
  );

  const toggleListening = useCallback(
    (onResult, initialText = '') => {
      if (listeningIntentRef.current) {
        stopListening();
      } else {
        startListening(onResult, initialText);
      }
    },
    [startListening, stopListening],
  );

  const clearLiveTranscript = useCallback(() => {
    accumulatedRef.current = '';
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
    isSpeaking,
    liveTranscript,
    ttsEnabled,
    setTtsEnabled,
    speak,
    stopSpeaking,
    toggleListening,
    stopListening,
    clearLiveTranscript,
  };
}
