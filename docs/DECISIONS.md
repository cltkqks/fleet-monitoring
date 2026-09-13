# Architecture Decision Records

This file records adopted architecture and scope decisions. Changing an adopted decision requires adding a superseding ADR before implementation.

## ADR-001: Frontend stack

- Status: accepted
- Date: 2026-08-29
- Context: Local start must take a few minutes, and a desktop browser must be able to show a live operations loop.
- Decision: Use React, TypeScript, Vite, MapLibre GL JS, Zustand, React Router, Recharts, CSS Modules, Vitest with React Testing Library, Playwright, and npm.
- Alternatives: Mapbox GL JS offers a managed ecosystem but adds tokens and vendor constraints. Redux Toolkit is explicit but heavier for this limited client simulator. Tailwind composes quickly but adds another style abstraction. Cypress is approachable but duplicates capabilities Playwright already covers.
- Consequences: The stack is familiar and testable. Map-tile availability and configuration remain an operational risk, so they must stay behind environment config with readable failure states.

## ADR-002: Three-screen product scope

- Status: accepted
- Date: 2026-08-29
- Context: Operations, analytics, and maintenance on one screen become too dense.
- Decision: Create three routes. `/fleet` is summary, live map, vehicle list, vehicle detail, commands, and the live alert feed. `/insights` is alert history and fleet charts. `/operations` is the maintenance schedule. The default route redirects to `/fleet`.
- Alternatives: One dashboard reduces navigation but raises density. A route per feature increases isolation but slows the demo and adds shell work.
- Consequences: The main operations loop is visible on one screen, and analytics and operations have clear homes. Route-level smoke tests are required.

## ADR-003: Single deterministic mock domain and live boundary

- Status: accepted
- Date: 2026-08-29
- Context: Map, list, detail, alerts, charts, commands, and operations must not show contradictory mock values.
- Decision: A seeded scenario is the only source of mock truth. It initializes domain entities and is consumed only through `FleetRepository`. The in-memory adapter emits typed domain events on a controllable clock, and UI code does not import raw fixture objects directly.
- Alternatives: Per-feature fixtures are faster at first but drift. A mock HTTP/WebSocket server is more realistic but adds setup and failure modes this prototype does not need.
- Consequences: The adapter can later be swapped for WebSocket or polling without rewriting views. A deterministic seed and injectable clock keep tests stable.

## ADR-004: Fleet size, state model, and bounded telemetry

- Status: accepted
- Date: 2026-08-29
- Context: Concurrent motion and anomalies must feel operational, and memory must not grow unbounded on long runs.
- Decision: Simulate 12 vehicles. Four health states: `normal`, `warning`, `critical`, `offline`. Motion is a separate `moving` or `idle` field. Per-vehicle trail points are kept in a bounded queue of at most 60. Recent telemetry and alert history are also capped.
- Alternatives: A smaller fleet is easier but weakens filter and summary behavior. Infinite trails are simpler but doc memory on long runs. Combining motion and health makes filters ambiguous.
- Consequences: Status color, icon, label, and accessibility text must share one mapping. Offline vehicles do not move. Critical state supports high-priority alerts and high-risk command scenarios.

## ADR-005: Cross-feature data connection rules

- Status: accepted
- Date: 2026-08-29
- Context: A different mock per screen breaks the operator story.
- Decision:
  - A telemetry event updates the vehicle entity, summary selector, map marker, list row, detail panel, and bounded trail in one store transaction.
  - Threshold evaluation of the same telemetry raises an alert record, and the live screen and searchable history read the same alert collection.
  - Charts aggregate retained telemetry or alert records; they do not own chart-only fixtures.
  - Commands are created against a `vehicleId`, pass through `queued`, `sent`, `succeeded`, `failed`, and can cause simulator events. High-risk commands need an explicit confirmation step.
  - Operations records reference existing vehicle IDs. Interactions can select a vehicle or change an operations record through the adapter, not disconnected local state.
