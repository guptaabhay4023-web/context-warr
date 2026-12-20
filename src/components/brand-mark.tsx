export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-sidebar-accent" />
      <path d="M9 10h14M9 16h9M9 22h5" className="stroke-sidebar-primary" strokeWidth="2.6" strokeLinecap="round" />
      <path
        d="M19 21l2.4 2.4L26 18.6"
        className="stroke-violet"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
