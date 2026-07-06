# LCOE Comparator — Geothermal vs. Nuclear

Interactive levelized cost of electricity calculator comparing geothermal (EGS) and nuclear power generation over a 30-year plant life. Adjust nuclear fuel-cycle costs, geothermal drilling and reservoir risk, discount rates, and externalities — every knob updates the calculation live.

## Features

- **Component breakdown** — CAPEX, drilling, O&M, fuel cycle, decommissioning, makeup wells
- **Discount-rate sensitivity** — LCOE curves from 2% – 15% WACC with automatic crossover detection
- **All-in view** — carbon shadow price, waste premium, accident tail-risk, land/water/seismicity, and a risk-premium multiplier
- **30-year timeline** — cumulative levelized cost and annual cash outflow visualizations

All calculations are transparent — see `client/src/lib/lcoe.ts`.

## Stack

- Vite + React + TypeScript
- Tailwind CSS + shadcn/ui
- Recharts for visualizations

## Local development

```bash
npm install
npm run dev
```

The dev server runs on port 5000.

## Build

```bash
npm run build
```

Static output is written to `dist/public/`.

## Deploy

The site is a fully static SPA — no backend calls at runtime — so any static host works. Vercel is configured via `vercel.json` at the repo root.

## Data sources for default values

Defaults draw from Lazard v17, EIA AEO 2024, IEA/OECD NEA "Projected Costs of Generating Electricity", IPCC AR6 lifecycle-emissions medians, Fervo Energy & Utah FORGE reported well costs, and Sovacool et al. tail-risk estimates. See the in-app methodology accordion for details.

## License

MIT