- Alternatives: Independent UI demos are faster but violate data consistency and make end-to-end tests superficial.
- Consequences: Zustand selectors must stay narrow, event application must stay centralized, and referential integrity needs unit tests.

## ADR-006: Verification strategy

- Status: accepted
- Date: 2026-08-29
- Context: A live map, shared state, command confirmation, and responsive desktop layout are hard to prove with only one test layer.
- Decision: Use unit tests for domain transitions/selectors/caps, integration tests for user-facing feature combinations, Playwright for core routes and workflows, and explicit manual checks for visual map motion and responsive layout.
- Alternatives: End-to-end-only coverage is slow and brittle. Unit-only coverage does not prove route and interaction behavior.
- Consequences: Run lint, typecheck, Vitest, and the production build before an implementation commit, and run Playwright at feature milestones.

## ADR-007: Initial scaffold dependency boundary

- Status: accepted
- Date: 2026-08-30
- Context: The first runnable shell needs routing and quality tools, but the mock engine, map, and charts are not there yet.
- Decision: Install and pin React, React DOM, React Router, Vite, TypeScript, ESLint, Vitest, React Testing Library, JSDOM, and Playwright. Use TypeScript 6.0.3 instead of then-latest TypeScript 7, because the chosen `typescript-eslint` release declared compatibility only through TypeScript 6.0.x. Defer MapLibre GL JS, Zustand, and Recharts until the first implementation increment that consumes each. Use CSS custom properties and CSS Modules rather than a CSS framework.
- Alternatives: Installing the whole target stack up front adds unused browser code and config. A meta-framework adds server and deploy decisions outside this client-only prototype. A utility CSS framework introduces a second style vocabulary before reusable components exist.
- Consequences: The initial app had no map SDK, global state store, or chart library. Environment variables and route placeholders document those features without pretending they work.

## ADR-008: Deterministic fleet domain, repository, and store boundary

- Status: accepted
- Date: 2026-08-30
- Context: Before implementing screens, a source of truth is needed that is reproducible, safe under StrictMode/HMR, and later replaceable by another transport.
- Decision:
  - Define shared `Vehicle`, `PositionSample`, `Telemetry`, `SensorHealth`, `Alert`, `AnalyticsSample`, `VehicleCommand`, `OperationsItem`, snapshot, and event-batch contracts under `src/domain/`. Feature code must consume these contracts and must not declare screen-local copies.
  - Initialize 12 virtual vehicles inside a bounded virtual `Haedam autonomous driving test district`. The initial snapshot always includes `normal`, `warning`, `critical`, and `offline`, and health and motion remain independent dimensions.
  - Use a seeded PRNG and an injected epoch-millisecond clock. The mock repository owns PRNG progress and emits one typed batch per tick so the store can apply related vehicle and analytics changes in one transaction.
  - Limit `FleetRepository` to snapshot, event subscription, lifecycle, interval, command, and operations capabilities a real adapter can implement. Deterministic warning, critical, offline, and forced command-result triggers are exposed separately by the mock scenario controller.
  - Offline vehicles become `idle`, speed `0`, communication `offline`, and all sensors `unavailable`. They do not receive later `vehicle-updated` tick events, so position and `lastUpdatedAt` stay stale until an explicit scenario transition.
  - Keep at most 60 position samples per vehicle, 100 alerts, 120 analytics samples, and 50 commands. Repository `start`, `stop`, and unsubscribe operations are idempotent. Changing the interval replaces it instead of adding another.
  - Split Zustand state into `domain`, `transport`, and `ui`. Event batches update `domain` and transport metadata only; selection updates `ui` only. Narrow selectors and identity caches prevent command/UI-only changes from rebuilding vehicle summaries.
  - Mount the repository with a reference-counted runtime. The first consumer subscribes and starts; the last cleanup unsubscribes and stops. An HMR dispose hook calls the same cleanup boundary.
