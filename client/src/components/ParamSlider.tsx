import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";

interface Props {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step: number;
  unit?: string;
  hint?: string;
  format?: (v: number) => string;
  testId?: string;
  accent?: "nuclear" | "geothermal" | "neutral";
}

export function ParamSlider({
  label, value, onChange, min, max, step, unit, hint, format, testId, accent = "neutral",
}: Props) {
  const display = format ? format(value) : value.toLocaleString(undefined, {
    maximumFractionDigits: step >= 1 ? 0 : 2,
  });
  const accentClass =
    accent === "nuclear" ? "nuclear-accent" :
    accent === "geothermal" ? "geothermal-accent" :
    "text-foreground";

  return (
    <div className="space-y-2" data-testid={testId ? `param-${testId}` : undefined}>
      <div className="flex items-baseline justify-between gap-3">
        <Label className="text-xs text-muted-foreground uppercase tracking-wide font-medium">
          {label}
        </Label>
        <span className={`text-sm font-mono font-medium tabular-nums ${accentClass}`}>
          {display}{unit && <span className="text-muted-foreground ml-1 font-normal">{unit}</span>}
        </span>
      </div>
      <Slider
        value={[value]}
        onValueChange={(v) => onChange(v[0])}
        min={min}
        max={max}
        step={step}
        data-testid={testId ? `slider-${testId}` : undefined}
      />
      {hint && <p className="text-xs text-muted-foreground/80 leading-snug">{hint}</p>}
    </div>
  );
}
