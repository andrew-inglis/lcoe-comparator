// LCOE calculation engine
// ------------------------------------------------------------------
// All monetary values in USD (real, undiscounted at input).
// Standard LCOE = ( CAPEX_PV + OPEX_PV + Fuel_PV + Decom_PV ) / Energy_PV
// with all present-values taken over the plant's economic life using
// the user's discount / WACC rate.
//
// The "all-in" view adds externality streams (carbon shadow price,
// waste-management premium, land/water impact, catastrophic risk premium)
// and an explicit risk-premium multiplier on capital.
//
// This engine is intentionally transparent — every intermediate is
// exposed so the UI can drill down. No hidden magic.
// ------------------------------------------------------------------

export interface NuclearInputs {
  overnightCapex: number;          // $/kW (overnight construction)
  constructionYears: number;       // years spent building (0..12)
  contingency: number;             // %  added to CAPEX
  fixedOM: number;                 // $/kW-yr
  variableOM: number;              // $/MWh
  fuelCost: number;                // $/MWh — total fuel (headline)
  // Fuel-cycle breakdown ($/MWh)
  mining: number;
  conversion: number;
  enrichment: number;
  fabrication: number;
  wasteDisposal: number;
  decommissioning: number;         // $/kW total sinking fund
  capacityFactor: number;          // 0..1
  economicLifeYears: number;
  netCapacityMW: number;           // for reference / scaling
}

export interface GeothermalInputs {
  overnightCapex: number;          // $/kW (surface plant, excl. drilling)
  drillingCostPerWell: number;     // $M per well
  wellsRequired: number;           // production + injection
  capacityPerWellMW: number;       // MWe delivered per well (net) — drives total capacity
  reservoirSuccessRate: number;    // 0..1 (probability wells produce)
  contingency: number;             // %
  fixedOM: number;                 // $/kW-yr
  variableOM: number;              // $/MWh
  makeupWells: number;             // wells drilled over life for decline
  capacityFactor: number;          // 0..1 (typically 0.85-0.95)
  resourceDeclineRate: number;     // %/yr thermal decline
  economicLifeYears: number;
  netCapacityMW: number;           // derived = wellsRequired * capacityPerWellMW (kept for display)
}

export interface FinancialInputs {
  discountRate: number;            // % nominal WACC
  inflationRate: number;           // % — used for OPEX escalation
}

export interface ExternalityInputs {
  carbonPrice: number;             // $/tCO2 shadow
  nuclearCarbonIntensity: number;  // gCO2/kWh lifecycle
  geothermalCarbonIntensity: number; // gCO2/kWh lifecycle
  nuclearWastePremium: number;     // $/MWh — beyond mandated disposal
  geothermalLandWater: number;     // $/MWh — land, induced seismicity, brine
  nuclearAccidentRisk: number;     // $/MWh — expected value of tail risk
  riskPremiumMultiplier: number;   // multiplier on discount rate (1.0 = none)
}

export interface LCOEBreakdown {
  capex: number;
  fixedOM: number;
  variableOM: number;
  fuel: number;                    // 0 for geothermal
  drilling: number;                // 0 for nuclear
  decommissioning: number;
  makeupCapex: number;             // geothermal only
  externalities: number;           // 0 in "standard" mode
  total: number;
}

export interface YearlyCashflow {
  year: number;
  capex: number;
  om: number;
  fuel: number;
  externalities: number;
  energy: number;                  // MWh generated
  cumulativeLcoe: number;          // rolling levelized
}

// ---------- helpers ----------

const pv = (value: number, year: number, r: number) =>
  value / Math.pow(1 + r, year);

const annuityFactor = (years: number, r: number) => {
  if (r === 0) return years;
  return (1 - Math.pow(1 + r, -years)) / r;
};

// ---------- nuclear ----------

