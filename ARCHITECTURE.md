# Architecture

This document describes the current implementation. It follows ADR-001 through ADR-014 in [`docs/DECISIONS.md`](./docs/DECISIONS.md).

## Source tree

There is no `public/` directory. The entry point is [`index.html`](./index.html) → [`src/main.tsx`](./src/main.tsx).

```text
.
├── index.html
├── src/
│   ├── main.tsx                 # createMockFleetApp, FleetAppProvider, StrictMode, Router
│   ├── vite-env.d.ts            # public map config + development diagnostics types
│   ├── app/
│   │   ├── App.tsx              # routes: /, /fleet, /insights, /operations, *
│   │   ├── AppLayout.tsx        # skip link, Header, utility bar, main, FleetRuntime
│   │   ├── ErrorBoundary.tsx
│   │   ├── FleetRuntime.tsx     # reference-counted mount from the provided FleetApp
│   │   └── createMockFleetApp.ts  # default mock repository + demo/pause capabilities
│   ├── components/
│   │   ├── Header.tsx           # Fleet / Insights / Operations
│   │   ├── ConnectionStatus.tsx
│   │   ├── GlobalNoticeRegion.tsx
│   │   └── transportPresentation.ts
│   ├── domain/                  # shared contracts, reducer, invariants, command/operations rules
│   ├── simulation/              # seed, PRNG, scenario, command physics
│   ├── repositories/            # FleetRepository + MockFleetRepository
│   ├── store/                   # Zustand factories, createFleetApp, FleetAppProvider, selectors
│   ├── presentation/formatters.ts  # Asia/Seoul datetime, speed, battery
│   ├── pages/                   # FleetPage, InsightsPage, OperationsPage, NotFoundPage
│   ├── features/
│   │   ├── map/                 # MapLibre adapter, layers, legend
│   │   ├── fleet/               # FleetMonitor dashboard composition
│   │   ├── vehicles/            # KPIs, filters, table, badges, detail
│   │   ├── demo/                # MockDemoControls
│   │   ├── alerts/              # live banners, history, queries
│   │   ├── analytics/           # Recharts view model + charts
│   │   ├── commands/            # panel, confirmation dialog
│   │   └── operations/          # maintenance schedule
│   ├── styles/                  # tokens.css, global.css
│   └── test/                    # Vitest setup, MapLibre stub, vehicle factory
├── tests/e2e/                   # Playwright specs
├── scripts/                     # docs:check
└── docs/                        # ADRs
```

`src/pages/PagePlaceholder.tsx` is unused. Feature UI must not import `src/simulation/fleetScenario.ts`.

Component responsibilities:

| Module | Role |
|---|---|
| `App` | Route table only |
| `AppLayout` | Shell landmarks, `FleetRuntime`, connection status with pause/resume when capable, live alert region |
| `FleetPage` / `FleetMonitor` | Compact KPI + optional mock demo → map → list/detail/commands |
| `FleetMap` + `createFleetMapView` | MapLibre instance, sources, clicks, popups, camera |
| `InsightsPage` | `FleetCharts` (time range, selected-vehicle overlay, per-vehicle battery) + `AlertHistory` |
| `OperationsPage` | `OperationsSchedule` |
| `createFleetApp` / `createMockFleetApp` | Composition root. Store factories stay adapter-agnostic. `main.tsx` provides one mock app. |

Dependency direction: `pages` → `features` → `store` / `domain` / `presentation`. `store` → `repositories` (types) → `simulation` + `domain`. `createMockFleetApp` is the only production path that constructs `MockFleetRepository`. Feature UI still does not import it.

## Data flow

```mermaid
flowchart LR
  seed["seed + clock"] --> scenario["createFleetScenario"]
  scenario --> repo["MockFleetRepository"]
  repo -->|"FleetEventBatch"| runtime["createFleetRuntime"]
  runtime --> reducer["applyFleetEventBatch"]
  reducer --> domain["Zustand domain"]
  domain --> selectors["cached selectors"]
  selectors --> ui["fleet / insights / operations"]
  ui -->|"selectVehicle"| uislice["Zustand ui"]
  ui -->|"sendCommand / updateOperation / triggerScenario"| repo
```

