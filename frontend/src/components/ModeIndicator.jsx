const MODE_LABELS = {
  physics: 'Physics Simulation',
  visual: 'Visual Simulation',
  interaction: 'Human Interaction',
};

export default function ModeIndicator({ mode }) {
  if (!mode) return null;

  return (
    <div className={`mode-indicator ${mode}`}>
      <span className="mode-dot" />
      <span className="mode-label">{MODE_LABELS[mode] || mode}</span>
    </div>
  );
}