export function computeNuclearLCOE(
  n: NuclearInputs,
  f: FinancialInputs,
  e?: ExternalityInputs,
): { breakdown: LCOEBreakdown; cashflow: YearlyCashflow[] } {
  const r = (f.discountRate / 100) * (e?.riskPremiumMultiplier ?? 1);
  const infl = f.inflationRate / 100;
  const life = n.economicLifeYears;

  const totalCapex = n.overnightCapex * (1 + n.contingency / 100); // $/kW (overnight)
  const decomPerKW = n.decommissioning;

  // Annual generation per kW (MWh/kW-yr)
  const annualMWhPerKW = 8.76 * n.capacityFactor;

  // Construction period. Timeline: years 0..cy-1 = construction spending,
  // COD (commercial operation date) = year cy, operations run years cy..cy+life-1.
  const cy = Math.max(1, Math.floor(n.constructionYears));

  // Present value of energy over life — first operating year is (cy+1) years after y=0
  let energyPV = 0;
  for (let y = 1; y <= life; y++) {
    energyPV += pv(annualMWhPerKW, cy + y, r);
  }

  // CAPEX spread over construction — each year's spend accrues interest during
  // construction (IDC) until COD. Longer construction => larger effective CAPEX.
  // Equivalently we PV each spend to year 0 using the standard discount factor;
  // because operating flows are also referenced to year 0 with COD pushed out,
  // this correctly imposes an IDC penalty on longer builds relative to O&M.
  let capexPV = 0;
  const capexPerYear = totalCapex / cy;
  for (let y = 0; y < cy; y++) {
    capexPV += pv(capexPerYear, y, r);
  }

  // Fixed O&M — $/kW-yr, escalates with inflation, starts at year cy+1
  let fixedOMPV = 0;
  for (let y = 1; y <= life; y++) {
    fixedOMPV += pv(n.fixedOM * Math.pow(1 + infl, y - 1), cy + y, r);
  }

  // Variable O&M — $/MWh × annual MWh/kW
  let varOMPV = 0;
  for (let y = 1; y <= life; y++) {
    varOMPV += pv(n.variableOM * annualMWhPerKW * Math.pow(1 + infl, y - 1), cy + y, r);
  }

  // Fuel — sum of cycle components, $/MWh × MWh
  const fuelPerMWh = n.mining + n.conversion + n.enrichment + n.fabrication + n.wasteDisposal;
  let fuelPV = 0;
  for (let y = 1; y <= life; y++) {
    fuelPV += pv(fuelPerMWh * annualMWhPerKW * Math.pow(1 + infl, y - 1), cy + y, r);
  }

  // Decommissioning — lump sum at end of operating life (cy + life)
  const decomPV = pv(decomPerKW, cy + life, r);

  // Externalities
  let extPV = 0;
  if (e) {
    const carbonCost = (e.nuclearCarbonIntensity / 1000) * e.carbonPrice; // $/MWh
    const totalExtPerMWh = carbonCost + e.nuclearWastePremium + e.nuclearAccidentRisk;
    for (let y = 1; y <= life; y++) {
      extPV += pv(totalExtPerMWh * annualMWhPerKW, cy + y, r);
    }
  }

  const breakdown: LCOEBreakdown = {
    capex: capexPV / energyPV,
    fixedOM: fixedOMPV / energyPV,
    variableOM: varOMPV / energyPV,
    fuel: fuelPV / energyPV,
    drilling: 0,
    decommissioning: decomPV / energyPV,
    makeupCapex: 0,
    externalities: extPV / energyPV,
    total: (capexPV + fixedOMPV + varOMPV + fuelPV + decomPV + extPV) / energyPV,
  };

  // Yearly cashflow for the timeline chart (undiscounted $/kW)
  const cashflow: YearlyCashflow[] = [];
  let cumCost = 0;
  let cumEnergy = 0;
  for (let y = 0; y < cy + life; y++) {
    const inConstruction = y < cy;
    const opYear = y - cy + 1;
    const capexNow = inConstruction ? capexPerYear : (y === cy + life - 1 ? decomPerKW : 0);
    const omNow = inConstruction ? 0 : (n.fixedOM + n.variableOM * annualMWhPerKW) * Math.pow(1 + infl, opYear - 1);
    const fuelNow = inConstruction ? 0 : fuelPerMWh * annualMWhPerKW * Math.pow(1 + infl, opYear - 1);
    const extNow = inConstruction || !e ? 0 :
      (((e.nuclearCarbonIntensity / 1000) * e.carbonPrice) + e.nuclearWastePremium + e.nuclearAccidentRisk) * annualMWhPerKW;
    const energy = inConstruction ? 0 : annualMWhPerKW;
    cumCost += capexNow + omNow + fuelNow + extNow;
    cumEnergy += energy;
    cashflow.push({
      year: y,
      capex: capexNow,
      om: omNow,
      fuel: fuelNow,
      externalities: extNow,
      energy,
      cumulativeLcoe: cumEnergy > 0 ? cumCost / cumEnergy : 0,
    });
  }

  return { breakdown, cashflow };
}

