const INTERACTION_KEYWORDS = [
  'negotiat',
  'conversation',
  'interview',
  'debate',
  'sales',
  'persuad',
  'conflict',
  'roleplay',
];

export function detectMode(prompt) {
  const lower = prompt.toLowerCase();
  const isInteraction = INTERACTION_KEYWORDS.some((kw) => lower.includes(kw));
  return isInteraction ? 'interaction' : 'visual';
}
