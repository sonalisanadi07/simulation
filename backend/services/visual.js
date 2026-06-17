import { callClaude, extractHtml } from '../services/anthropic.js';

export async function generateVisualSimulation(prompt) {
  const response = await callClaude({
    system: `You are an expert at creating interactive visual and physics simulations. When given a description, you must return a SINGLE self-contained HTML file that implements the simulation using HTML5 Canvas or p5.js (loaded from CDN).

Requirements:
- Return ONLY the complete HTML file content, wrapped in \`\`\`html code fences
- The simulation must be interactive (mouse, keyboard, or touch)
- Use a dark background that fits the simulation theme
- Include clear on-screen instructions for the user
- Make it visually polished with smooth animation
- All code must be in one file — no external dependencies except p5.js or similar CDN libraries
- The simulation should directly address what the user asked for`,
    messages: [
      {
        role: 'user',
        content: `Create an interactive visual/physics simulation for:\n\n${prompt}`,
      },
    ],
    maxTokens: 8192,
  });

  return extractHtml(response);
}
