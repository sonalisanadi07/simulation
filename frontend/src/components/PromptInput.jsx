export default function PromptInput({ value, onChange, onSubmit, loading, disabled }) {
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
          placeholder="Describe what you want to simulate… e.g. &quot;gravity simulation with bouncing balls&quot; or &quot;negotiate a salary raise with a tough manager&quot;"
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
