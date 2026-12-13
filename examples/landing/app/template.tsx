// Remounts on every navigation, so the CSS entry (bar wipe + content rise) replays. Pure CSS, no JS.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="page-bar" aria-hidden="true" />
      <div className="page-in">{children}</div>
    </>
  );
}