// ---------- geothermal ----------

export function computeGeothermalLCOE(
  g: GeothermalInputs,
  f: FinancialInputs,
  e?: ExternalityInputs,
): { breakdown: LCOEBreakdown; cashflow: YearlyCashflow[] } {
  const r = (f.discountRate / 100) * (e?.riskPremiumMultiplier ?? 1);
  const infl = f.inflationRate / 100;
  const life = g.economicLifeYears;

  // Drilling cost expressed per kW installed.
  // Adjust upward for reservoir success rate — failed wells are still paid for.
  const successAdj = Math.max(0.01, g.reservoirSuccessRate);
  const totalDrillingCostM = (g.drillingCostPerWell * g.wellsRequired) / successAdj;
  const drillingPerKW = (totalDrillingCostM * 1e6) / (g.netCapacityMW * 1000);

  const surfaceCapex = g.overnightCapex * (1 + g.contingency / 100);
  const totalCapex = surfaceCapex + drillingPerKW;

  // Construction assumed 3 yrs; simplified single-shot for geothermal.
  const cy = 3;
  const capexPerYear = totalCapex / cy;

  // Capacity factor degrades with resource decline unless makeup wells drilled
  const declineRate = g.resourceDeclineRate / 100;
  const baseAnnualMWhPerKW = 8.76 * g.capacityFactor;

  // Makeup wells: distributed evenly over life
  const makeupCostPerKW = ((g.drillingCostPerWell * g.makeupWells) / successAdj * 1e6)
                          / (g.netCapacityMW * 1000);
  const makeupInterval = g.makeupWells > 0 ? Math.floor(life / (g.makeupWells + 1)) : life + 1;

  // Present values
  let energyPV = 0;
  let capexPV = 0;
  let fixedOMPV = 0;
  let varOMPV = 0;
  let makeupPV = 0;
  let extPV = 0;

  // Construction spending in years 0..cy-1, commercial operation from year cy.
  for (let y = 0; y < cy; y++) capexPV += pv(capexPerYear, y, r);

  for (let y = 1; y <= life; y++) {
    // Compensate decline: each cycle between makeup drills resets output.
    const cycleYear = ((y - 1) % Math.max(1, makeupInterval));
    const capacityMult = Math.pow(1 - declineRate, cycleYear);
    const annual = baseAnnualMWhPerKW * capacityMult;

    // First operating year is (cy+1) years after y=0
    energyPV += pv(annual, cy + y, r);
    fixedOMPV += pv(g.fixedOM * Math.pow(1 + infl, y - 1), cy + y, r);
    varOMPV += pv(g.variableOM * annual * Math.pow(1 + infl, y - 1), cy + y, r);

    if (g.makeupWells > 0 && y % makeupInterval === 0 && y < life) {
      const makeupCostThisYear = (g.drillingCostPerWell / successAdj * 1e6) / (g.netCapacityMW * 1000);
      makeupPV += pv(makeupCostThisYear, cy + y, r);
    }

    if (e) {
      const carbonCost = (e.geothermalCarbonIntensity / 1000) * e.carbonPrice;
      const totalExtPerMWh = carbonCost + e.geothermalLandWater;
      extPV += pv(totalExtPerMWh * annual, cy + y, r);
    }
  }

  const breakdown: LCOEBreakdown = {
    capex: (surfaceCapex * (capexPV / totalCapex)) / energyPV,
    fixedOM: fixedOMPV / energyPV,
    variableOM: varOMPV / energyPV,
    fuel: 0,
    drilling: (drillingPerKW * (capexPV / totalCapex)) / energyPV,
    decommissioning: 0,
    makeupCapex: makeupPV / energyPV,
    externalities: extPV / energyPV,
    total: (capexPV + fixedOMPV + varOMPV + makeupPV + extPV) / energyPV,
  };

  // Yearly cashflow (undiscounted $/kW)
  const cashflow: YearlyCashflow[] = [];
  let cumCost = 0;
  let cumEnergy = 0;
  for (let y = 0; y < cy + life; y++) {
    const inConstruction = y < cy;
    const opYear = y - cy + 1;
    const cycleYear = inConstruction ? 0 : ((opYear - 1) % Math.max(1, makeupInterval));
    const annual = inConstruction ? 0 : baseAnnualMWhPerKW * Math.pow(1 - declineRate, cycleYear);
    const capexNow = inConstruction ? capexPerYear :
      (g.makeupWells > 0 && opYear % makeupInterval === 0 && opYear < life
        ? (g.drillingCostPerWell / successAdj * 1e6) / (g.netCapacityMW * 1000)
        : 0);
    const omNow = inConstruction ? 0 : (g.fixedOM + g.variableOM * annual) * Math.pow(1 + infl, opYear - 1);
    const extNow = inConstruction || !e ? 0 :
      (((e.geothermalCarbonIntensity / 1000) * e.carbonPrice) + e.geothermalLandWater) * annual;
    const energy = annual;
    cumCost += capexNow + omNow + extNow;
    cumEnergy += energy;
    cashflow.push({
      year: y,
      capex: capexNow,
      om: omNow,
      fuel: 0,
      externalities: extNow,
      energy,
      cumulativeLcoe: cumEnergy > 0 ? cumCost / cumEnergy : 0,
    });
  }

  // Note: we split total by proportion above for capex/drilling split;
  // makeupCapex is truly discounted separately.
  void makeupCostPerKW;
  return { breakdown, cashflow };
}

