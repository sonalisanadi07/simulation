export default function VisualSimulation({ html }) {
  if (!html) return null;

  return (
    <div className="visual-simulation">
      <iframe
        title="Simulation"
        srcDoc={html}
        sandbox="allow-scripts allow-same-origin"
        className="simulation-iframe"
      />
    </div>
  );
}
