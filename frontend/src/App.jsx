import { useState, useEffect } from 'react';
import PromptInput from './components/PromptInput';
import ModeIndicator from './components/ModeIndicator';
import AvatarToggle from './components/AvatarToggle';
import VisualSimulation from './components/VisualSimulation';
import InteractionSimulation from './components/InteractionSimulation';
import { detectMode, generateVisual, startInteraction, getHeyGenConfig } from './api';
import './App.css';

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState(null);
  const [visualHtml, setVisualHtml] = useState(null);
  const [interaction, setInteraction] = useState(null);
  const [activePrompt, setActivePrompt] = useState('');
  const [avatarAvailable, setAvatarAvailable] = useState(false);
  const [avatarEnabled, setAvatarEnabled] = useState(false);
  const [avatarSuggested, setAvatarSuggested] = useState(false);

  useEffect(() => {
    getHeyGenConfig()
      .then((config) => setAvatarAvailable(config.enabled))
      .catch(() => setAvatarAvailable(false));
  }, []);

  const reset = () => {
    setMode(null);
    setVisualHtml(null);
    setInteraction(null);
    setActivePrompt('');
    setError(null);
    setPrompt('');
    setAvatarEnabled(false);
    setAvatarSuggested(false);
  };

  const handleSubmit = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);
    setVisualHtml(null);
    setInteraction(null);

    try {
      const { mode: detectedMode, avatarSuggested: suggested } = await detectMode(trimmed);
      setMode(detectedMode);
      setActivePrompt(trimmed);
      setAvatarSuggested(Boolean(suggested));

      if (detectedMode === 'interaction' && suggested) {
        setAvatarEnabled(true);
      } else {
        setAvatarEnabled(false);
      }

      if (detectedMode === 'visual') {
        const html = await generateVisual(trimmed);
        setVisualHtml(html);
      } else {
        const { sessionId, greeting } = await startInteraction(trimmed);
        setInteraction({ sessionId, greeting });
      }
    } catch (err) {
      setError(err.userMessage || err.response?.data?.error || err.message || 'Something went wrong');
      setMode(null);
    } finally {
      setLoading(false);
    }
  };

  const isActive = mode !== null;
  const showAvatarToggle = avatarAvailable && mode === 'interaction';

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">
          <span className="title-icon">◈</span> Simulator
        </h1>
        <p className="app-subtitle">Describe any scenario — physics, visuals, or human interaction</p>
      </header>

      <main className="app-main">
        {error && (
          <div className="error-banner">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        {isActive && <ModeIndicator mode={mode} />}

        {showAvatarToggle && (
          <AvatarToggle
            enabled={avatarEnabled}
            onChange={setAvatarEnabled}
            available={avatarAvailable}
            suggested={avatarSuggested}
            disabled={loading}
          />
        )}

        {mode === 'visual' && visualHtml && (
          <VisualSimulation html={visualHtml} />
        )}

        {mode === 'interaction' && interaction && (
          <InteractionSimulation
            sessionId={interaction.sessionId}
            initialGreeting={interaction.greeting}
            avatarEnabled={avatarEnabled && avatarAvailable}
            onReset={reset}
          />
        )}

        {!isActive && !loading && (
          <div className="empty-state">
            <div className="empty-icon">⬡</div>
            <p>Try a physics sim like <em>"solar system with orbiting planets"</em></p>
            <p>Or a roleplay like <em>"negotiate a contract with a difficult client"</em></p>
          </div>
        )}

        {loading && (
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>
              {mode === 'interaction'
                ? avatarEnabled
                  ? 'Setting up your character and avatar…'
                  : 'Setting up your character…'
                : mode === 'visual'
                  ? 'Building your simulation…'
                  : 'Analyzing your prompt…'}
            </p>
          </div>
        )}
      </main>

      <footer className="app-footer">
        {isActive && (
          <button className="reset-btn" onClick={reset}>
            ← New Simulation
          </button>
        )}
        <PromptInput
          value={isActive ? activePrompt : prompt}
          onChange={setPrompt}
          onSubmit={handleSubmit}
          loading={loading}
          disabled={isActive}
        />
      </footer>
    </div>
  );
}
