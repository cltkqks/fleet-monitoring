# Fleet Monitoring

A desktop **fleet operations console**: live map, KPIs, alerts, charts, simulated vehicle commands, and a maintenance schedule. One seeded mock engine drives every screen. There is no backend and all data is simulated locally.

The running UI is English. Times use Asia/Seoul.

## This project

One fixed-seed mock engine supplies 12 virtual vehicles in a virtual `Haedam` test district.

- `/fleet` — KPIs, a live MapLibre map, a searchable list, shared selection, telemetry detail, live alerts, and simulated commands
- `/insights` — alert history and Recharts time series from the same events
- `/operations` — a maintenance schedule keyed to the same vehicle IDs

Structure and data flow are in [`ARCHITECTURE.md`](./ARCHITECTURE.md). Adopted decisions are in [`docs/DECISIONS.md`](./docs/DECISIONS.md).

## Prerequisites

- Node.js `24.18.1` ([`.nvmrc`](./.nvmrc); `package.json` engines: `>=24.18.1 <25`)
- npm `11.16.0` or a compatible version (`package.json` engines: `>=11.16.0 <12`)
- A desktop browser with WebGL for the map
- The first map load of the default OpenFreeMap Positron style `https://tiles.openfreemap.org/styles/positron` needs a network. If the style or tiles fail, the app falls back to Carto raster (`https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png`), then to a background-only style. Vehicle markers remain. Do not put secrets in `VITE_*`. Vite exposes them to the browser.

## Local run

A `.env` file is not required.

```sh
nvm use
npm ci
npm run dev
```

Vite 8 has no `server.port` in [`vite.config.ts`](./vite.config.ts), so the URL is `http://localhost:5173/`. `/` redirects to `/fleet`. `/insights` and `/operations` are also present. Unknown paths render a 404.

Optional: copy [`.env.example`](./.env.example) to `.env` and set `VITE_MAP_STYLE_URL` or `VITE_MAP_TILE_URL` to another **public, keyless** style or raster template. Leave both empty to keep OpenFreeMap.

`npm ci` needs registry access. Playwright uses `npm run dev -- --host 127.0.0.1 --port 4173` at `http://127.0.0.1:4173`, separate from the default development URL.

