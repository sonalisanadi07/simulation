import axios from 'axios';

const LIVEAVATAR_API_URL = 'https://api.liveavatar.com';

function getApiKey() {
  return process.env.LIVEAVATAR_API_KEY || process.env.HEYGEN_API_KEY;
}

function getAvatarId() {
  return process.env.HEYGEN_AVATAR_ID || '';
}

export function isHeyGenConfigured() {
  return Boolean(getApiKey() && getAvatarId());
}

export function getHeyGenConfig() {
  const hasKey = Boolean(getApiKey());
  const avatarId = getAvatarId();
  return {
    enabled: isHeyGenConfigured(),
    hasKey,
    avatarId,
  };
}

function formatLiveAvatarError(err) {
  const status = err.response?.status;
  const message = err.response?.data?.message;

  if (status === 401) {
    return (
      'Invalid LiveAvatar API key. Get a key from app.liveavatar.com/developers — ' +
      'it is separate from the HeyGen video API key at app.heygen.com/settings.'
    );
  }
  if (status === 402 || message?.toLowerCase().includes('credit')) {
    return 'LiveAvatar credits required. Add credits at app.liveavatar.com.';
  }
  return message || err.message || 'Failed to create avatar session';
}

export async function createSessionToken() {
  const apiKey = getApiKey();
  const avatarId = getAvatarId();

  if (!apiKey) {
    throw new Error(
      'LIVEAVATAR_API_KEY is not configured. Add it to backend/.env (get it from app.liveavatar.com/developers).',
    );
  }
  if (!avatarId) {
    throw new Error('HEYGEN_AVATAR_ID is not configured in backend/.env');
  }

  try {
    const response = await axios.post(
      `${LIVEAVATAR_API_URL}/v1/sessions/token`,
      {
        mode: 'FULL',
        avatar_id: avatarId,
        avatar_persona: {
          language: 'en',
          ...(process.env.HEYGEN_VOICE_ID && { voice_id: process.env.HEYGEN_VOICE_ID }),
        },
      },
      {
        headers: {
          'X-API-KEY': apiKey,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      },
    );

    const sessionToken = response.data?.data?.session_token;
    if (!sessionToken) {
      throw new Error(response.data?.message || 'Failed to create LiveAvatar session token');
    }

    return sessionToken;
  } catch (err) {
    throw new Error(formatLiveAvatarError(err));
  }
}
