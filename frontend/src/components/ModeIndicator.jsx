export default function ModeIndicator({ mode }) {
  if (!mode) return null;

  const isVisual = mode === 'visual';

  return (
    <div className={`mode-indicator ${mode}`}>
      <span className="mode-dot" />
      <span className="mode-label">
        {isVisual ? 'Visual / Physics Simulation' : 'Human Interaction Simulation'}
      </span>
    </div>
  );
}