1. `createFleetScenario({ seed, now, random })` creates 12 vehicles, trails, initial alerts, one analytics sample, 12 maintenance rows, and empty commands.
2. `MockFleetRepository` owns that snapshot, the PRNG, the pending command queue, and the interval.
3. `createFleetApp({ repository, scenarioController?, capabilities? })` builds the Zustand store and runtime. `createMockFleetApp` passes the mock as the scenario controller and sets `capabilities.demo` / `capabilities.pauseSimulation`. The store holds `domain`, `transport` (`stopped` \| `connecting` \| `live` \| `paused` \| `error`), `ui`, and those capabilities.
4. `createFleetRuntime` on the first `mount()` sets `transport=connecting`, `subscribe(applyBatch)`, `start()`, then `transport=live`. Each batch is `applyFleetEventBatch` plus cleanup of acknowledgement IDs for evicted alerts.
5. `FleetAppProvider` supplies that app. Views read with `useFleetStore(selector)`. Selection and acknowledgement update `ui` only. Acknowledged alert ids are excluded from the live banner. `sendCommand` / `updateOperation` / `triggerScenario` / pause / resume call the repository, and domain changes come back as batches. `FleetPage` passes `onTriggerScenario` only when `capabilities.demo` is true.

UI filters (vehicle, alert, and operations queries) are feature React state, not Zustand.

## Live processing

- Default interval: 1000ms (`DEFAULT_INTERVAL_MS`). `setIntervalMs` stops and restarts a single handle; it does not add a second timer.
- `start` / `stop` / unsubscribe are idempotent. `subscribe` returns a function that deletes that listener once.
- `FleetRuntime` reads the composed runtime from `FleetAppProvider` and reference-counts React mounts. StrictMode double-mount keeps one interval and one listener until the last cleanup. `import.meta.hot.dispose` in `main.tsx` calls `runtime.dispose()`.
- Pause is a mock-clock capability (`capabilities.pauseSimulation`). When enabled: `repository.stop()`; listeners stay; `transport.status='paused'`; the last snapshot and `lastBatchAt` remain; commands and operations changes are disabled in the UI unless `live`. `applyBatch` does not overwrite paused with `live`; it only updates `lastBatchAt`. Resume: `connecting` → `start()` → `live`, or `error` on throw. Pause/resume controls sit in `ConnectionStatus` only when the capability is on. A non-mock `createFleetApp({ repository })` leaves demo controls and pause off.
- Tick: online vehicles emit `vehicle-updated` (`cause: 'tick'`) and one `analytics-sampled`. Offline vehicles are omitted from that tick. Scenario transitions emit `vehicle-updated` (`cause: 'scenario'`), `vehicle-health-changed`, and `alert-raised` in one batch.
- Offline rules: idle, speed 0, communication `offline`, sensors `unavailable`, stale `lastUpdatedAt` / position until an explicit trigger.
- Caps in `src/domain/invariants.ts` and `fleetReducer.ts`: trail 60, alerts 100, analytics 120 (each sample includes per-vehicle battery/speed), commands 50. Commands use a separate pending map so history eviction cannot drop an in-flight result.
- Development-only `window.__fleetDiagnostics` is installed by `installFleetAppDiagnostics` from the composed app. Production builds do not define it.
- Development-only `window.__fleetMapDiagnostics` exposes rendered marker points and camera movement for Playwright. `FleetMap` removes it on unmount.
- There is no WebSocket reconnect loop. Mock `error` transport is a start/resume exception, not a dropped socket.

## Map and selection sync

Single selection field: `ui.selectedVehicleId`.

Writers: map layer clicks (`fleet-vehicle-markers` and heading chevron `fleet-vehicle-headings`), vehicle table (click / Arrow / Enter / Space), mock demo `onSelectTarget`, live banner **View vehicle**, alert history rows, insights chart vehicle select, operations rows. Closing a popup clears selection.

Readers: selected marker icon, popup, `VehicleList` highlight, `VehicleDetailPanel`, selected-trail GeoJSON, insights chart overlay, operations fallback (`selectedItemId` else `selectedVehicleId` else first visible row).

The map always draws `orderedVehicles` (all 12, sorted by id). List filters do not hide markers. A selection hidden by a filter keeps the marker and detail and shows a reset notice.

Sources `fleet-vehicles` and `fleet-vehicle-trail` are created once; ticks use `setData`. Health symbol layers do not rotate; only the heading chevron rotates by `headingDegrees`. The initial camera fit is gated on both `styleReady` and a non-empty vehicle snapshot, so either arrival order works. Explicit **Fit to fleet** / **View selected vehicle** refit later. Style failure swaps styles with `{ diff: false }` to avoid MapLibre's incomplete-style diff warning and keep vehicle layers after `style.load`.

Playwright serves a local background-only default style, rejects unexpected external requests, and queries MapLibre’s rendered feature points before marker clicks. A separate test forces the default style to return 503, stubs Carto tiles in-process, and verifies fallback copy, 12 markers, popups, and selection without the public network.

