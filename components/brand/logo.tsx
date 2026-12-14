// Keepla mark: a bold "K" holding an amber dot (the memory you keep).
// Same drawing as public/icon.svg, inline so it inherits sizing classes.
export function KeeplaMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden="true">
      <rect width="512" height="512" rx="112" fill="#4f46e5" />
      <g transform="translate(-24 0)">
        <g fill="none" stroke="#ffffff" strokeWidth="60" strokeLinecap="round" strokeLinejoin="round">
          <path d="M176 128v256" />
          <path d="M352 128L196 268" />
          <path d="M254 222l116 162" />
        </g>
        <circle cx="382" cy="252" r="34" fill="#fbbf24" />
      </g>
    </svg>
  )
}
