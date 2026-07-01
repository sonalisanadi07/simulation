import { useEffect, useRef, useState, useImperativeHandle, forwardRef, useCallback } from 'react';
import {
  LiveAvatarSession,
  SessionEvent,
  SessionState,
  AgentEventsEnum,
  CommandEventsEnum,
} from '@heygen/liveavatar-web-sdk';
import { getHeyGenToken } from '../api';

const LIVEKIT_COMMAND_CHANNEL_TOPIC = 'agent-control';

function publishSpeakText(session, text) {
  const room = session.room;
  if (!room || room.state !== 'connected') {
    throw new Error('Avatar session is not connected yet');
  }

  const commandEvent = {
    event_id: crypto.randomUUID(),
    event_type: CommandEventsEnum.AVATAR_SPEAK_TEXT,
    text,
  };

  const data = new TextEncoder().encode(JSON.stringify(commandEvent));
  room.localParticipant.publishData(data, {
    reliable: true,
    topic: LIVEKIT_COMMAND_CHANNEL_TOPIC,
  });
}

function speakWhenReady(session, text) {
  if (session.state !== SessionState.CONNECTED) {
    throw new Error('Avatar session is not connected yet');
  }

  try {
    // repeat() = speak exact text (we already generate dialogue with Claude)
    session.repeat(text);
  } catch (err) {
    if (err.message?.includes('Not permitted in LITE mode')) {
      publishSpeakText(session, text);
      return;
    }
    throw err;
  }
}