## Command state transitions

```mermaid
stateDiagram-v2
  [*] --> queued: sendCommand
  queued --> sent: next tick
  sent --> succeeded: online, not timed out
  sent --> failed: offline or 3 ticks after sent
```

- Catalog: `emergency-stop` and `return-to-base` are `high`; `reroute` is `low` (`src/domain/commands.ts`).
- UI: high-risk opens `ConfirmCommandDialog` and does not call the repository until **Execute**. **Cancel** is focused first. Low-risk `reroute` calls `sendCommand` immediately.
- Repository: a second in-flight command per vehicle is rejected. Offline is queued as scheduled `failed`; others as scheduled `succeeded`. First tick after enqueue: `queued` → `sent`. After that: success applies `applySuccessfulCommand` (emergency stop hold/speed 0; return to base sets heading toward the depot, then arrival · `charging` hold · recharge · resume patrol; reroute clears the hold). Failure does not change telemetry and raises `command-failed`. Timeout: `COMMAND_TIMEOUT_TICKS = 3` after `sent`.
- UI copy: Queued / Sent · awaiting result / Succeeded / Failed. The panel also lists that vehicle's command history newest first. Disabled while in flight or `transportStatus !== 'live'`.

Operations transitions are a separate table in `src/domain/operations.ts` (`scheduled` → `in-progress`/`blocked`/`completed`, and so on) with overlap checks on the same `vehicleId`.

## Decisions and trade-offs

| Topic | Choice | Cost |
|---|---|---|
| Three routes | Operations stay on `/fleet`; history/charts and maintenance each have a home | Extra navigation in a demo |
| One mock domain | No contradictory fixtures | The adapter must be the only write path |
| Health ≠ motion | Filters and KPIs are unambiguous | Two summary families to explain |
| Bounded history | Long runs do not doc memory | Oldest alerts/commands drop and UI acknowledgements are cleaned up |
| Keyless MapLibre | Local start without a token | Public-tile outages; large bundle |
| GeoJSON `setData` | Less flicker than recreating HTML Markers | Vitest must stub MapLibre |
| Deterministic E2E map style | Reproducible canvas/network assertions; explicit fallback tests | Public-provider rendering still needs a manual browser check |
| Confirmation dialog instead of `window.confirm` | Named vehicle/impact, focus trap, testable | Extra UI in a dense 1280×720 panel |
| 2-tick command results | Operators see queued/sent | A rushed demo looks idle for about 2 seconds |
| Deterministic command failure | Offline + forced trigger only; random send failure removed | No random send flakes |
| Maintenance-only operations | One demo axis | Charge/dispatch types exist on the model but are not seeded |
| Pause keeps the snapshot | Looks like paused transport, not empty data | Mutations must be disabled explicitly; pause is a mock capability |
| `createFleetApp` composition | Swap or hide the mock without editing store factories | `main.tsx` still chooses the default mock app |
| Minimum 1024px | Honest desktop scope | No mobile layout |
| Heavy libraries installed late | Early lockfile stayed small | Needed ADRs for timing ([ADR-007](./docs/DECISIONS.md)) |

Rejected alternatives are listed per ADR in [`docs/DECISIONS.md`](./docs/DECISIONS.md).

## Replacing the live adapter

Keep:

- `src/domain/*` types, reducer, invariants
- Zustand store shape and selectors
- Feature views

Replace:

- Swap `MockFleetRepository` for a `FleetRepository` implementation in `src/repositories/FleetRepository.ts`: `getSnapshot`, `subscribe`, `start`, `stop`, `isRunning`, `getIntervalMs` / `setIntervalMs`, `sendCommand`, `updateOperation`.
- Construction in `src/main.tsx` via `createFleetApp({ repository })` instead of `createMockFleetApp()`. Keep `createFleetStore` / `createFleetRuntime` as-is. `FleetScenarioController` (`triggerScenario`, `advanceOneTick`) is mock-only; omit `scenarioController` and leave `capabilities.demo` / `capabilities.pauseSimulation` false so `MockDemoControls` and pause/resume are not mounted.
- Clock/scheduler injection stays a test concern. A WebSocket client uses network events instead of `setInterval`.
- Map style URLs stay public `VITE_*` config. A real backend must not require secrets in those variables.

A realistic swap maps server messages to `FleetEventBatch` (`vehicle-updated`, `vehicle-health-changed`, `alert-raised`, `analytics-sampled`, `command-status-changed`, `operations-item-updated`) and applies them through the same reducer so KPIs, map, list, alerts, charts, commands, and operations stay consistent.
