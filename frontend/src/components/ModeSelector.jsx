const MODES = [
  {
    id: 'physics',
    label: 'Physics',
    description: 'Forces, motion, collisions',
    icon: '◎',
  },
  {
    id: 'visual',
    label: 'Visuals',
    description: 'Graphics, art, animations',
    icon: '◈',
  },
  {
    id: 'human',
    label: 'Human',
    description: 'Roleplay & conversation',
    icon: '◉',
  },
];

export default function ModeSelector({ value, onChange, disabled }) {
  return (
    <div className="mode-selector" role="radiogroup" aria-label="Simulation type">
      {MODES.map((mode) => (
        <button
          key={mode.id}
          type="button"
          role="radio"
          aria-checked={value === mode.id}
          className={`mode-option ${mode.id} ${value === mode.id ? 'selected' : ''}`}
          onClick={() => onChange(mode.id)}
          disabled={disabled}
        >
          <span className="mode-option-icon">{mode.icon}</span>
          <span className="mode-option-text">
            <span className="mode-option-label">{mode.label}</span>
            <span className="mode-option-desc">{mode.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
