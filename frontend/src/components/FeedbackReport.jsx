function GradeBadge({ grade }) {
  const colors = {
    A: '#22c55e',
    B: '#84cc16',
    C: '#eab308',
    D: '#f97316',
    F: '#ef4444',
  };
  const letter = grade?.charAt(0)?.toUpperCase() || '?';
  return (
    <span className="grade-badge" style={{ backgroundColor: colors[letter] || '#6b7280' }}>
      {letter}
    </span>
  );
}

function CategorySection({ title, data }) {
  if (!data) return null;
  return (
    <div className="feedback-category">
      <div className="category-header">
        <h3>{title}</h3>
        <GradeBadge grade={data.grade} />
        {data.score != null && <span className="score">{data.score}/100</span>}
      </div>
      {data.assessment && <p className="assessment">{data.assessment}</p>}
      {data.strengths?.length > 0 && (
        <div className="feedback-list strengths">
          <h4>Strengths</h4>
          <ul>
            {data.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {data.improvements?.length > 0 && (
        <div className="feedback-list improvements">
          <h4>Areas to Improve</h4>
          <ul>
            {data.improvements.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {data.suggestions?.length > 0 && (
        <div className="feedback-list suggestions">
          <h4>Suggestions</h4>
          <ul>
            {data.suggestions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function FeedbackReport({ feedback, onClose }) {
  if (!feedback) return null;

  if (feedback.raw) {
    return (
      <div className="feedback-report">
        <div className="feedback-header">
          <h2>Coaching Report</h2>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <pre className="raw-feedback">{feedback.raw}</pre>
      </div>
    );
  }

  return (
    <div className="feedback-report">
      <div className="feedback-header">
        <div>
          <h2>Coaching Report</h2>
          <div className="overall-grade">
            Overall: <GradeBadge grade={feedback.overallGrade} />
          </div>
        </div>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>
      {feedback.summary && <p className="feedback-summary">{feedback.summary}</p>}
      <div className="feedback-grid">
        <CategorySection title="Communication" data={feedback.communication} />
        <CategorySection title="Strategy" data={feedback.strategy} />
        <CategorySection title="Outcome" data={feedback.outcome} />
      </div>
      {feedback.keyMoments?.length > 0 && (
        <div className="key-moments">
          <h3>Key Moments</h3>
          {feedback.keyMoments.map((moment, i) => (
            <div key={i} className="key-moment">
              <blockquote>"{moment.quote}"</blockquote>
              <p>{moment.analysis}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
