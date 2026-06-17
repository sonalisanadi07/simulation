import axios from 'axios';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-6';

function getHeaders() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not configured');
  }
  return {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'content-type': 'application/json',
  };
}

function formatAnthropicError(err) {
  if (err.response?.data?.error?.message) {
    return err.response.data.error.message;
  }
  if (err.code === 'ECONNABORTED') {
    return 'Anthropic API request timed out';
  }
  return err.message || 'Anthropic API request failed';
}

export async function callClaude({ system, messages, maxTokens = 4096 }) {
  const body = {
    model: MODEL,
    max_tokens: maxTokens,
    messages,
  };
  if (system) {
    body.system = system;
  }

  try {
    const response = await axios.post(ANTHROPIC_API_URL, body, {
      headers: getHeaders(),
      timeout: 300000,
    });

    const content = response.data.content;
    if (!content || content.length === 0) {
      throw new Error('Empty response from Claude');
    }

    const textBlock = content.find((block) => block.type === 'text');
    return textBlock ? textBlock.text : '';
  } catch (err) {
    throw new Error(formatAnthropicError(err));
  }
}

export function extractHtml(text) {
  const htmlMatch = text.match(/```html\s*([\s\S]*?)```/);
  if (htmlMatch) return htmlMatch[1].trim();

  const genericMatch = text.match(/```\s*([\s\S]*?)```/);
  if (genericMatch && genericMatch[1].includes('<html')) {
    return genericMatch[1].trim();
  }

  if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
    return text.trim();
  }

  return text.trim();
}
