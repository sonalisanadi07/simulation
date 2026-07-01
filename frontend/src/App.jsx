import { useState, useEffect } from 'react';
import PromptInput from './components/PromptInput';
import ModeSelector from './components/ModeSelector';
import ModeIndicator from './components/ModeIndicator';
import AvatarToggle from './components/AvatarToggle';
import VisualSimulation from './components/VisualSimulation';
import InteractionSimulation from './components/InteractionSimulation';
import { generateVisual, startInteraction, getHeyGenConfig } from './api';
import './App.css';

const EMPTY_EXAMPLES = {
  physics: 'Try a physics sim like "gravity simulation with bouncing balls"',
  visual: 'Try a visual like "generative particle galaxy that follows the mouse"',
  human: 'Try a roleplay like "negotiate a contract with a difficult client"',
};

const LOADING_MESSAGES = {
  physics: 'Building your physics simulation…',
  visual: 'Building your visual simulation…',
  interaction: 'Setting up your character…',
  interactionAvatar: 'Setting up your character and avatar…',
};

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [selectedMode, setSelectedMode] = useState('physics');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState(null);
  const [visualHtml, setVisualHtml] = useState(null);
  const [interaction, setInteraction] = useState(null);
  const [activePrompt, setActivePrompt] = useState('');
  const [avatarAvailable, setAvatarAvailable] = useState(false);
  const [avatarEnabled, setAvatarEnabled] = useState(false);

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
  };

  const handleSubmit = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);
    setVisualHtml(null);
    setInteraction(null);

    try {
      setActivePrompt(trimmed);

      if (selectedMode === 'human') {
        setMode('interaction');
        if (avatarAvailable) {
          setAvatarEnabled(true);
        }

        const { sessionId, greeting } = await startInteraction(trimmed);
        setInteraction({ sessionId, greeting });
      } else {
        setMode(selectedMode);
        setAvatarEnabled(false);
        const html = await generateVisual(trimmed, selectedMode);
        setVisualHtml(html);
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
  const isVisualMode = mode === 'physics' || mode === 'visual';

  const loadingMessage = (() => {
    if (mode === 'interaction') {
      return avatarEnabled ? LOADING_MESSAGES.interactionAvatar : LOADING_MESSAGES.interaction;
    }
    if (mode === 'physics' || mode === 'visual') {
      return LOADING_MESSAGES[mode];
    }
    return LOADING_MESSAGES[selectedMode === 'human' ? 'interaction' : selectedMode];
  })();

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">
          <span className="title-icon">◈</span> Simulator
        </h1>
        <p className="app-subtitle">Choose a mode, then describe your scenario</p>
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
            suggested={avatarAvailable}
            disabled={loading}
          />
        )}

        {isVisualMode && visualHtml && (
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
            <p>{EMPTY_EXAMPLES[selectedMode]}</p>
          </div>
        )}

        {loading && (
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>{loadingMessage}</p>
          </div>
        )}
      </main>

      <footer className="app-footer">
        {isActive && (
          <button className="reset-btn" onClick={reset}>
            ← New Simulation
          </button>
        )}
        {!isActive && (
          <ModeSelector
            value={selectedMode}
            onChange={setSelectedMode}
            disabled={loading}
          />
        )}
        <PromptInput
          value={isActive ? activePrompt : prompt}
          onChange={setPrompt}
          onSubmit={handleSubmit}
          loading={loading}
          disabled={isActive}
          mode={selectedMode}
        />
      </footer>
    </div>
  );
}