- Alternatives: Feature-owned fixtures duplicate IDs and telemetry. Store-owned timers couple transport to view lifetime. Emitting one store update per vehicle exposes partially updated summaries. A mock WebSocket server adds process and reconnect complexity before UI consumption.
- Consequences: Data flow is `seed + clock -> deterministic scenario -> MockFleetRepository -> FleetEventBatch -> Zustand domain slice -> cached selectors -> feature views`.

## ADR-009: Keyless MapLibre live fleet map

- Status: accepted
- Date: 2026-08-30
- Context: A live map of 12 vehicles must render, and local start cannot depend on a vendor token.
- Decision:
  - Install MapLibre GL JS `6.6.0` only. Drive the map with a `createFleetMapView` adapter and GeoJSON sources (`fleet-vehicles`, `fleet-vehicle-trail`) so tick updates call `setData` on stable source ids instead of recreating markers.
  - Default to a keyless OpenFreeMap Positron style URL. Optional `VITE_MAP_STYLE_URL` / `VITE_MAP_TILE_URL` can override it. Style or tile failure switches to a Carto raster style, then a background-only fallback, without unmounting the application.
  - Encode `normal`, `warning`, `critical`, and `offline` with color, canvas shape, legend text, and accessibility labels. Health shapes stay axis-aligned; heading is a separate chevron symbol that rotates by `headingDegrees`. Selection lives on the existing Zustand `ui.selectedVehicleId` so marker clicks, keyboard, popups, and the detail panel stay aligned.
  - Fit the camera once on first load, then again only from explicit "Fit to fleet" / "View selected vehicle". Exclude MapLibre from Vite `optimizeDeps` in development so the GL worker can be resolved.
- Alternatives: `react-map-gl` adds another wrapper before the adapter is stable. HTML `Marker` objects are easy to key but flicker when recreated. Mapbox token styles block local setup.
- Consequences: Vitest cannot host WebGL, so unit and integration tests mock `maplibre-gl`. Playwright Chromium and real browser sessions verify tiles, markers, popups, trails, and viewports.

## ADR-010: Fleet operations dashboard on a shared selection store

- Status: accepted
- Date: 2026-08-30
- Context: `/fleet` must show KPIs, list, filters, and detail without a second mock source or a second selection id.
- Decision:
  - KPI counts are driven by `selectFleetSummary`. Health (`normal`, `warning`, `critical`, `offline`) and motion (`moving` / Moving, `idle` / Idle) are independent, and each family equals the vehicle total.
  - Accessible table columns are vehicle identity, health, speed, battery, and last update. Rows are memoized and sorted by a stable vehicle id so ticks cannot reshuffle the list.
  - Status and text filters live in `FleetMonitor` view state, not Zustand. The same query filters the vehicle list and map markers. KPI health buttons and filter chips share that query. If filters hide the selected vehicle, keep the id, keep the detail panel, omit the list row, retain the selected marker on the map, and show an explicit notice with a reset action. Do not clear selection automatically.
  - When `/fleet` first has vehicles and `ui.selectedVehicleId` is still null, seed one triage default once (critical, then warning, then offline, then normal; stable id within a tier). Do not re-seed after the operator clears selection.
  - Encode warning, critical, and offline with badge symbol, text, and a static left treatment. Do not blink critical rows.
  - Feature UI still reads the store only and does not import `fleetScenario`.
- Alternatives: Leaving the map unfiltered makes KPI chips look broken. Hiding the selected marker when filters change drops operator context. Putting filter state in Zustand couples a view concern into the shared UI slice.
- Consequences: At 1280x720 the list and detail sit in an inner scroll region so the 100dvh shell does not clip. Map “showing N of total” copy stays aligned with the list filter count; a retained selected marker is called out separately.

## ADR-011: Live alert center and mock-backed fleet analytics

