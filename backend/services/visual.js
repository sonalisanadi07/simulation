import { callClaude, extractHtml } from '../services/anthropic.js';

const SYSTEM_PROMPTS = {
  physics: `You are an expert at creating interactive physics simulations. When given a description, you must return a SINGLE self-contained HTML file that implements the simulation using HTML5 Canvas or p5.js (loaded from CDN).

Requirements:
- Focus on realistic or educational physics: forces, gravity, friction, collisions, orbital mechanics, fluids, etc.
- Return ONLY the complete HTML file content, wrapped in \`\`\`html code fences
- The simulation must be interactive (mouse, keyboard, or touch)
- Use a dark background that fits the simulation theme
- Include clear on-screen instructions and labels for key variables where helpful
- Make motion smooth and physically plausible
- All code must be in one file — no external dependencies except p5.js or similar CDN libraries`,

  visual: `You are an expert at creating interactive visual simulations and creative graphics. When given a description, you must return a SINGLE self-contained HTML file that implements the experience using HTML5 Canvas or p5.js (loaded from CDN).

Requirements:
- Focus on visuals, aesthetics, generative art, patterns, and engaging motion graphics
- Return ONLY the complete HTML file content, wrapped in \`\`\`html code fences
- The simulation must be interactive (mouse, keyboard, or touch)
- Use a polished, visually striking dark theme
- Include clear on-screen instructions for the user
- Prioritize beauty, clarity, and delight over strict physical accuracy
- All code must be in one file — no external dependencies except p5.js or similar CDN libraries`,
};

export async function generateVisualSimulation(prompt, variant = 'visual') {
  const system = SYSTEM_PROMPTS[variant] || SYSTEM_PROMPTS.visual;

  const response = await callClaude({
    system,
    messages: [
      {
        role: 'user',
        content: `Create an interactive ${variant === 'physics' ? 'physics' : 'visual'} simulation for:\n\n${prompt}`,
      },
    ],
    maxTokens: 8192,
  });

  return extractHtml(response);
}
