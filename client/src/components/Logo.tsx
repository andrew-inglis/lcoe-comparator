export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-label="LCOE Comparator"
    >
      {/* Two overlapping circles — geothermal (down) + nuclear (up) intersecting */}
      <circle cx="12" cy="16" r="9" stroke="hsl(var(--chart-1))" strokeWidth="1.75" />
      <circle cx="20" cy="16" r="9" stroke="hsl(var(--chart-2))" strokeWidth="1.75" />
      <line x1="16" y1="7" x2="16" y2="25" stroke="currentColor" strokeWidth="1" opacity="0.4" />
    </svg>
  );
}
