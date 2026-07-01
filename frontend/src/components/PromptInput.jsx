export default function PromptInput({ value, onChange, onSubmit, loading, disabled, mode = 'physics' }) {
  const placeholders = {
    physics: 'Describe a physics simulation… e.g. "pendulum with adjustable gravity"',
    visual: 'Describe a visual experience… e.g. "aurora borealis that reacts to mouse movement"',
    human: 'Describe a human scenario… e.g. "salary negotiation with a tough manager"',
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!loading && value.trim()) onSubmit();
    }
  };

  return (
    <div className="prompt-container">
      <div className="prompt-bar">
        <textarea
          className="prompt-input"
          placeholder={placeholders[mode] || placeholders.physics}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          rows={1}
        />
        <button
          className="prompt-submit"
          onClick={onSubmit}
          disabled={loading || disabled || !value.trim()}
        >
          {loading ? (
            <span className="spinner" />
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
