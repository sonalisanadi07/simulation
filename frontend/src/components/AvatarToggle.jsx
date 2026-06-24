export default function AvatarToggle({ enabled, onChange, available, suggested, disabled }) {
  if (!available) return null;

  return (
    <div className="avatar-toggle-wrap">
      <button
        type="button"
        className={`avatar-toggle ${enabled ? 'active' : ''}`}
        onClick={() => onChange(!enabled)}
        disabled={disabled}
        title={enabled ? 'Hide human avatar' : 'Show human avatar'}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
        </svg>
        {enabled ? 'Avatar on' : 'Avatar off'}
      </button>
      {suggested && !enabled && (
        <span className="avatar-toggle-hint">Recommended for this simulation</span>
      )}
    </div>
  );
}
