import { v4 as uuidv4 } from 'uuid';
import { callClaude } from '../services/anthropic.js';

const sessions = new Map();

export function getSession(sessionId) {
  return sessions.get(sessionId);
}

export async function startSession(prompt) {
  const systemPromptText = await callClaude({
    system: `You are a simulation designer. Given a user's scenario description, create a detailed system prompt for an AI character that will roleplay in that scenario. The character should be realistic, challenging, and stay in role. Include:
- Character name and role
- Personality traits and communication style
- Goals and constraints
- How they should respond to the user
- Scenario context

Return ONLY the system prompt text, no preamble or explanation.`,
    messages: [
      {
        role: 'user',
        content: `Create a character system prompt for this simulation scenario:\n\n${prompt}`,
      },
    ],
    maxTokens: 2048,
  });

  const greeting = await callClaude({
    system: systemPromptText,
    messages: [
      {
        role: 'user',
        content:
          'The user has just entered the simulation. Greet them briefly and set the scene. Stay in character. Keep it to 2-4 sentences.',
      },
    ],
    maxTokens: 512,
  });

  const sessionId = uuidv4();
  sessions.set(sessionId, {
    prompt,
    systemPrompt: systemPromptText,
    messages: [{ role: 'assistant', content: greeting }],
    createdAt: Date.now(),
  });

  return { sessionId, greeting };
}

export async function sendMessage(sessionId, userMessage) {
  const session = sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found');
  }

  session.messages.push({ role: 'user', content: userMessage });

  const response = await callClaude({
    system: session.systemPrompt,
    messages: session.messages,
    maxTokens: 1024,
  });

  session.messages.push({ role: 'assistant', content: response });
  return response;
}

export async function generateFeedback(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) {
    throw new Error('Session not found');
  }

  const transcript = session.messages
    .map((m) => `${m.role === 'user' ? 'User' : 'Character'}: ${m.content}`)
    .join('\n\n');

  const feedback = await callClaude({
    system: `You are an expert coach evaluating a human interaction simulation. Analyze the conversation transcript and provide structured feedback. Return your response as valid JSON with this exact structure:
{
  "overallGrade": "A|B|C|D|F",
  "summary": "2-3 sentence overall assessment",
  "communication": {
    "grade": "A|B|C|D|F",
    "score": 0-100,
    "strengths": ["..."],
    "improvements": ["..."]
  },
  "strategy": {
    "grade": "A|B|C|D|F",
    "score": 0-100,
    "strengths": ["..."],
    "improvements": ["..."]
  },
  "outcome": {
    "grade": "A|B|C|D|F",
    "score": 0-100,
    "assessment": "How well did they achieve their likely goals?",
    "suggestions": ["..."]
  },
  "keyMoments": [
    { "quote": "...", "analysis": "..." }
  ]
}
Return ONLY valid JSON, no markdown fences.`,
    messages: [
      {
        role: 'user',
        content: `Original scenario: ${session.prompt}\n\nTranscript:\n${transcript}\n\nProvide a detailed coaching report.`,
      },
    ],
    maxTokens: 4096,
  });

  let parsed;
  try {
    const cleaned = feedback.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
    parsed = JSON.parse(cleaned);
  } catch {
    parsed = { raw: feedback };
  }

  sessions.delete(sessionId);
  return parsed;
}
