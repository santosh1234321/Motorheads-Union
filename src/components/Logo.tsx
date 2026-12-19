/** Motorheads Union mark: a treaded tyre with a five-spoke rim. Same artwork as app/icon.svg. */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="31" fill="#0f172a" />
      <circle cx="32" cy="32" r="27.5" fill="none" stroke="#334155" strokeWidth="5" strokeDasharray="4.3 2.9" />
      <circle cx="32" cy="32" r="19.5" fill="#cbd5e1" />
      <circle cx="32" cy="32" r="16.5" fill="#1e293b" />
      <g fill="#f97316">
        {[0, 72, 144, 216, 288].map((a) => (
          <path key={a} d="M29.6 31 L30.6 16.4 Q32 15.6 33.4 16.4 L34.4 31 Z" transform={`rotate(${a} 32 32)`} />
        ))}
      </g>
      <circle cx="32" cy="32" r="5.5" fill="#f97316" />
      <circle cx="32" cy="32" r="2.2" fill="#0f172a" />
    </svg>
  );
}
