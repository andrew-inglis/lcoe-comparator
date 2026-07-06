import { useMemo, useState } from "react";
import {
  DEFAULT_NUCLEAR, DEFAULT_GEOTHERMAL, DEFAULT_FINANCIAL, DEFAULT_EXTERNALITIES,
  computeNuclearLCOE, computeGeothermalLCOE, sensitivityByDiscountRate,
  type NuclearInputs, type GeothermalInputs, type FinancialInputs, type ExternalityInputs,
} from "@/lib/lcoe";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ParamSlider } from "@/components/ParamSlider";
import { SummaryCard } from "@/components/SummaryCard";
import { Logo } from "@/components/Logo";
import {
  LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  BarChart, Bar, ReferenceLine, Area, AreaChart,
} from "recharts";
import { Moon, Sun, RotateCcw, Info, ChevronDown } from "lucide-react";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { Tooltip as UITooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const NUKE = "hsl(var(--chart-2))";
const GEO = "hsl(var(--chart-1))";
const EXT = "hsl(var(--chart-4))";
const GRID = "hsl(var(--border))";

export default function Calculator() {
  const [nuclear, setNuclear] = useState<NuclearInputs>(DEFAULT_NUCLEAR);
  const [geo, setGeo] = useState<GeothermalInputs>(DEFAULT_GEOTHERMAL);
  const [financial, setFinancial] = useState<FinancialInputs>(DEFAULT_FINANCIAL);
  const [ext, setExt] = useState<ExternalityInputs>(DEFAULT_EXTERNALITIES);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  // Apply theme
  useMemo(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", darkMode);
    }
  }, [darkMode]);

  // ------------ compute ------------
  const nBase = useMemo(() => computeNuclearLCOE(nuclear, financial), [nuclear, financial]);
  const gBase = useMemo(() => computeGeothermalLCOE(geo, financial), [geo, financial]);
  const nAllIn = useMemo(() => computeNuclearLCOE(nuclear, financial, ext), [nuclear, financial, ext]);
  const gAllIn = useMemo(() => computeGeothermalLCOE(geo, financial, ext), [geo, financial, ext]);

  const sensitivity = useMemo(
    () => sensitivityByDiscountRate(nuclear, geo, financial, ext),
    [nuclear, geo, financial, ext],
  );

  // Crossover point in sensitivity
  const crossover = useMemo(() => {
    for (let i = 1; i < sensitivity.length; i++) {
      const prev = sensitivity[i - 1];
      const curr = sensitivity[i];
      const prevDiff = prev.nuclear - prev.geothermal;
      const currDiff = curr.nuclear - curr.geothermal;
      if (prevDiff * currDiff <= 0 && prevDiff !== currDiff) {
        // linear interpolate
        const t = prevDiff / (prevDiff - currDiff);
        return prev.rate + t * (curr.rate - prev.rate);
      }
    }
    return null;
  }, [sensitivity]);

  const timelineData = useMemo(() => {
    const maxLen = Math.max(nBase.cashflow.length, gBase.cashflow.length);
    const out: any[] = [];
    for (let i = 0; i < maxLen; i++) {
      out.push({
        year: i,
        nuclearLCOE: nBase.cashflow[i]?.cumulativeLcoe ?? null,
        geoLCOE: gBase.cashflow[i]?.cumulativeLcoe ?? null,
        nuclearAllIn: nAllIn.cashflow[i]?.cumulativeLcoe ?? null,
        geoAllIn: gAllIn.cashflow[i]?.cumulativeLcoe ?? null,
      });
    }
    return out;
  }, [nBase, gBase, nAllIn, gAllIn]);

  const cashflowData = useMemo(() => {
    const maxLen = Math.max(nBase.cashflow.length, gBase.cashflow.length);
    const out: any[] = [];
    for (let i = 0; i < maxLen; i++) {
      const nc = nBase.cashflow[i];
      const gc = gBase.cashflow[i];
      out.push({
        year: i,
        nuclearOutflow: nc ? -(nc.capex + nc.om + nc.fuel) : 0,
        geoOutflow: gc ? -(gc.capex + gc.om) : 0,
        nuclearEnergy: nc?.energy ?? 0,
        geoEnergy: gc?.energy ?? 0,
      });
    }
    return out;
  }, [nBase, gBase]);

  const reset = () => {
    setNuclear(DEFAULT_NUCLEAR);
    setGeo(DEFAULT_GEOTHERMAL);
    setFinancial(DEFAULT_FINANCIAL);
    setExt(DEFAULT_EXTERNALITIES);
  };

  const delta = nBase.breakdown.total - gBase.breakdown.total;
  const deltaAll = nAllIn.breakdown.total - gAllIn.breakdown.total;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* HEADER */}
      <header className="border-b border-card-border sticky top-0 z-30 bg-background/85 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo className="w-7 h-7" />
            <div>
              <div className="text-sm font-semibold tracking-tight">LCOE Comparator</div>
              <div className="text-xs text-muted-foreground -mt-0.5">
                Geothermal · Nuclear · 30-year levelized
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={reset} data-testid="button-reset">
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              <span className="text-xs">Reset defaults</span>
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setDarkMode(!darkMode)}
              data-testid="button-theme">
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-6 py-8 space-y-8">
        {/* HEADLINE */}
        <section>
          <div className="max-w-3xl">
            <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">
              Compare geothermal and nuclear on cost that <em className="font-serif italic text-primary not-italic">actually</em> lands.
            </h1>
            <p className="mt-3 text-sm md:text-base text-muted-foreground max-w-2xl leading-relaxed">
              Adjust nuclear fuel-cycle costs, geothermal drilling and reservoir risk, discount rates, and externalities.
              Every knob updates the levelized cost live. All calculations are transparent — see the engine in{" "}
              <code className="text-xs bg-muted px-1.5 py-0.5 rounded">lib/lcoe.ts</code>.
            </p>
          </div>
        </section>

        {/* SUMMARY CARDS */}
        <section className="grid md:grid-cols-2 gap-4">
          <SummaryCard
            title="Nuclear"
            subtitle={`${nuclear.netCapacityMW} MW · ${nuclear.economicLifeYears}-yr life · ${(nuclear.capacityFactor * 100).toFixed(0)}% CF`}
            breakdown={nBase.breakdown}
            variant="nuclear"
          />
          <SummaryCard
            title="Geothermal (EGS)"
            subtitle={`${geo.netCapacityMW.toFixed(0)} MW (${geo.wellsRequired}×${geo.capacityPerWellMW} MW/well) · ${geo.economicLifeYears}-yr life · ${(geo.capacityFactor * 100).toFixed(0)}% CF`}
            breakdown={gBase.breakdown}
            variant="geothermal"
          />
        </section>

        {/* Delta bar */}
        <Card className="p-4 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">Standard LCOE delta:</span>
            <span className="font-mono font-medium tabular-nums">
              {delta > 0 ? (
                <>Nuclear is <span className="text-destructive">${delta.toFixed(1)}/MWh</span> more expensive</>
              ) : (
                <>Geothermal is <span className="text-destructive">${(-delta).toFixed(1)}/MWh</span> more expensive</>
              )}
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">All-in delta:</span>
            <span className="font-mono font-medium tabular-nums">
              {deltaAll > 0 ? (
                <>Nuclear <span className="text-destructive">+${deltaAll.toFixed(1)}</span></>
              ) : (
                <>Geothermal <span className="text-destructive">+${(-deltaAll).toFixed(1)}</span></>
              )}
              <span className="text-muted-foreground">/MWh</span>
            </span>
          </div>
        </Card>

        {/* TABS: results views */}
        <Tabs defaultValue="components" className="w-full">
          <TabsList className="grid grid-cols-4 max-w-xl">
            <TabsTrigger value="components" data-testid="tab-components">Components</TabsTrigger>
            <TabsTrigger value="sensitivity" data-testid="tab-sensitivity">Sensitivity</TabsTrigger>
            <TabsTrigger value="allin" data-testid="tab-allin">All-in</TabsTrigger>
            <TabsTrigger value="timeline" data-testid="tab-timeline">Timeline</TabsTrigger>
          </TabsList>

          {/* COMPONENTS view */}
          <TabsContent value="components" className="mt-6">
            <Card className="p-5">
              <div className="flex items-baseline justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold">Cost decomposition, $/MWh</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Levelized components, standard LCOE only (no externalities)
                  </p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={340}>
                <BarChart
                  data={componentBars(nBase.breakdown, gBase.breakdown)}
                  layout="vertical"
                  margin={{ top: 10, right: 30, left: 60, bottom: 0 }}
                >
                  <CartesianGrid stroke={GRID} strokeDasharray="2 4" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => `$${v}`} />
                  <YAxis type="category" dataKey="name" width={130}
                    tick={{ fontSize: 12, fill: "hsl(var(--foreground))" }} />
                  <Tooltip content={<DarkTooltip unit="/MWh" />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Nuclear" fill={NUKE} radius={[0, 3, 3, 0]} />
                  <Bar dataKey="Geothermal" fill={GEO} radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </TabsContent>

          {/* SENSITIVITY view */}
          <TabsContent value="sensitivity" className="mt-6">
            <Card className="p-5">
              <div className="flex items-baseline justify-between mb-4 flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-semibold">Discount-rate sensitivity</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    LCOE vs. WACC, 2%–15%. Higher rates disproportionately hurt capital-heavy projects.
                  </p>
                </div>
                {crossover !== null && (
                  <div className="text-xs px-2 py-1 rounded bg-muted font-mono tabular-nums">
                    Crossover at {crossover.toFixed(2)}%
                  </div>
                )}
              </div>
              <ResponsiveContainer width="100%" height={360}>
                <LineChart data={sensitivity} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid stroke={GRID} strokeDasharray="2 4" />
                  <XAxis dataKey="rate" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => `${v}%`} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => `$${v}`} />
                  <Tooltip content={<DarkTooltip unit="/MWh" xLabel="Rate" xFormat={(v) => `${v}%`} />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {crossover !== null && (
                    <ReferenceLine x={Math.round(crossover * 2) / 2}
                      stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3"
                      label={{ value: "crossover", fontSize: 10, fill: "hsl(var(--muted-foreground))", position: "top" }} />
                  )}
                  <Line type="monotone" dataKey="nuclear" name="Nuclear (std.)" stroke={NUKE} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="geothermal" name="Geothermal (std.)" stroke={GEO} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="nuclearAllIn" name="Nuclear (all-in)" stroke={NUKE} strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                  <Line type="monotone" dataKey="geoAllIn" name="Geothermal (all-in)" stroke={GEO} strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
              <p className="text-xs text-muted-foreground mt-3 max-w-2xl">
                <Info className="inline w-3 h-3 mr-1 -mt-0.5" />
                Solid lines = standard LCOE. Dashed = all-in with externalities and risk premium ({ext.riskPremiumMultiplier.toFixed(2)}×).
                Nuclear is more capital-intensive, so its LCOE rises faster with the discount rate.
              </p>
            </Card>
          </TabsContent>

          {/* ALL-IN view */}
          <TabsContent value="allin" className="mt-6 space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <SummaryCard
                title="Nuclear · All-in"
                subtitle="With CO₂ shadow, waste, accident risk"
                breakdown={nAllIn.breakdown}
                variant="nuclear"
                allIn
                delta={nAllIn.breakdown.total - nBase.breakdown.total}
              />
              <SummaryCard
                title="Geothermal · All-in"
                subtitle="With CO₂ shadow, land/water, seismicity"
                breakdown={gAllIn.breakdown}
                variant="geothermal"
                allIn
                delta={gAllIn.breakdown.total - gBase.breakdown.total}
              />
            </div>

            <Card className="p-5">
              <h2 className="text-base font-semibold">Externality assumptions</h2>
              <p className="text-xs text-muted-foreground mt-0.5 mb-5">
                Adjust to test how "social cost" framing rebalances the comparison.
              </p>
              <div className="grid md:grid-cols-2 gap-x-8 gap-y-5">
                <ParamSlider label="Carbon shadow price" value={ext.carbonPrice}
                  onChange={(v) => setExt({ ...ext, carbonPrice: v })}
                  min={0} max={250} step={5} unit="$/tCO₂"
                  hint="EPA social cost of carbon ≈ $190/t (2023). EU ETS trades $60–100/t." />
                <ParamSlider label="Risk-premium multiplier" value={ext.riskPremiumMultiplier}
                  onChange={(v) => setExt({ ...ext, riskPremiumMultiplier: v })}
                  min={0.8} max={2.0} step={0.05} unit="×"
                  hint="Multiplies effective discount rate. 1.0 = no risk premium." />
                <ParamSlider label="Nuclear waste premium" value={ext.nuclearWastePremium}
                  onChange={(v) => setExt({ ...ext, nuclearWastePremium: v })}
                  accent="nuclear"
                  min={0} max={20} step={0.5} unit="$/MWh"
                  hint="Deep-repository long-tail costs beyond NWF fee." />
                <ParamSlider label="Nuclear accident tail-risk" value={ext.nuclearAccidentRisk}
                  onChange={(v) => setExt({ ...ext, nuclearAccidentRisk: v })}
                  accent="nuclear"
                  min={0} max={30} step={0.5} unit="$/MWh"
                  hint="Sovacool et al. estimates span $0.10 – $30/MWh." />
                <ParamSlider label="Geothermal land, water & seismicity" value={ext.geothermalLandWater}
                  onChange={(v) => setExt({ ...ext, geothermalLandWater: v })}
                  accent="geothermal"
                  min={0} max={15} step={0.25} unit="$/MWh"
                  hint="Includes induced seismicity, brine handling, land footprint." />
                <ParamSlider label="Geothermal CO₂ intensity" value={ext.geothermalCarbonIntensity}
                  onChange={(v) => setExt({ ...ext, geothermalCarbonIntensity: v })}
                  accent="geothermal"
                  min={0} max={200} step={2} unit="gCO₂/kWh"
                  hint="Highly resource-dependent. Flash plants degas dissolved CO₂." />
                <ParamSlider label="Nuclear CO₂ intensity" value={ext.nuclearCarbonIntensity}
                  onChange={(v) => setExt({ ...ext, nuclearCarbonIntensity: v })}
                  accent="nuclear"
                  min={0} max={50} step={1} unit="gCO₂/kWh"
                  hint="Lifecycle (mining, enrichment, construction). IPCC AR6 median ≈ 12." />
              </div>
            </Card>
          </TabsContent>

          {/* TIMELINE view */}
          <TabsContent value="timeline" className="mt-6 space-y-4">
            <Card className="p-5">
              <h2 className="text-base font-semibold">Cumulative levelized cost over the project life</h2>
              <p className="text-xs text-muted-foreground mt-0.5 mb-4">
                LCOE recomputed each operating year on running totals. Shows how nuclear's frontloaded CAPEX
                looks catastrophic early, then declines toward the asymptotic value.
              </p>
              <ResponsiveContainer width="100%" height={340}>
                <LineChart data={timelineData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid stroke={GRID} strokeDasharray="2 4" />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => `$${v}`}
                    domain={['auto', 'auto']} />
                  <Tooltip content={<DarkTooltip unit="/MWh" xLabel="Year" />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="nuclearLCOE" name="Nuclear (std.)" stroke={NUKE} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="geoLCOE" name="Geothermal (std.)" stroke={GEO} strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="nuclearAllIn" name="Nuclear (all-in)" stroke={NUKE} strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="geoAllIn" name="Geothermal (all-in)" stroke={GEO} strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>

            <Card className="p-5">
              <h2 className="text-base font-semibold">Annual cash outflows per kW installed</h2>
              <p className="text-xs text-muted-foreground mt-0.5 mb-4">
                Negative bars = money out. Reveals nuclear's long construction tail vs. geothermal's front-loaded drilling spike.
              </p>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={cashflowData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid stroke={GRID} strokeDasharray="2 4" />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => `$${Math.round(v)}`} />
                  <Tooltip content={<DarkTooltip unit="/kW" xLabel="Year" />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="nuclearOutflow" name="Nuclear outflow" stroke={NUKE} fill={NUKE} fillOpacity={0.18} />
                  <Area type="monotone" dataKey="geoOutflow" name="Geothermal outflow" stroke={GEO} fill={GEO} fillOpacity={0.18} />
                  <ReferenceLine y={0} stroke={GRID} />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          </TabsContent>
        </Tabs>

        {/* PARAMETER PANELS */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">Parameters</h2>
            <span className="text-xs text-muted-foreground">Everything below drives the numbers above.</span>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            {/* NUCLEAR panel */}
            <Card className="p-5" style={{ borderColor: "hsl(var(--chart-2) / 0.35)" }}>
              <div className="flex items-center gap-2 mb-5">
                <div className="w-2 h-2 rounded-full bg-nuclear-soft border border-nuclear" style={{ backgroundColor: NUKE }} />
                <h3 className="text-sm font-semibold uppercase tracking-widest nuclear-accent">Nuclear</h3>
              </div>

              <Accordion type="multiple" defaultValue={["capex", "fuel"]} className="w-full">
                <AccordionItem value="capex">
                  <AccordionTrigger className="text-sm">Plant & construction</AccordionTrigger>
                  <AccordionContent className="space-y-5 pt-2">
                    <ParamSlider label="Overnight CAPEX" value={nuclear.overnightCapex} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, overnightCapex: v })}
                      min={3000} max={15000} step={100} unit="$/kW"
                      hint="Lazard v17: $8.5–13.9k/kW for new AP1000-class. SMRs lower on paper." />
                    <ParamSlider label="Construction period" value={nuclear.constructionYears} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, constructionYears: v })}
                      min={3} max={12} step={0.5} unit="yr" />
                    <ParamSlider label="Contingency" value={nuclear.contingency} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, contingency: v })}
                      min={0} max={40} step={1} unit="%" />
                    <ParamSlider label="Capacity factor" value={nuclear.capacityFactor * 100} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, capacityFactor: v / 100 })}
                      min={70} max={95} step={0.5} unit="%"
                      hint="US fleet averages ~92%." />
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="fuel">
                  <AccordionTrigger className="text-sm">Fuel cycle (per MWh)</AccordionTrigger>
                  <AccordionContent className="space-y-5 pt-2">
                    <ParamSlider label="Uranium mining & milling" value={nuclear.mining} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, mining: v })}
                      min={0} max={10} step={0.1} unit="$/MWh" />
                    <ParamSlider label="Conversion (UF₆)" value={nuclear.conversion} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, conversion: v })}
                      min={0} max={5} step={0.1} unit="$/MWh" />
                    <ParamSlider label="Enrichment (SWU)" value={nuclear.enrichment} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, enrichment: v })}
                      min={0} max={15} step={0.1} unit="$/MWh"
                      hint="HALEU pricing may push this higher for advanced reactors." />
                    <ParamSlider label="Fuel fabrication" value={nuclear.fabrication} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, fabrication: v })}
                      min={0} max={5} step={0.1} unit="$/MWh" />
                    <ParamSlider label="Waste disposal fee" value={nuclear.wasteDisposal} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, wasteDisposal: v })}
                      min={0} max={10} step={0.1} unit="$/MWh"
                      hint="Statutory NWF fee is 1 mill/kWh = $1/MWh; true cost debated." />
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="om">
                  <AccordionTrigger className="text-sm">O&M and decommissioning</AccordionTrigger>
                  <AccordionContent className="space-y-5 pt-2">
                    <ParamSlider label="Fixed O&M" value={nuclear.fixedOM} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, fixedOM: v })}
                      min={50} max={250} step={2} unit="$/kW-yr" />
                    <ParamSlider label="Variable O&M" value={nuclear.variableOM} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, variableOM: v })}
                      min={0} max={10} step={0.1} unit="$/MWh" />
                    <ParamSlider label="Decommissioning sinking fund" value={nuclear.decommissioning} accent="nuclear"
                      onChange={(v) => setNuclear({ ...nuclear, decommissioning: v })}
                      min={200} max={2500} step={25} unit="$/kW"
                      hint="NRC minimums cluster around $500–$800/kW; recent estimates trend higher." />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </Card>

            {/* GEOTHERMAL panel */}
            <Card className="p-5" style={{ borderColor: "hsl(var(--chart-1) / 0.35)" }}>
              <div className="flex items-center gap-2 mb-5">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: GEO }} />
                <h3 className="text-sm font-semibold uppercase tracking-widest geothermal-accent">Geothermal (EGS)</h3>
              </div>

              <Accordion type="multiple" defaultValue={["drilling", "reservoir"]} className="w-full">
                <AccordionItem value="drilling">
                  <AccordionTrigger className="text-sm">Drilling</AccordionTrigger>
                  <AccordionContent className="space-y-5 pt-2">
                    <ParamSlider label="Cost per well" value={geo.drillingCostPerWell} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, drillingCostPerWell: v })}
                      min={2} max={25} step={0.25} unit="$M"
                      hint="Fervo, Utah FORGE recent wells: $5–12M. Deep granite trends higher." />
                    <ParamSlider label="Wells required" value={geo.wellsRequired} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, wellsRequired: v, netCapacityMW: v * geo.capacityPerWellMW })}
                      min={1} max={40} step={1} unit="wells"
                      hint="Production + injection. Typical EGS: 8–16 for 40–75 MW. Single-well concepts (closed-loop, superhot) possible." />
                    <ParamSlider label="Capacity per well" value={geo.capacityPerWellMW} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, capacityPerWellMW: v, netCapacityMW: geo.wellsRequired * v })}
                      min={1} max={200} step={0.5} unit="MW/well"
                      hint="Conventional hydrothermal: 3–8 MW/well. Fervo next-gen: ~10–20. Superhot rock or supercritical concepts: 50–200+." />
                    <ParamSlider label="Makeup wells over life" value={geo.makeupWells} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, makeupWells: v })}
                      min={0} max={20} step={1} unit="wells"
                      hint="Redrilled to offset reservoir thermal decline." />
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="reservoir">
                  <AccordionTrigger className="text-sm">Reservoir & plant</AccordionTrigger>
                  <AccordionContent className="space-y-5 pt-2">
                    <ParamSlider label="Reservoir success rate" value={geo.reservoirSuccessRate * 100} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, reservoirSuccessRate: v / 100 })}
                      min={20} max={100} step={2} unit="%"
                      hint="Fraction of drilled wells that produce commercially. Hydrothermal ~75%, EGS historically lower." />
                    <ParamSlider label="Capacity factor" value={geo.capacityFactor * 100} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, capacityFactor: v / 100 })}
                      min={60} max={97} step={0.5} unit="%"
                      hint="Geothermal is baseload — 85-95% typical." />
                    <ParamSlider label="Resource decline rate" value={geo.resourceDeclineRate} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, resourceDeclineRate: v })}
                      min={0} max={10} step={0.25} unit="%/yr"
                      hint="Thermal drawdown between makeup drilling." />
                    <ParamSlider label="Surface plant CAPEX" value={geo.overnightCapex} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, overnightCapex: v })}
                      min={1000} max={7000} step={100} unit="$/kW" />
                    <ParamSlider label="Contingency" value={geo.contingency} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, contingency: v })}
                      min={0} max={40} step={1} unit="%" />
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="om">
                  <AccordionTrigger className="text-sm">O&M</AccordionTrigger>
                  <AccordionContent className="space-y-5 pt-2">
                    <ParamSlider label="Fixed O&M" value={geo.fixedOM} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, fixedOM: v })}
                      min={50} max={250} step={2} unit="$/kW-yr" />
                    <ParamSlider label="Variable O&M" value={geo.variableOM} accent="geothermal"
                      onChange={(v) => setGeo({ ...geo, variableOM: v })}
                      min={0} max={10} step={0.1} unit="$/MWh" />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </Card>
          </div>

          {/* FINANCIAL panel */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-4">
              Financial assumptions
            </h3>
            <div className="grid md:grid-cols-2 gap-x-8 gap-y-5">
              <ParamSlider label="Discount rate / WACC" value={financial.discountRate}
                onChange={(v) => setFinancial({ ...financial, discountRate: v })}
                min={2} max={15} step={0.25} unit="%"
                hint="Nominal weighted average cost of capital. Nuclear projects often modeled at 7–10%." />
              <ParamSlider label="Inflation (OPEX escalation)" value={financial.inflationRate}
                onChange={(v) => setFinancial({ ...financial, inflationRate: v })}
                min={0} max={8} step={0.1} unit="%"
                hint="Applies to O&M and fuel escalation." />
            </div>
          </Card>
        </section>

        {/* METHODOLOGY NOTES */}
        <section>
          <Accordion type="single" collapsible>
            <AccordionItem value="method" className="border rounded-lg px-4">
              <AccordionTrigger className="text-sm">Methodology & assumptions</AccordionTrigger>
              <AccordionContent className="text-sm space-y-3 text-muted-foreground pb-5 leading-relaxed">
                <p>
                  LCOE is computed as <code className="text-xs bg-muted px-1 rounded">(Σ PV of costs) / (Σ PV of energy)</code> over
                  the plant's economic life. All flows discounted to year 0 at the user's WACC.
                  Construction spending is spread linearly across years 0..(cy−1); commercial operation begins in year cy.
                  Operating flows (O&M, fuel, energy) run from year cy+1 through cy+life, so extending construction
                  pushes revenue further into the discount well — the standard mechanism by which cost overruns
                  compound (“interest during construction”). O&M and fuel escalate at the inflation rate.
                </p>
                <p>
                  <strong className="text-foreground">Nuclear fuel cycle</strong> — sum of mining, conversion,
                  enrichment, fabrication, and waste disposal per MWh. Decommissioning modeled as a lump-sum sinking
                  fund PV'd at end-of-life.
                </p>
                <p>
                  <strong className="text-foreground">Geothermal drilling</strong> — capital cost per well
                  ÷ reservoir success rate (so paying for dry holes is explicit). Resource decline reduces
                  annual generation between makeup wells. Both nuclear and geothermal are net capacity — MWh
                  are computed as <code className="text-xs bg-muted px-1 rounded">8760 × capacity factor × capacity</code>.
                </p>
                <p>
                  <strong className="text-foreground">All-in view</strong> — adds a shadow price of carbon
                  applied to each technology's lifecycle CO₂ intensity, plus technology-specific externalities
                  (waste-repository long tails, geothermal induced seismicity and land/water impacts, nuclear
                  accident tail-risk). The risk-premium multiplier increases the effective discount rate,
                  penalizing capital-heavy projects further.
                </p>
                <p>
                  <strong className="text-foreground">What this is not</strong> — this is a comparison tool,
                  not a formal FOAK/NOAK build model. It does not include tax credits (IRA §45U/§45Y),
                  learning curves, financing structures beyond a single WACC, or capacity-market revenue.
                  Defaults come from Lazard v17, EIA AEO 2024, IEA/OECD NEA "Projected Costs", IPCC AR6
                  lifecycle-emissions medians, and Sovacool et al. on tail-risk premia. Use with judgment.
                </p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </section>

        <footer className="pt-6 pb-4 text-xs text-muted-foreground text-center">
          Built for exploring the levers, not prescribing an answer.
        </footer>
      </main>
    </div>
  );
}