- Status: accepted
- Date: 2026-08-30
- Context: Live alerts and `/insights` charts must read the same engine without a second fixture.
- Decision:
  - Keep alerts in a shared domain collection. The live banner in the shell utility bar announces only ids that appear after mount, so snapshot history does not toast and the same `alert.id` does not stack twice. The banner sits above the map and table without covering operator work.
  - Present three priorities — `info`, `warning`, `critical` — with color, symbol, and text. The initial scenario record includes `status-info` on two normal vehicles, and health transitions continue to raise warning/critical alerts through existing repository triggers.
  - Put searchable history on `/insights` with occurred-at, vehicle, category, priority, and message. Filters combine priority, category, optional acknowledgement, and text search. Acknowledgement is UI-slice state only. Acknowledged ids are excluded from the live banner, and banner Dismiss writes the same slice.
  - Selecting a live or history alert writes `ui.selectedVehicleId` and navigates to `/fleet`. Demo buttons call `FleetScenarioController.triggerScenario` rather than fake UI events.
  - Install Recharts `3.10.1` with matching `react-is` `19.2.8`. Each analytics sample retains fleet averages plus a compact per-vehicle battery/speed snapshot. Chart series are `buildAnalyticsChartModel(selectAnalytics)` with operator time-range controls (30 seconds, 2 minutes, all retained samples) and a display cap of 60 samples in the default 2-minute window. The selected vehicle overlays as a second pair of lines. A latest-sample bar shows battery by vehicle. Animation is off. Battery is a solid line, speed is a dashed line on a second axis, and health bars keep labels and symbols so they are not color-only encoding.
- Alternatives: Overlay toasts on the map hide operations work. Chart-only fixtures drift from the live fleet. Acknowledgement through the repository would add a transport method a real adapter does not need.
- Consequences: The production bundle grows with Recharts. Feature UI still must not import `fleetScenario`.

## ADR-012: Mock command workflow and maintenance operations

- Status: accepted
- Date: 2026-08-30
- Context: Without a backend, there must be an operator path from confirmed commands on vehicle detail to a dedicated operations view.
- Decision:
  - Keep commands on the shared `VehicleCommand` contract. Kinds are `emergency-stop`, `return-to-base`, and `reroute`. Risk lives on the model (`high` / `low`). High-risk kinds need an accessible confirmation dialog that names the target vehicle, command, and impact. Low-risk `reroute` is sent immediately. Every control states the target vehicle and that this is a simulation. The command panel shows the latest status line and a newest-first history list for the selected vehicle.
  - Status is `queued` → `sent` → `succeeded`/`failed`. The repository rejects a second in-flight command per vehicle. Offline vehicles fail deterministically. Commands left `sent` time out after 3 ticks. Random send failure is removed so demos and tests stay deterministic.
  - A successful `emergency-stop` sets `commandHold: 'stopped'`, speed `0`, idle motion, and a `command-applied` alert. Later ticks leave the vehicle stopped until another command. A successful `return-to-base` sets `commandHold: 'returning'` and heading toward the depot (service-area center). Mock ticks time-compress remaining distance so arrival is visible in a 90-second demo, snap inside depot `DEPOT_ARRIVAL_KM`, then set `commandHold: 'charging'`, speed 0, idle. While charging, battery rises at a constant rate per second; reaching `CHARGE_COMPLETE_PERCENT` clears the hold and resumes patrol. Already at the depot is an immediate charging hold. Patrol battery drain is proportional only to distance traveled, not a fixed per-tick decrease. Failure does not change telemetry and raises `command-failed`. Feature UI still does not import `fleetScenario`.
  - Choose a **maintenance schedule** as the `/operations` axis. Charging is already visible in battery telemetry, and dispatch overlaps the live fleet map. The scenario seeds 12 maintenance records, one per vehicle, with the same `vehicleId`, an `endsAt` window, status transitions, and overlap/date guards.
- Alternatives: `window.confirm` is faster but is not a focus-trapped, testable dialog. Mixing charge, dispatch, and maintenance on one page dilutes the demo. Completing a command on the same tick as `queued` prevents the UI from showing in-flight status.
- Consequences: The fleet detail panel hosts the command strip and may need inner scroll at 1280x720. Command results take 2 simulation ticks (~2 seconds).

## ADR-013: Integrated operator workflow and desktop quality boundary