// ---------- sensitivity ----------

export function sensitivityByDiscountRate(
  nuclear: NuclearInputs,
  geo: GeothermalInputs,
  financial: FinancialInputs,
  externalities: ExternalityInputs | undefined,
  min = 2, max = 15, step = 0.5,
): { rate: number; nuclear: number; geothermal: number; nuclearAllIn: number; geoAllIn: number }[] {
  const out: { rate: number; nuclear: number; geothermal: number; nuclearAllIn: number; geoAllIn: number }[] = [];
  for (let r = min; r <= max + 1e-9; r += step) {
    const f: FinancialInputs = { ...financial, discountRate: r };
    const n = computeNuclearLCOE(nuclear, f).breakdown.total;
    const g = computeGeothermalLCOE(geo, f).breakdown.total;
    const nAll = externalities ? computeNuclearLCOE(nuclear, f, externalities).breakdown.total : n;
    const gAll = externalities ? computeGeothermalLCOE(geo, f, externalities).breakdown.total : g;
    out.push({ rate: r, nuclear: n, geothermal: g, nuclearAllIn: nAll, geoAllIn: gAll });
  }
  return out;
}

// ---------- defaults (industry midpoints, 2024-2025) ----------

export const DEFAULT_NUCLEAR: NuclearInputs = {
  overnightCapex: 7000,       // Lazard v17 / EIA range mid
  constructionYears: 7,
  contingency: 15,
  fixedOM: 130,               // $/kW-yr
  variableOM: 2.5,            // $/MWh
  fuelCost: 8.5,
  mining: 1.5,
  conversion: 0.6,
  enrichment: 3.2,
  fabrication: 1.2,
  wasteDisposal: 2.0,         // includes NWF fee ~1 mill/kWh
  decommissioning: 800,       // $/kW sinking fund
  capacityFactor: 0.92,
  economicLifeYears: 30,      // per user request; industry uses 40-60
  netCapacityMW: 1100,
};

export const DEFAULT_GEOTHERMAL: GeothermalInputs = {
  overnightCapex: 3500,        // surface plant
  drillingCostPerWell: 8,      // $M per well (EGS mid)
  wellsRequired: 12,           // prod + injection
  capacityPerWellMW: 4.2,      // MW / well (12 wells → ~50 MW plant)
  reservoirSuccessRate: 0.75,
  contingency: 20,
  fixedOM: 140,
  variableOM: 3.0,
  makeupWells: 4,              // over 30 yr life
  capacityFactor: 0.90,
  resourceDeclineRate: 2.5,    // %/yr
  economicLifeYears: 30,
  netCapacityMW: 50.4,          // = wellsRequired * capacityPerWellMW
};

export const DEFAULT_FINANCIAL: FinancialInputs = {
  discountRate: 7,
  inflationRate: 2.5,
};

export const DEFAULT_EXTERNALITIES: ExternalityInputs = {
  carbonPrice: 50,            // $/tCO2
  nuclearCarbonIntensity: 12, // gCO2/kWh (IPCC AR6 median)
  geothermalCarbonIntensity: 38, // gCO2/kWh (higher — degassing at wellhead)
  nuclearWastePremium: 3,     // $/MWh
  geothermalLandWater: 1.5,   // $/MWh
  nuclearAccidentRisk: 2,     // $/MWh (Sovacool et al. tail-risk estimates vary widely)
  riskPremiumMultiplier: 1.0,
};