// ---------- helpers ----------

function componentBars(nuclear: any, geo: any) {
  return [
    { name: "CAPEX / Surface", Nuclear: r(nuclear.capex), Geothermal: r(geo.capex) },
    { name: "Drilling", Nuclear: 0, Geothermal: r(geo.drilling) },
    { name: "Fixed O&M", Nuclear: r(nuclear.fixedOM), Geothermal: r(geo.fixedOM) },
    { name: "Variable O&M", Nuclear: r(nuclear.variableOM), Geothermal: r(geo.variableOM) },
    { name: "Fuel cycle", Nuclear: r(nuclear.fuel), Geothermal: 0 },
    { name: "Makeup wells", Nuclear: 0, Geothermal: r(geo.makeupCapex) },
    { name: "Decommissioning", Nuclear: r(nuclear.decommissioning), Geothermal: 0 },
  ];
}

function r(v: number) { return Math.round(v * 100) / 100; }

function DarkTooltip({ active, payload, label, unit = "", xLabel, xFormat }: any) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-md border bg-popover/95 backdrop-blur-sm px-3 py-2 shadow-lg text-xs">
      {xLabel && (
        <div className="text-muted-foreground mb-1 font-mono">
          {xLabel}: {xFormat ? xFormat(label) : label}
        </div>
      )}
      <div className="space-y-0.5">
        {payload.map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-2 font-mono tabular-nums">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="text-muted-foreground">{p.name}:</span>
            <span className="font-medium">${p.value?.toFixed(2)}{unit}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
