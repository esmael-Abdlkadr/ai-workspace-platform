export function Film() {
  return (
    <video
      controls
      playsInline
      preload="none"
      poster="/ai-workspace.jpg"
      aria-label="AI Workspace, step by step"
      className="aspect-video w-full bg-accent"
    >
      <source src="/ai-workspace.mp4" type="video/mp4" />
    </video>
  );
}
