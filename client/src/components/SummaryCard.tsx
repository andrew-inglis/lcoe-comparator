import { Card } from "@/components/ui/card";
import { LCOEBreakdown } from "@/lib/lcoe";

interface Props {
  title: string;
  subtitle: string;
  breakdown: LCOEBreakdown;
  variant: "nuclear" | "geothermal";
  allIn?: boolean;
  delta?: number; // vs. baseline
}

export function SummaryCard({ title, subtitle, breakdown, variant, allIn, delta }: Props) {
  const borderClass = variant === "nuclear" ? "border-nuclear" : "border-geothermal";
  const bgClass = variant === "nuclear" ? "bg-nuclear-soft" : "bg-geothermal-soft";
  const accentClass = variant === "nuclear" ? "nuclear-accent" : "geothermal-accent";

  const total = breakdown.total;
  const stackedTotal = breakdown.capex + breakdown.drilling + breakdown.fixedOM +
    breakdown.variableOM + breakdown.fuel + breakdown.decommissioning +
    breakdown.makeupCapex + breakdown.externalities;

  // Bars for cost stack
  const stack: { label: string; value: number; }[] = variant === "nuclear"
    ? [
        { label: "CAPEX", value: breakdown.capex },
        { label: "Fixed O&M", value: breakdown.fixedOM },
        { label: "Var O&M", value: breakdown.variableOM },
        { label: "Fuel cycle", value: breakdown.fuel },
        { label: "Decom.", value: breakdown.decommissioning },
      ]
    : [
        { label: "Surface CAPEX", value: breakdown.capex },
        { label: "Drilling", value: breakdown.drilling },
        { label: "Fixed O&M", value: breakdown.fixedOM },
        { label: "Var O&M", value: breakdown.variableOM },
        { label: "Makeup wells", value: breakdown.makeupCapex },
      ];

  if (allIn && breakdown.externalities > 0) {
    stack.push({ label: "Externalities", value: breakdown.externalities });
  }

  return (
    <Card className={`p-5 border ${borderClass} ${bgClass} relative overflow-hidden`}
      data-testid={`summary-${variant}`}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className={`text-xs uppercase tracking-widest font-semibold ${accentClass}`}>
            {title}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">{subtitle}</div>
        </div>
        {allIn && (
          <div className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-background/60 border text-muted-foreground">
            All-in
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span className={`text-4xl font-mono font-semibold tabular-nums ${accentClass}`}
          data-testid={`total-${variant}${allIn ? '-allin' : ''}`}>
          ${total.toFixed(1)}
        </span>
        <span className="text-sm text-muted-foreground">/ MWh</span>
        {delta !== undefined && Math.abs(delta) > 0.1 && (
          <span className={`ml-auto text-xs font-mono ${delta > 0 ? 'text-destructive' : 'text-emerald-500 dark:text-emerald-400'}`}>
            {delta > 0 ? '+' : ''}{delta.toFixed(1)}
          </span>
        )}
      </div>

      {/* Stacked bar */}
      <div className="mt-5 space-y-2">
        <div className="flex h-2 rounded-full overflow-hidden bg-muted">
          {stack.map((s, i) => {
            const width = (s.value / stackedTotal) * 100;
            const opacity = 0.4 + (0.6 * (stack.length - i)) / stack.length;
            const color = variant === "nuclear" ? "hsl(var(--chart-2))" : "hsl(var(--chart-1))";
            const isExt = s.label === "Externalities";
            return (
              <div
                key={s.label}
                style={{
                  width: `${width}%`,
                  backgroundColor: isExt ? "hsl(var(--chart-4))" : color,
                  opacity: isExt ? 0.85 : opacity,
                }}
                title={`${s.label}: $${s.value.toFixed(1)}/MWh`}
              />
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
          {stack.map((s) => (
            <div key={s.label} className="flex justify-between">
              <span className="text-muted-foreground truncate mr-2">{s.label}</span>
              <span>${s.value.toFixed(1)}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