## Verification

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
npm run verify
npm run docs:check
```

`verify` runs lint, typecheck, Vitest, the production build, and Playwright in that order. `docs:check` inspects README/architecture headings, package scripts, local Markdown links.

| Script | Command | Role |
|---|---|---|
| `npm run lint` | `eslint .` | ESLint flat config |
| `npm run typecheck` | `tsc -b --pretty false` | Strict TypeScript project build |
| `npm run test` | `vitest run` | Unit/integration tests (JSDOM; `maplibre-gl` is stubbed) |
| `npm run build` | `tsc -b && vite build` | Production bundle |
| `npm run test:e2e` | `playwright test` | Chromium; starts Vite on port 4173 and serves an in-process deterministic map style |
| `npm run docs:check` | `node scripts/check-docs.mjs` | Document headings and links |

If Playwright Chromium is missing, install it once (`npx playwright install chromium`). Vitest cannot host WebGL.

## Tech stack

| Library | Pinned version | Why | Unused alternatives |
|---|---|---|---|
| React | `19.2.8` | Three routes and one store-backed shell | A meta-framework would add server/deploy scope this client-only prototype does not need ([ADR-007](./docs/DECISIONS.md)) |
| TypeScript | `6.0.3` | Strict types for domain, adapters, and UI | TypeScript 7 was rejected because `typescript-eslint` `8.68.0` then declared support only through 6.0.x |
| Vite | `8.2.2` | Dev server and production bundler | — |
| React Router DOM | `7.18.3` | `/fleet`, `/insights`, `/operations`, `/` redirect, 404 | One giant page overcrowds operations; a route per widget slows navigation ([ADR-002](./docs/DECISIONS.md), [ADR-013](./docs/DECISIONS.md)) |
| Zustand | `5.0.15` | Domain / transport / UI slices with narrow selectors | Redux Toolkit is heavier for this in-memory simulator ([ADR-001](./docs/DECISIONS.md)) |
| MapLibre GL JS | `6.6.0` | Keyless vector map, GeoJSON `setData` updates | Mapbox needs a token; `react-map-gl` makes the map adapter harder to mock, so it was skipped ([ADR-009](./docs/DECISIONS.md)) |
| Recharts | `3.10.1` | Line and bar charts on `/insights` | Chart-only fixtures were rejected ([ADR-011](./docs/DECISIONS.md)) |
| react-is | `19.2.8` | Recharts peer | Installed only with the charts |
| CSS custom properties + CSS Modules | — | Tokens and per-component CSS without a second style language | Tailwind was deferred ([ADR-007](./docs/DECISIONS.md)) |
| Vitest + React Testing Library + JSDOM | `4.1.11` / `16.3.3` / `30.0.1` | Domain, reducer, and feature tests | Driving a real MapLibre inside Vitest is impossible without WebGL |
| Playwright | `1.62.1` | Routes, map, monitor, insights, commands, operations, integrated flows | Cypress would duplicate this ([ADR-001](./docs/DECISIONS.md)) |
| npm | engines `>=11.16.0 <12` | `npm ci` installs from the lockfile only | — |

MapLibre, Zustand, and Recharts were installed only in the increment that first used each feature.

## Features

- **Map.** `/fleet` mounts MapLibre through `createFleetMapView`. The default style is OpenFreeMap Positron. Style/tile errors degrade to Carto raster, then to a background. All 12 vehicles render from GeoJSON source `fleet-vehicles`, and ticks call `setData`. Health is distinguished by axis-aligned color, canvas shape, legend text, and accessibility labels (`Normal` circle, `Warning` triangle, `Critical` diamond, `Offline` ring). Heading is a chevron layer on the same source (`fleet-vehicle-headings`) that rotates only by `headingDegrees`. Marker clicks, the list, keyboard, popups, and detail share `ui.selectedVehicleId`. The selected trail uses source `fleet-vehicle-trail` (max 60 points). Invalid WGS84 points are omitted. The initial camera fit waits for both the loaded style and the first vehicle snapshot. Later fits happen only from **Fit to fleet** / **View selected vehicle**.
- **Operations.** The `Fleet status` KPI strip uses `selectFleetSummary`. Health and motion are independent, and each family sums to 12. The table lists ID, name, health, speed, battery, and last update in Asia/Seoul. Status filters and ID/name search combine locally. The map keeps showing the full fleet. If the selected row is hidden by a filter, selection is kept and a notice is shown. Ticks refresh rows without a page reload. Offline rows stay stale and do not blink. Detail shows battery, speed, communication, LiDAR, cameras, positioning, coordinates, heading, and last update.
- **Alerts.** New `alert.id` values after mount appear once in the utility-bar live region (queue cap 5). Snapshot alerts do not toast. Priority is `Info` / `Warning` / `Critical` with both a symbol and text. `/insights` history lists time, vehicle, category, priority, and message. Filters combine priority, category, acknowledgement, and text. Acknowledgement is UI-slice state only; acknowledged ids drop off the live banner, and banner Dismiss writes the same slice. Selecting a live or history alert writes `selectedVehicleId` and opens `/fleet`.
- **Analytics.** `/insights` charts use `selectAnalytics`. Each sample includes fleet averages and per-vehicle battery/speed. Default window is 120 seconds with a display cap of 60 samples; the operator can switch to 30 seconds or all retained samples (cap 120). Line charts: fleet-average battery (%) and speed (km/h), plus an overlay for `ui.selectedVehicleId`. Bar charts: battery by vehicle from the latest sample, and latest health counts. Animation is off. Offline vehicles are excluded from averages; health counts stay independent. Empty/loading/paused copy is explicit.
- **Commands.** The detail panel **Remote commands · simulation** offers Emergency stop, Return to base (high risk), and Reroute (low risk). High-risk commands open **Confirm high-risk mock command**. Default focus is **Cancel**, and Escape / Cancel / Execute are supported. Code status is `queued` → `sent` → `succeeded`/`failed`; the UI shows Queued → Sent · awaiting result → Succeeded/Failed, plus a newest-first command history for the selected vehicle. Duplicate in-flight sends are rejected. Offline vehicles fail. A `sent` command times out after 3 ticks. A successful emergency stop sets `commandHold: 'stopped'`, speed 0, idle, and a `command-applied` alert. A successful return to base uses a `returning` hold, time-compresses toward the depot (district center), then a `charging` hold to recharge before resuming patrol. Patrol battery drain is proportional only to distance traveled. Buttons are disabled while a command is in flight or transport is not `live`.
- **Operations schedule.** `/operations` is the maintenance schedule. Twelve items, one per vehicle, kind `maintenance`. Filter, search, detail, and adapter-backed status changes (`Scheduled` / `In progress` / `Blocked` / `Completed`) use overlap/date guards. Selecting a row writes `ui.selectedVehicleId`.
- **Demo and pause.** **Demo only · Mock** on `/fleet` targets `vehicle-01`: **1 Prepare normal**, **2 Switch to warning**, **3 Critical + alert**, optional **Force offline**, **4 Open alerts & charts**. **Pause live** / **Resume live** sit next to connection status in the utility bar on every route. Pause stops the interval, keeps the last snapshot, marks the screen as paused, and disables mutating commands until resume.

## Mock data

The only source: [`src/simulation/fleetScenario.ts`](./src/simulation/fleetScenario.ts) through [`MockFleetRepository`](./src/repositories/MockFleetRepository.ts). Feature UI does not import the scenario module. Seed `fleet-monitoring-session-03`, tick interval 1000ms, injectable clock/scheduler.

Service area `haedam-test-district` / `Haedam autonomous driving test district`, bounds south 37.37, north 37.45, west 127.06, east 127.16.

Initial health by index (vehicle-01 … vehicle-12): normal, normal, warning, normal, critical, normal, offline, normal, warning, normal, offline, normal (7 / 2 / 1 / 2). Display names are `Haedam 01` … `Haedam 12`. Offline vehicles are idle, speed 0, sensors `unavailable`, and do not emit later `vehicle-updated` ticks.

Caps: 60 trail positions per vehicle, 100 alerts, 120 analytics samples (each with a per-vehicle battery/speed snapshot), 50 commands, 5 live banners, 60 chart samples inside the default 120-second display window.

Scenario / seed usage:

- Production runtime uses `createMockFleetApp()` (`new MockFleetRepository()` with the default seed and `Date.now()`), provided from `src/main.tsx`.
- Tests pass `seed`, `clock`, and `scheduler` (`src/simulation/fleetScenario.test.ts`, `src/repositories/MockFleetRepository.test.ts`).
- Demo triggers call `FleetScenarioController.triggerScenario` (`normal`, `warning`, `critical-alert`, `offline`, `command-success`, `command-failure`).

Types live in [`src/domain/fleet.ts`](./src/domain/fleet.ts). Example shapes (live-seed coordinates are PRNG jitter around vehicle-01's grid origin `37.382, 127.075`, not hardcoded):

```ts
{
  id: 'vehicle-01',
  displayName: 'Haedam 01',
  health: 'normal',
  motion: 'moving',
  position: { latitude: 37.382, longitude: 127.075, headingDegrees: 0, sampledAt: 0 },
  telemetry: { speedKph: 40, batteryPercent: 80, communication: 'online', sampledAt: 0 },
  sensors: { lidar: 'healthy', cameras: 'healthy', positioning: 'healthy', checkedAt: 0 },
  commandHold: 'none',
  lastUpdatedAt: 0
}
```

```ts
{
  id: 'batch-1',
  occurredAt: 0,
  events: [
    { id: 'event-1', type: 'vehicle-updated', cause: 'tick', occurredAt: 0, vehicle: { /* Vehicle */ } },
    { id: 'event-2', type: 'alert-raised', occurredAt: 0, alert: {
      id: 'alert-1', vehicleId: 'vehicle-01', priority: 'critical',
      code: 'health-critical', message: 'Haedam 01 has a fault that needs immediate review.', occurredAt: 0
    } },
    { id: 'event-3', type: 'analytics-sampled', occurredAt: 0, sample: {
      id: 'analytics-1', recordedAt: 0, vehicleCount: 12, onlineVehicleCount: 10,
      averageBatteryPercent: 70, averageSpeedKph: 30,
      healthCounts: { normal: 7, warning: 2, critical: 1, offline: 2 }
    } }
  ]
}
```

```ts
{
  id: 'operation-01',
  vehicleId: 'vehicle-01',
  kind: 'maintenance',
  status: 'scheduled',
  title: 'LiDAR scheduled inspection',
  scheduledFor: 0,
  endsAt: 3_600_000,
  updatedAt: 0
}
```

Reproduce a snapshot: `createFleetScenario({ seed: 'fleet-monitoring-session-03', now })` with the same `now` and a new `SeededRandom` for that seed.

## Limits and next steps

- No real WebSocket, HTTP API, auth, or command/operations backend. The swap boundary is `createFleetApp({ repository })` plus `FleetRepository` ([ARCHITECTURE.md](./ARCHITECTURE.md)).
- There is no `public/` static-asset directory. App entry is [`index.html`](./index.html) and `src/`.
- `src/pages/PagePlaceholder.tsx` is unused leftover from the initial shell.
- Viewports verified: 1440×900, 1280×720, 1024×900. Widths under 1024px are out of scope. At 1024px the main workspace scrolls internally.
- Map tiles depend on a public host. A long session without tiles is less convincing, but markers still interact on the fallback. The public OpenFreeMap style can emit an upstream `highway-shield` filter warning. Deterministic Playwright coverage does not depend on that provider.
- The production JS chunk exceeds 500kB (MapLibre + Recharts). There is no code splitting.
- Mock commands need 2 simulation ticks (~2 seconds) to leave `queued`/`sent`.
- There is no profiler-based frame-time budget.

Possible next steps: replace `MockFleetRepository` by passing a different adapter to `createFleetApp`, split map/chart chunks, delete `PagePlaceholder`, add a profiler-based frame-time budget.

## Demo

1. `npm run dev` → `http://localhost:5173/fleet` at width ≥1024px. Open a network for tiles if you can.
2. Point to **Fleet status** (12 vehicles, four health counts) and the map.
3. **Demo only · Mock**: **1 Prepare normal** → **2 Switch to warning** → **3 Critical + alert**. Check Haedam 01's KPI, marker, row, detail, and live banner.
4. **4 Open alerts & charts**. The latest alert and health bar share `vehicle-01` / Critical.
5. Navigation **Operations**. Shared selection is still `vehicle-01`. Return to **Fleet**.
6. **Emergency stop** → dialog **Execute** → wait about 2 seconds → Succeeded, `0.0 km/h`, live `Command applied`.
7. Optional: **Pause live** / **Resume live** in the utility bar. Resume remains available on Insights and Operations.

Do not present the mock panel as a product control. If tiles fail, continue with markers on the fallback basemap.