const HumanAvatar = forwardRef(function HumanAvatar(
  { enabled, onStatusChange, onSpeakingChange, onError },
  ref,
) {
  const videoRef = useRef(null);
  const sessionRef = useRef(null);
  const pendingSpeechRef = useRef([]);
  const speakCompleteRef = useRef(null);
  const connectedRef = useRef(false);
  const streamReadyRef = useRef(false);
  const [status, setStatus] = useState('idle');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const setAvatarStatus = useCallback(
    (next) => {
      setStatus(next);
      onStatusChange?.(next);
    },
    [onStatusChange],
  );

  const setAvatarSpeaking = useCallback(
    (speaking) => {
      setIsSpeaking(speaking);
      onSpeakingChange?.(speaking);
    },
    [onSpeakingChange],
  );

  const markReadyIfPossible = useCallback(() => {
    if (connectedRef.current && streamReadyRef.current) {
      setAvatarStatus('ready');
    }
  }, [setAvatarStatus]);

  const flushPendingSpeech = useCallback(() => {
    const session = sessionRef.current;
    if (!session || !connectedRef.current || !streamReadyRef.current) return;

    while (pendingSpeechRef.current.length > 0) {
      const item = pendingSpeechRef.current.shift();
      try {
        speakWhenReady(session, item.text);
        speakCompleteRef.current = item.onComplete ?? null;
      } catch {
        pendingSpeechRef.current.unshift(item);
        break;
      }
    }
  }, []);

  const speak = useCallback(
    (text, onComplete) => {
      if (!text?.trim()) {
        onComplete?.();
        return;
      }

      const item = { text, onComplete };
      const session = sessionRef.current;
      if (connectedRef.current && streamReadyRef.current && session) {
        try {
          speakWhenReady(session, text);
          speakCompleteRef.current = onComplete ?? null;
        } catch (err) {
          onError?.(err.message || 'Avatar failed to speak');
          onComplete?.();
        }
      } else {
        pendingSpeechRef.current.push(item);
      }
    },
    [onError],
  );

  const stopSpeaking = useCallback(() => {
    pendingSpeechRef.current = [];
    speakCompleteRef.current = null;
    const session = sessionRef.current;
    if (session?.state === SessionState.CONNECTED) {
      try {
        session.interrupt();
      } catch {
        // ignore
      }
    }
    setAvatarSpeaking(false);
  }, [setAvatarSpeaking]);

  useImperativeHandle(
    ref,
    () => ({ speak, stopSpeaking, status, isSpeaking }),
    [speak, stopSpeaking, status, isSpeaking],
  );

  useEffect(() => {
    if (status === 'ready') flushPendingSpeech();
  }, [status, flushPendingSpeech]);

  useEffect(() => {
    if (!enabled) {
      connectedRef.current = false;
      streamReadyRef.current = false;
      pendingSpeechRef.current = [];
      setAvatarSpeaking(false);

      if (sessionRef.current) {
        sessionRef.current.stop().catch(() => {});
        sessionRef.current = null;
      }

      setAvatarStatus('idle');
      return undefined;
    }

    let cancelled = false;

    async function startAvatar() {
      connectedRef.current = false;
      streamReadyRef.current = false;
      setAvatarStatus('loading');

      try {
        const token = await getHeyGenToken();
        if (cancelled) return;

        const session = new LiveAvatarSession(token);
        sessionRef.current = session;

        session.on(AgentEventsEnum.AVATAR_SPEAK_STARTED, () => {
          if (!cancelled) setAvatarSpeaking(true);
        });
        session.on(AgentEventsEnum.AVATAR_SPEAK_ENDED, () => {
          if (!cancelled) {
            setAvatarSpeaking(false);
            const onComplete = speakCompleteRef.current;
            speakCompleteRef.current = null;
            onComplete?.();
          }
        });

        session.on(SessionEvent.SESSION_STREAM_READY, () => {
          if (videoRef.current) {
            session.attach(videoRef.current);
          }
          streamReadyRef.current = true;
          markReadyIfPossible();
          flushPendingSpeech();
        });

        session.on(SessionEvent.SESSION_STATE_CHANGED, (state) => {
          if (state === SessionState.CONNECTED) {
            connectedRef.current = true;
            markReadyIfPossible();
            flushPendingSpeech();
          }
          if (state === SessionState.DISCONNECTED && !cancelled) {
            connectedRef.current = false;
            streamReadyRef.current = false;
            setAvatarSpeaking(false);
            setAvatarStatus('idle');
          }
        });

        session.on(SessionEvent.SESSION_DISCONNECTED, () => {
          if (!cancelled) {
            connectedRef.current = false;
            streamReadyRef.current = false;
            setAvatarSpeaking(false);
            setAvatarStatus('idle');
          }
        });

        await session.start();

        if (!cancelled && session.state === SessionState.CONNECTED) {
          connectedRef.current = true;
          markReadyIfPossible();
          flushPendingSpeech();
        }
      } catch (err) {
        if (!cancelled) {
          connectedRef.current = false;
          streamReadyRef.current = false;
          setAvatarSpeaking(false);
          setAvatarStatus('error');
          onError?.(err.userMessage || err.message || 'Failed to start avatar');
        }
      }
    }

    startAvatar();

    return () => {
      cancelled = true;
      connectedRef.current = false;
      streamReadyRef.current = false;
      pendingSpeechRef.current = [];

      if (sessionRef.current) {
        sessionRef.current.stop().catch(() => {});
        sessionRef.current = null;
      }
    };
  }, [enabled, flushPendingSpeech, markReadyIfPossible, onError, setAvatarSpeaking, setAvatarStatus]);

  if (!enabled) return null;

  return (
    <div className="human-avatar-panel">
      <div className="human-avatar-video-wrap">
        <video
          ref={videoRef}
          className="human-avatar-video"
          autoPlay
          playsInline
        />
        {status === 'loading' && (
          <div className="human-avatar-overlay">
            <div className="loading-spinner" />
            <span>Starting avatar…</span>
          </div>
        )}
        {status === 'error' && (
          <div className="human-avatar-overlay error">
            <span>Avatar unavailable — using voice instead</span>
          </div>
        )}
      </div>
    </div>
  );
});

export default HumanAvatar;