- Status: accepted
- Date: 2026-08-30
- Context: Without a new product axis, consistent paths, repeatable incidents, cross-route selection, honest degraded states, and accessibility/responsive behavior are required.
- Decision:
  - Put `/fleet` in this order: a compact KPI strip and explicit mock demo controls, then the live map as the remaining workspace, then vehicle list/detail and command actions. Keep primary actions visible; do not add an overflow menu.
  - Provide one small **Demo only · Mock** control for a fixed target `vehicle-01`: reset to normal, transition to warning, transition to critical with a live alert, optional **Force offline**, then open the shared alerts/charts view. The panel states it is not a product control. Command confirmation stays on vehicle detail and is not duplicated on the demo panel.
  - Keep `ui.selectedVehicleId` as the only cross-route selection source. Alerts and operations write and read that ID. Local filters and operations-row fallbacks do not create a second selected-vehicle store. Use stable identity/directory selectors and narrow transport selectors so unrelated ticks do not re-render every route surface.
  - Add `paused` to the transport lifecycle beside stopped, connecting, live, and error. Pause stops the mock interval without clearing listeners or the last snapshot. If command, scenario, or operations batches arrive, `applyBatch` does not overwrite paused with live. Map, list, analytics, operations, and commands say retained data is stale, and mutating controls stay disabled until live. **Pause live** / **Resume live** sit in the shell utility bar next to connection status so every route can resume.
  - Keep code enums in English and translate only in presentation modules. Centralize Asia/Seoul time, speed, battery, and schedule-window formatting.
  - Treat 1024px as the minimum supported desktop width. Verify 1440x900, 1280x720, and 1024x900 in Playwright and a real browser. Use inner workspace scroll at 1024, and explicitly exclude narrower mobile/tablet layouts from this prototype.
  - Verify keyboard row selection, skip link, landmarks/headings, accessible names, visible focus, modal trap/Escape/return, text+symbol status, reduced motion, and representative 4.5:1 contrast. Expose mock repository diagnostics in development only so tests can assert a single listener/timer and bounded history/layers after route changes.
- Alternatives: A scripted full-screen demo mode disguises mock mechanics as product behavior. A second route-local selection store simplifies individual screens but breaks the operator narrative. Mobile support needs a separate interaction/layout design outside this desktop prototype.
- Consequences: Public map tiles and the large MapLibre/Recharts bundle remain external/performance risks, while deterministic incidents and a fallback basemap keep the demo usable.

## ADR-014: Injectable fleet app composition

- Status: accepted
- Date: 2026-09-11
- Context: ADR-003 and ADR-008 say a later WebSocket adapter should replace `MockFleetRepository` without rewriting views. Construction, scenario triggers, diagnostics, and HMR dispose lived in `fleetStore.ts` at module scope, so swapping the adapter, hiding demo controls, or testing without that singleton still required editing the store module. Pause was a mock-clock concern always wired into transport UI.
- Decision:
  - Keep `createFleetStore` and `createFleetRuntime` adapter-agnostic. They do not import `MockFleetRepository` and do not construct process singletons.
  - Compose with `createFleetApp({ repository, scenarioController?, capabilities? })`. Default mock entry is `createMockFleetApp()` from `src/main.tsx`, provided through `FleetAppProvider`. Tests build their own app or call the store factories directly.
  - `capabilities.demo` and `capabilities.pauseSimulation` gate `MockDemoControls` and the shell pause/resume control. A non-mock `createFleetApp({ repository })` leaves both off. Pause still uses `transport.status = paused` when the capability is on (ADR-013).
  - Development diagnostics (`window.__fleetDiagnostics`) are installed from the composed app, not from a store-module side effect.
- Alternatives: A Vite `import.meta.env.DEV` gate would hide demo controls in production builds but would still hard-code the mock in the store module. A module-level assignable singleton is simpler than React context but keeps tests coupled to one process instance.
- Consequences: Replacing the live adapter is a `main.tsx` composition change. Feature views keep reading Zustand through `useFleetStore`. The default walkthrough still uses the mock with demo and pause enabled.
