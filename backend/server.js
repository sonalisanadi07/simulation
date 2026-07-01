import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { detectMode } from './utils/modeDetector.js';
import { generateVisualSimulation } from './services/visual.js';
import {
  startSession,
  sendMessage,
  generateFeedback,
} from './services/interaction.js';
import { createSessionToken, getHeyGenConfig } from './services/heygen.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/detect-mode', (req, res) => {
  const { prompt } = req.body;
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Prompt is required' });
  }
  const mode = detectMode(prompt);
  const heygen = getHeyGenConfig();
  res.json({
    mode,
    avatarSuggested: mode === 'interaction' && heygen.enabled,
  });
});

app.post('/api/visual', async (req, res) => {
  try {
    const { prompt, variant } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }
    const safeVariant = variant === 'physics' ? 'physics' : 'visual';
    const html = await generateVisualSimulation(prompt, safeVariant);
    res.json({ html });
  } catch (err) {
    console.error('Visual simulation error:', err.message);
    res.status(500).json({ error: err.message || 'Failed to generate simulation' });
  }
});

app.post('/api/interaction/start', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }
    const { sessionId, greeting } = await startSession(prompt);
    res.json({ sessionId, greeting });
  } catch (err) {
    console.error('Interaction start error:', err.message);
    res.status(500).json({ error: err.message || 'Failed to start interaction' });
  }
});

app.post('/api/interaction/message', async (req, res) => {
  try {
    const { sessionId, message } = req.body;
    if (!sessionId || !message) {
      return res.status(400).json({ error: 'sessionId and message are required' });
    }
    const response = await sendMessage(sessionId, message);
    res.json({ response });
  } catch (err) {
    console.error('Interaction message error:', err.message);
    if (err.message === 'Session not found') {
      return res.status(404).json({
        error: 'Session expired — the server restarted. Please start a new simulation.',
      });
    }
    res.status(500).json({ error: err.message || 'Failed to send message' });
  }
});

app.post('/api/interaction/feedback', async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId is required' });
    }
    const feedback = await generateFeedback(sessionId);
    res.json({ feedback });
  } catch (err) {
    console.error('Feedback error:', err.message);
    res.status(500).json({ error: err.message || 'Failed to generate feedback' });
  }
});

app.get('/api/heygen/config', (_req, res) => {
  res.json(getHeyGenConfig());
});

app.post('/api/heygen/token', async (_req, res) => {
  try {
    const token = await createSessionToken();
    res.json({ token });
  } catch (err) {
    console.error('HeyGen token error:', err.message);
    res.status(500).json({ error: err.message || 'Failed to create avatar session' });
  }
});

app.listen(PORT, () => {
  console.log(`Simulator backend running on http://localhost:${PORT}`);
});
