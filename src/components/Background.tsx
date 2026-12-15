/** Decorative ambient background: colour blobs + subtle grid + noise. */
export function Background() {
  return (
    <div className="bg" aria-hidden="true">
      <div className="bg-blob bg-blob-violet" />
      <div className="bg-blob bg-blob-pink" />
      <div className="bg-blob bg-blob-amber" />
      <div className="bg-blob bg-blob-cyan" />
      <div className="bg-grid" />
      <div className="bg-noise" />
    </div>
  );
}
