/** Mesmo desenho de public/icon.svg, sem o fundo. */
export const Logo = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="86 86 340 340" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="256" cy="256" r="150" strokeWidth="34" className="stroke-border-strong" />
    <path d="M256 106A150 150 0 1 1 113.3 302.35" strokeWidth="34" className="stroke-accent-primary" />
    <path d="M166 262h44l28-66 38 124 26-58h44" strokeWidth="30" className="stroke-text-primary" />
  </svg>
);
