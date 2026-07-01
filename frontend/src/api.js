import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 300000,
});

function formatApiError(err) {
  if (err.code === 'ECONNABORTED') {
    return 'Request timed out — the simulation is taking longer than expected. Please try again.';
  }
  if (err.response?.status === 404) {
    return err.response?.data?.error || 'Session expired. Please start a new simulation.';
  }
  if (err.response?.status === 502) {
    return 'Backend unavailable. Make sure the backend is running on port 3001 (cd backend && npm run dev).';
  }
  return err.response?.data?.error || err.message || 'Something went wrong';
}

api.interceptors.response.use(
  (res) => res,
  (err) => {
    err.userMessage = formatApiError(err);
    return Promise.reject(err);
  },
);

export { formatApiError };

export async function detectMode(prompt) {
  const { data } = await api.post('/detect-mode', { prompt });
  return data;
}

export async function generateVisual(prompt, variant = 'visual') {
  const { data } = await api.post('/visual', { prompt, variant });
  return data.html;
}

export async function startInteraction(prompt) {
  const { data } = await api.post('/interaction/start', { prompt });
  return data;
}

export async function sendInteractionMessage(sessionId, message) {
  const { data } = await api.post('/interaction/message', { sessionId, message });
  return data.response;
}

export async function getInteractionFeedback(sessionId) {
  const { data } = await api.post('/interaction/feedback', { sessionId });
  return data.feedback;
}

export async function getHeyGenConfig() {
  const { data } = await api.get('/heygen/config');
  return data;
}

export async function getHeyGenToken() {
  const { data } = await api.post('/heygen/token');
  return data.token;
}
