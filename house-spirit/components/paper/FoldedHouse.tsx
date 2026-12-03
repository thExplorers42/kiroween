/**
 * A folded paper house, drawn in code. The lantern sits in the window.
 * A trickster can stand at the door for one beat. No photograph, so a tablet never covers the page with one.
 */
export function FoldedHouse({ trickster = false, className = "" }: { trickster?: boolean; className?: string }) {
  return (
    <svg className={`folded-house${trickster ? " is-trick" : ""} ${className}`} viewBox="0 0 280 200" role="img" aria-hidden="true">
      <path className="fh-shadow" d="M36 176 L244 176 L250 186 L30 186 Z" />
      <path className="fh-wall" d="M48 92 L140 48 L232 92 L232 168 L48 168 Z" />
      <path className="fh-fold" d="M140 48 L140 168" />
      <path className="fh-roof" d="M36 96 L140 36 L244 96 L228 96 L140 52 L52 96 Z" />
      <path className="fh-crease" d="M140 36 L140 52" />
      <rect className="fh-door" x="118" y="118" width="28" height="50" rx="2" />
      <circle className="fh-knob" cx="140" cy="146" r="2.2" />
      <g className="fh-window">
        <rect x="64" y="108" width="36" height="32" rx="2" />
        <path d="M82 108 V140 M64 124 H100" />
        <circle className="fh-lantern" cx="82" cy="122" r="5" />
      </g>
      <g className="fh-window fh-window-r">
        <rect x="180" y="108" width="36" height="32" rx="2" />
        <path d="M198 108 V140 M180 124 H216" />
      </g>
      {trickster ? (
        <g className="fh-trickster">
          <path d="M214 168 L214 132 Q214 112 230 112 Q246 112 246 132 L246 168" />
          <circle cx="230" cy="108" r="10" />
          <path d="M220 104 Q230 96 240 104" />
        </g>
      ) : null}
    </svg>
  );
}
