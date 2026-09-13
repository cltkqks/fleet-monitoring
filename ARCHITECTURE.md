# Architecture

This document describes the architectural design and implementation of the desktop fleet operations console. Architectural decisions and trade-offs follow ADR-001 through ADR-014 in [`docs/DECISIONS.md`](./docs/DECISIONS.md).

---

## Architectural Overview

The application is a standalone, client-side desktop operations dashboard designed to monitor and manage a simulated autonomous fleet of 12 vehicles in the virtual `Haedam autonomous driving test district`.

The system is organized into four distinct layers:

1. **Presentation Layer (`src/pages`, `src/features`, `src/components`)**: React components providing route layouts, interactive dashboards, MapLibre GL JS visualizations, Recharts time series, and accessible command dialogs.
2. **Application & State Layer (`src/store`)**: Zustand store partitioned into `domain`, `transport`, and `ui` slices. Exposes narrow, memoized selectors to minimize unnecessary re-renders. Manages runtime lifecycles via `createFleetRuntime`.
3. **Domain Core (`src/domain`)**: Framework-independent domain contracts, immutable state reducer (`applyFleetEventBatch`), domain invariants, command definitions, and operations transition rules.
4. **Simulation & Infrastructure Layer (`src/repositories`, `src/simulation`)**: Deterministic mock engine driven by a seeded pseudo-random number generator (PRNG) and controllable clock. Exposes telemetry and state transitions through the generic `FleetRepository` contract.

```mermaid
flowchart TD
    subgraph UI ["Presentation Layer (React)"]
        Pages["Pages (/fleet, /insights, /operations)"]
        Features["Features (Map, Vehicles, Alerts, Analytics, Commands, Operations)"]
        Components["Shared Components (Header, ConnectionStatus, GlobalNoticeRegion)"]
    end

    subgraph State ["Application & State Layer (Zustand)"]
        Store["FleetStore (domain, transport, ui, capabilities)"]
        Selectors["Cached Selectors (narrow subscriptions)"]
        Runtime["FleetRuntime (ref-counted lifecycle)"]
    end

    subgraph Domain ["Domain Core (Pure TS)"]
        Contracts["Contracts (Vehicle, Telemetry, Alert, Analytics, Command, Operation)"]
        Reducer["fleetReducer (applyFleetEventBatch)"]
        Invariants["Invariants & Guards (bounds, caps, transition rules)"]
    end

    subgraph Infrastructure ["Simulation & Repositories"]
        RepoContract["FleetRepository Interface"]
        MockRepo["MockFleetRepository"]
        Simulation["fleetScenario (PRNG, clock, physics simulation)"]
    end

    Pages --> Features
    Features --> Components
    Features --> Selectors
    Features --> Store
    Store --> Reducer
    Reducer --> Contracts
    Reducer --> Invariants
    Runtime --> RepoContract
    MockRepo -.implements.-> RepoContract
    MockRepo --> Simulation
    Simulation --> Contracts
```

---

## Source tree

The application contains no `public/` directory. The browser entry point is [`index.html`](./index.html) → [`src/main.tsx`](./src/main.tsx).

```text
.
├── index.html                   # HTML shell entry point
├── src/
│   ├── main.tsx                 # Bootstraps mock app, StrictMode, React Router
│   ├── vite-env.d.ts            # Environment and diagnostics type definitions
│   │
│   ├── app/                     # Application shell and routing
│   │   ├── App.tsx              # Route table (/, /fleet, /insights, /operations, 404)
│   │   ├── AppLayout.tsx        # Shell layout, skip link, Header, utility bar, main landmark
│   │   ├── FleetRuntime.tsx     # Reference-counted runtime mount component
│   │   ├── createMockFleetApp.ts # Default mock composition root with demo capabilities
│   │   └── ErrorBoundary.tsx    # Global crash fallback boundary
│   │
│   ├── components/              # Shared shell UI components
│   │   ├── Header.tsx           # Primary navigation tabs (Fleet / Insights / Operations)
│   │   ├── ConnectionStatus.tsx # Transport indicator with pause/resume controls
│   │   ├── GlobalNoticeRegion.tsx # Live accessible announcements
│   │   └── transportPresentation.ts # Transport status badges and labels
│   │
│   ├── domain/                  # Framework-free domain contracts and logic
│   │   ├── fleet.ts             # Domain entity and event batch definitions
│   │   ├── fleetReducer.ts      # Immutable event batch reducer
│   │   ├── invariants.ts        # Telemetry limits, service area, and retention caps
│   │   ├── commands.ts          # Command catalog, risk levels, and timeout constants
│   │   └── operations.ts        # Maintenance transitions and schedule overlap guards
│   │
│   ├── simulation/              # In-memory simulator and physics
│   │   ├── fleetScenario.ts     # Scenario initialization, PRNG generator, anomaly triggers
│   │   ├── commandEffects.ts    # Command execution physics (holds, returns, charging)
│   │   ├── random.ts            # Seeded pseudo-random number generator
│   │   └── haedamDistrict.ts    # Virtual service district boundaries and depot coordinates
│   │
│   ├── repositories/            # Data access abstractions
│   │   ├── FleetRepository.ts   # Repository and scenario controller interfaces
│   │   └── MockFleetRepository.ts # In-memory simulator adapter with interval timer
│   │
│   ├── store/                   # State management and composition
│   │   ├── createFleetApp.ts    # App composition root factory
│   │   ├── FleetAppProvider.tsx # React context provider for FleetApp
│   │   ├── fleetStore.ts        # Zustand store, runtime factory, and hooks
│   │   └── selectors.ts         # Memoized and narrow domain/ui selectors
│   │
│   ├── presentation/            # Shared cross-feature copy and formatters (not feature UI)
│   │   ├── formatters.ts        # Asia/Seoul datetime, speed, battery formatters
│   │   ├── commandCatalog.ts    # Command labels and impact copy
│   │   └── statusCatalog.ts     # Health/motion labels, colors, vehicle previews
│   │
│   ├── pages/                   # Top-level route components
│   │   ├── FleetPage.tsx        # Live monitor (/fleet, default redirect)
│   │   ├── InsightsPage.tsx     # Historical alerts and analytics charts (/insights)
│   │   ├── OperationsPage.tsx   # Maintenance schedule table (/operations)
│   │   └── NotFoundPage.tsx     # 404 fallback page
│   │
│   ├── features/                # Modular domain UI features
│   │   ├── map/                 # MapLibre GL adapter, layers, icons, fallback basemap
│   │   ├── fleet/               # FleetMonitor dashboard composite layout
│   │   ├── vehicles/            # KPI status bar, vehicle list, filters, detail panel
│   │   ├── alerts/              # Live alert banners, alert history, filter queries
│   │   ├── analytics/           # Recharts view models, time-series, battery bars
│   │   ├── commands/            # Vehicle command panel, high-risk confirmation modal
│   │   ├── operations/          # Maintenance schedule list and status transition actions
│   │   └── demo/                # Demo scenario trigger panel (Mock only)
│   │
│   ├── styles/                  # Global styles and design tokens
│   │   ├── tokens.css           # CSS custom properties (colors, typography, spacing)
│   │   └── global.css           # Reset, layout standards, accessible focus rings
│   │
│   └── test/                    # Test utilities and fixtures
│       ├── setup.ts             # Vitest setup and browser stubs
│       ├── renderWithFleetApp.tsx # Test wrapper providing a configured FleetApp
│       └── vehicleFactory.ts    # Deterministic test fixture generator
│
├── tests/e2e/                   # Playwright end-to-end test specs
├── scripts/                     # Operational scripts (docs:check validation gate)
└── docs/                        # Architecture Decision Records (ADR-001 – ADR-014)
```

### Layering and Dependency Direction

```text
pages ──> features ──> store ──> domain / presentation
                           │
                           └───> repositories (interface only)
                                      ▲
MockFleetRepository ──────────────────┘
```

- **Unidirectional flow**: Outer UI layers (`pages`, `features`) depend on inner application layers (`store`, `domain`, `presentation`).
- **Adapter boundary isolation**: Feature UI components consume data exclusively through Zustand store hooks (`useFleetStore`) and must **never** import `src/simulation/fleetScenario.ts` or construct repositories directly.
- **Composition root**: `src/app/createMockFleetApp.ts` is the single production assembly point where `MockFleetRepository` is instantiated and injected into `createFleetApp`.

### Component Responsibilities

| Component / Module | Responsibility |
|---|---|
| `App` | Route declarations (`/`, `/fleet`, `/insights`, `/operations`, `*`). |
| `AppLayout` | Shell layout, skip link, `Header`, `ConnectionStatus` (with pause/resume when enabled), `GlobalNoticeRegion`, and mounts `FleetRuntime`. |
| `FleetRuntime` | Invisible component mounting and reference-counting the active `FleetRuntime` subscription. |
| `FleetPage` / `FleetMonitor` | Operations dashboard: KPI summary strip, optional mock demo controls, MapLibre map, searchable vehicle list, vehicle detail panel, and remote command trigger. |
| `FleetMap` + `createFleetMapView` | MapLibre instance management, GeoJSON data source updates, canvas marker rendering, heading chevrons, camera fitting, and layer click synchronization. |
| `InsightsPage` | Historical alert log with filtering and Recharts analytics (fleet battery/speed averages, selected vehicle overlay, and per-vehicle battery bars). |
| `OperationsPage` | Maintenance schedule list with status transition guards and vehicle selection links. |
| `createFleetApp` | Adapter-agnostic composition root uniting store, runtime, repository, and capability flags. |
| `createMockFleetApp` | Concrete composition root configuring `MockFleetRepository`, scenario controller, and demo/pause capabilities. |

---

## Data flow

Data flow follows a strict unidirectional cycle. The repository emits atomic batches of domain events, the Zustand store reduces them into an immutable snapshot, cached selectors notify subscribed React components, and user actions flow back to the repository as explicit method calls.

```mermaid
flowchart LR
    subgraph Engine ["Simulation Engine"]
        Clock["Clock + PRNG Seed"] --> Scenario["createFleetScenario"]
        Scenario --> Repo["MockFleetRepository"]
    end

    subgraph Pipeline ["Event Pipeline"]
        Repo -->|"FleetEventBatch (1s tick)"| Runtime["createFleetRuntime"]
        Runtime -->|"applyFleetEventBatch"| Reducer["Domain Reducer"]
    end

    subgraph StoreState ["Zustand Store"]
        Reducer --> DomainSlice["domain slice\n(vehicles, alerts, analytics, commands, operations)"]
        DomainSlice --> Selectors["Cached Narrow Selectors"]
        StoreStateActions["Store Actions"]
        UISlice["ui slice\n(selectedVehicleId, acknowledgedAlertIds)"]
    end

    subgraph Views ["Feature UI Views"]
        Selectors --> FleetView["Fleet Monitor (/fleet)"]
        Selectors --> InsightsView["Insights (/insights)"]
        Selectors --> OpsView["Operations (/operations)"]
        UISlice <-->|"selectVehicle / acknowledgeAlert"| Views
    end

    Views -->|"sendCommand / updateOperation"| Repo
    Views -->|"triggerScenario (Demo only)"| Repo
```

### End-to-End Data Lifecycle

1. **Initialization**:
   - `createFleetScenario({ seed, now, random })` initializes a deterministic snapshot of 12 vehicles within the `haedam-test-district` bounds, along with initial alert records, one baseline analytics sample, and 12 maintenance operations.
   - `MockFleetRepository` encapsulates this snapshot, PRNG state, pending command queues, and the simulation interval timer.

2. **Composition & Store Hydration**:
   - `createFleetApp({ repository, scenarioController?, capabilities? })` constructs the Zustand store and runtime.
   - Initial state is hydrated with `repository.getSnapshot()`.
   - The store is partitioned into:
     - `domain`: Immutable snapshot of vehicles, alerts, analytics, commands, and operations.
     - `transport`: Current connection state (`stopped`, `connecting`, `live`, `paused`, `error`), last batch timestamp, and error details.
     - `ui`: Selection state (`selectedVehicleId`) and alert acknowledgements (`acknowledgedAlertIds`).
     - `capabilities`: Feature flags (`demo`, `pauseSimulation`).

3. **Event Batch Emission & Ingestion**:
   - The repository ticks at a 1000ms cadence.
   - Each tick produces a typed `FleetEventBatch` containing one or more domain events:
     - `vehicle-updated`: Telemetry and position updates (`cause: 'tick'` or `cause: 'scenario'`).
     - `vehicle-health-changed`: Health state transitions (`normal`, `warning`, `critical`, `offline`).
     - `alert-raised`: Incident notifications.
     - `analytics-sampled`: Aggregated fleet metrics and per-vehicle battery/speed samples.
     - `command-status-changed`: Progression of pending vehicle commands.
     - `operations-item-updated`: Maintenance schedule updates.
   - The runtime listener invokes `applyFleetEventBatch(state.domain, batch)`.
   - The reducer produces an updated immutable `domain` snapshot, enforces collection bounds, and purges acknowledgements for evicted alerts.

4. **Component Consumption via Narrow Selectors**:
   - Feature components read state using `useFleetStore(selector)`.
   - Selectors are granular (e.g., `selectFleetSummary`, `selectOrderedVehicles`, `selectVehicleById(id)`).
   - Memoized identity caches prevent telemetry ticks from triggering unnecessary re-renders in unrelated views (e.g., alerts or operations).
   - Filter inputs (vehicle search text, alert priority filters, operations query) reside in local React component state, ensuring filter changes do not trigger global store updates.

5. **User Mutations & Upward Actions**:
   - UI interactions dispatch actions via `useFleetStore((state) => state.actions)`:
     - `selectVehicle`: Updates `ui.selectedVehicleId` directly in Zustand.
     - `acknowledgeAlert`: Appends to `ui.acknowledgedAlertIds` in Zustand.
     - `sendCommand`: Dispatches a command to `repository.sendCommand(input)`.
     - `updateOperation`: Invokes `repository.updateOperation(id, status)`.
     - `pauseSimulation` / `resumeSimulation`: Controls repository simulation cadence.
     - `triggerScenario`: Invokes mock scenario injection (enabled only when `capabilities.demo` is true).
   - State modifications from commands or operations return downstream as part of subsequent event batches.

---

## Live processing

### Simulation Tick Cadence & Timing

- **Default cadence**: 1000ms (`DEFAULT_INTERVAL_MS`).
- **Single timer guarantee**: `setIntervalMs` on `MockFleetRepository` clears any active timer before scheduling a new one. It never creates parallel timers.
- **Idempotency**: `start()`, `stop()`, and `unsubscribe()` methods are strictly idempotent. Calling `start()` while running or `stop()` while idle has no effect.

### Reference-Counted Runtime Mount

- `FleetRuntime.tsx` calls `runtime.mount()` inside `useEffect`.
- `createFleetRuntime` maintains an internal `mountCount` reference counter:
  - **First mount (`mountCount === 1`)**: Sets `transport.status = 'connecting'`, registers the `applyBatch` subscriber via `repository.subscribe`, and invokes `repository.start()`. On success, sets `transport.status = 'live'`.
  - **Subsequent mounts (`mountCount > 1`)**: Reuses the active subscription without resetting transport or re-subscribing.
  - **Unmount (`mountCount === 0`)**: Unsubscribes from the repository, stops repository execution, and sets `transport.status = 'stopped'`.
- **StrictMode and HMR safety**: In React 19 `StrictMode`, the double-mount cycle mounts, unmounts, and re-mounts synchronously. The reference counter ensures exactly one active timer and listener remain active. Vite hot-module replacement triggers `import.meta.hot.dispose(() => fleetApp.runtime.dispose())` in `src/main.tsx` to cleanly terminate background timers.

### Transport State Machine

```mermaid
stateDiagram-v2
    [*] --> stopped
    stopped --> connecting: mount() / resumeSimulation()
    connecting --> live: repository.start() success
    connecting --> error: repository.start() throws
    live --> paused: pauseSimulation()
    paused --> connecting: resumeSimulation()
    live --> stopped: all components unmount
    paused --> stopped: all components unmount
    error --> connecting: retry / resumeSimulation()
```

| Transport Status | Description | UI Behavior |
|---|---|---|
| `stopped` | Runtime is unmounted or repository is idle. | Disables command actions; shows disconnected indicator. |
| `connecting` | Attempting to start the repository. | Displays connecting spinner in `ConnectionStatus`. |
| `live` | Simulation active; batches arriving regularly. | Normal operating mode; commands and operations editable. |
| `paused` | Simulation clock stopped via mock capability. | Retains last snapshot; displays "Paused" badge; disables mutating commands and operations. Incoming batches only update `lastBatchAt`. |
| `error` | Exception encountered during start or resume. | Displays error message in `ConnectionStatus`. |

### Tick Generation Rules

- **Online vehicles**: Each tick advances position, recalculates heading and speed, and consumes battery proportional to distance traveled. Emits `vehicle-updated` (`cause: 'tick'`) and generates one `analytics-sampled` event.
- **Offline vehicles**: Pinned to speed `0`, motion `idle`, communication `offline`, and sensor status `unavailable`. Offline vehicles are omitted from standard tick updates; their position and `lastUpdatedAt` timestamps stay stale until an explicit scenario event changes their health.
- **Scenario transitions**: Injected anomaly events emit `vehicle-updated` (`cause: 'scenario'`), `vehicle-health-changed`, and `alert-raised` in an atomic batch.

### Memory Bounds and Invariants

To guarantee stable client performance over indefinite runtimes without memory leaks, strict retention caps are enforced in `src/domain/invariants.ts` and `src/domain/fleetReducer.ts`:

| Entity Collection | Maximum Retention Cap | Eviction Policy |
|---|---|---|
| Per-Vehicle Position Trail | 60 coordinates (`MAX_TRAIL_POINTS`) | Oldest positions evicted FIFO. |
| Alert History | 100 alerts (`MAX_ALERTS`) | Oldest alerts evicted FIFO. UI cleans up orphaned acknowledgement IDs. |
| Analytics Samples | 120 samples (`MAX_ANALYTICS_SAMPLES`) | Oldest samples evicted FIFO (retains ~2 minutes at 1s cadence). |
| Command History | 50 commands (`MAX_COMMANDS`) | Oldest completed commands evicted FIFO. Pending commands tracked separately. |
| Live Alert Banner Queue | 5 alerts (`MAX_ANNOUNCED_ALERTS`) | Oldest banners evicted FIFO; snapshot alerts never toast. |
| Analytics Chart View Window | 60 samples (default 120s view) | Downsampled/clipped for Recharts rendering performance. |

### Development Diagnostics

- **Store diagnostics**: `window.__fleetDiagnostics` is exposed only in development builds (`import.meta.env.DEV`) by `installFleetAppDiagnostics`. It provides access to repository internals, active listener counts, and timer status for automated tests.
- **Map diagnostics**: `window.__fleetMapDiagnostics` is temporarily registered by `FleetMap` during mount to expose rendered feature points and camera positions for Playwright assertions, and removed upon unmount.

---

## Map and selection sync

### Single Source of Selection Truth

Cross-feature selection is synchronized through a single Zustand state field: `ui.selectedVehicleId`. There are no secondary selection stores.

```text
Map Clicks ─────────┐
Vehicle Table ──────┤
Live Alert Banner ──┼───> ui.selectedVehicleId ───┬───> Map Highlight & Marker Popup
Alert History Row ──┤                             ├───> Selected Vehicle Detail Panel
Operations Row ─────┤                             ├───> Selected Vehicle GeoJSON Trail
Demo Panel ─────────┘                             └───> Analytics Chart Metric Overlay
```

### Writers and Readers Matrix

| Component | Role | Interaction / Behavior |
|---|---|---|
| `FleetMap` | Writer & Reader | **Writer**: Clicking marker layers (`fleet-vehicle-markers`, `fleet-vehicle-headings`) selects the vehicle; closing a popup clears selection.<br>**Reader**: Renders selection highlight ring, opens popup, and updates `fleet-vehicle-trail` GeoJSON source. |
| `VehicleList` | Writer & Reader | **Writer**: Clicking a row or using keyboard navigation (`ArrowUp`/`ArrowDown`/`Enter`/`Space`) selects the vehicle.<br>**Reader**: Highlights the active row with visible accent styling. |
| `LiveAlertBanner` | Writer | Clicking **View vehicle** on an alert banner selects the vehicle and navigates to `/fleet`. |
| `AlertHistory` | Writer | Clicking an alert row selects the affected vehicle and navigates to `/fleet`. |
| `OperationsSchedule` | Writer & Reader | **Writer**: Clicking an operations item selects the associated vehicle.<br>**Reader**: Highlights rows matching `selectedVehicleId` if no explicit operation item is selected. |
| `MockDemoControls` | Writer | Selecting a target in the demo panel selects `vehicle-01`. |
| `VehicleDetailPanel` | Reader | Displays live telemetry, sensor diagnostics, and remote command controls for `selectedVehicleId`. |
| `FleetCharts` | Reader | Overlays dashed battery and speed trend lines for `selectedVehicleId` against fleet averages. |

### Filter Isolation

Filters applied in the vehicle table, alert history, or operations schedule are component-level React state. On `/fleet`, status and text filters apply to **both** the vehicle list and map markers. If a filter hides the currently selected vehicle in the list, the selection is preserved in the store, the detail panel stays open, the selected marker remains on the map (called out in map meta), and an explicit notice with a **Reset filter** button is displayed. Alert history and operations filters remain local to those tables and do not change the fleet map.

### MapLibre GL Rendering Architecture

1. **GeoJSON Source Architecture**:
   - The map uses two stable GeoJSON sources initialized once: `fleet-vehicles` (filtered vehicle points for the current list query, plus a retained selected vehicle when filters hide it) and `fleet-vehicle-trail` (breadcrumb path for the selected vehicle).
   - Ticks invoke `map.getSource(...).setData(...)` with fresh FeatureCollections. This prevents DOM thrashing and marker flicker caused by recreating HTML `Marker` instances.
2. **Layer Separation**:
   - `fleet-vehicle-markers`: Renders axis-aligned geometric shapes representing vehicle health (`circle` for normal, `triangle` for warning, `diamond` for critical, `ring` for offline).
   - `fleet-vehicle-headings`: Renders a separate chevron symbol layer rotating strictly by `headingDegrees`.
3. **Camera Fit Lifecycle**:
   - Camera initialization is gated on both the map style being loaded (`styleReady`) and the receipt of a non-empty vehicle snapshot. This ensures deterministic camera framing regardless of whether the network style or the initial event batch resolves first.
   - Subsequent camera refits occur only when the operator explicitly clicks **Fit to fleet** or **View selected vehicle**.
4. **Style Fallback Chain**:
   - Primary: Keyless OpenFreeMap Positron vector style (`https://tiles.openfreemap.org/styles/positron`).
   - Secondary: Carto raster basemap (`https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png`).
   - Tertiary: Background-only canvas style.
   - When switching styles due to network or tile failures, the adapter passes `{ diff: false }` to avoid MapLibre's incomplete-style diff warnings and re-attaches vehicle layers cleanly after `style.load`.

---

## Command state transitions

### Command Lifecycle

Commands follow an explicit, four-state asynchronous progression:

```mermaid
stateDiagram-v2
    [*] --> queued: Operator sends command
    queued --> sent: Next simulation tick
    sent --> succeeded: Vehicle online & execution verified
    sent --> failed: Vehicle offline OR timeout (3 ticks)
    succeeded --> [*]
    failed --> [*]
```

### Risk Classification and Execution Pipeline

Commands are defined in `src/domain/commands.ts` with explicit risk levels:

| Command Kind | Risk Level | UI Dispatch Flow | Effect on Successful Execution |
|---|---|---|---|
| `emergency-stop` | **High** | Opens `ConfirmCommandDialog`. Requires explicit confirmation. Focus defaults to **Cancel**. | Applies `commandHold: 'stopped'`, forces speed to `0 km/h`, sets motion to `idle`, and raises a `command-applied` alert. |
| `return-to-base` | **High** | Opens `ConfirmCommandDialog`. Requires explicit confirmation. Focus defaults to **Cancel**. | Applies `commandHold: 'returning'`, recalculates heading toward the district depot, time-compresses distance, arrives at depot, applies `commandHold: 'charging'`, charges battery to 100%, and resumes normal patrol. |
| `reroute` | **Low** | Dispatched immediately without confirmation. | Clears existing command holds, resets speed, and resumes standard patrol pattern. |

### Command Execution Guards

- **In-flight locking**: Only one in-flight command is permitted per vehicle. Submitting a second command while a previous one is `queued` or `sent` is immediately rejected.
- **Offline vehicle guard**: Offline vehicles fail deterministically upon transition from `queued` to `sent`.
- **Timeout handling**: If a command remains in the `sent` state for more than 3 ticks (`COMMAND_TIMEOUT_TICKS = 3`), the repository marks it as `failed` and emits `command-failed`.
- **UI status presentation**: The command panel displays `Queued` → `Sent · awaiting result` → `Succeeded` / `Failed`, followed by newest-first command history for the selected vehicle. Command buttons are disabled when transport is not `live` or when a command is in flight.

### Maintenance Operations Workflow

Maintenance operations on `/operations` follow a discrete state model defined in `src/domain/operations.ts`:

```mermaid
stateDiagram-v2
    [*] --> scheduled
    scheduled --> in_progress: Start maintenance
    scheduled --> blocked: Resource conflict
    scheduled --> completed: Immediate resolution
    in_progress --> completed: Maintenance finished
    in_progress --> blocked: Issue encountered
    blocked --> scheduled: Re-scheduled
    completed --> [*]
```

- **Transitions table**: `scheduled` → `in-progress` / `blocked` / `completed`; `in-progress` → `completed` / `blocked`; `blocked` → `scheduled`.
- **Validation rules**: Schedule timestamps must be finite, with `endsAt > scheduledFor`. Active maintenance windows (`scheduled`, `in-progress`) for the same `vehicleId` cannot overlap in time.

---

## Decisions and trade-offs

The table below summarizes the key architectural decisions and trade-offs documented across ADR-001 through ADR-014 in [`docs/DECISIONS.md`](./docs/DECISIONS.md):

| Topic | Chosen Solution | Trade-off / Cost | ADR |
|---|---|---|---|
| **Frontend Stack** | React 19, TypeScript, Vite, MapLibre GL JS, Zustand, React Router, Recharts, CSS Modules. | Map tiles require network; bundle exceeds 500kB due to MapLibre and Recharts. | [ADR-001](./docs/DECISIONS.md#adr-001-frontend-stack) |
| **Three-Route Scope** | Dedicated routes: `/fleet` (operations), `/insights` (analytics/history), `/operations` (maintenance). | Adds route navigation between views compared to a single mega-dashboard. | [ADR-002](./docs/DECISIONS.md#adr-002-three-screen-product-scope) |
| **Deterministic Mock Domain** | Single seeded PRNG engine behind the `FleetRepository` contract. No ad-hoc UI fixtures. | Feature UI cannot generate custom mock data; must interact via repository methods. | [ADR-003](./docs/DECISIONS.md#adr-003-single-deterministic-mock-domain-and-live-boundary) |
| **Fleet Size & State Model** | Fixed 12 vehicles in bounded Haedam district. Independent `health` and `motion` dimensions. | Requires explaining two summary dimensions (4 health counts + 2 motion counts). | [ADR-004](./docs/DECISIONS.md#adr-004-fleet-size-state-model-and-bounded-telemetry) |
| **Cross-Feature Data Connection** | Telemetry, alerts, commands, and operations share vehicle IDs and update atomically in one store. | Selectors must be strictly memoized to prevent global re-rendering. | [ADR-005](./docs/DECISIONS.md#adr-005-cross-feature-data-connection-rules) |
| **Verification Strategy** | Layered testing: Vitest unit/integration tests, Playwright end-to-end specs, docs link/heading gate. | Vitest cannot run WebGL, requiring MapLibre stubs for unit tests. | [ADR-006](./docs/DECISIONS.md#adr-006-verification-strategy) |
| **Dependency Boundary** | Pinned dependencies; pinned TypeScript 6.0.3 for `typescript-eslint` compatibility; CSS Modules. | Deferring MapLibre/Zustand required placeholder routes during initial scaffolding. | [ADR-007](./docs/DECISIONS.md#adr-007-initial-scaffold-dependency-boundary) |
| **Bounded Telemetry & Lifecycle** | Caps: trail (60), alerts (100), analytics (120), commands (50). Ref-counted runtime mount. | Old telemetry is evicted; long historical views require back-end retention. | [ADR-008](./docs/DECISIONS.md#adr-008-deterministic-fleet-domain-repository-and-store-boundary) |
| **Keyless MapLibre Integration** | OpenFreeMap vector basemap with Carto raster fallback; GeoJSON `setData` updates; dual layers. | Public tile outages possible; initial load requires network access. | [ADR-009](./docs/DECISIONS.md#adr-009-keyless-maplibre-live-fleet-map) |
| **Dashboard Selection Store** | Single `ui.selectedVehicleId`. List and map share the same filter query; a hidden selection keeps its marker and detail panel. | Requires displaying an explicit notice when a filter hides the selected row. | [ADR-010](./docs/DECISIONS.md#adr-010-fleet-operations-dashboard-on-a-shared-selection-store) |
| **Alert Center & Analytics** | Shared alerts collection; live banner for post-mount alerts; Recharts analytics on retained data. | Production bundle size increases; UI acknowledgements live only in client state. | [ADR-011](./docs/DECISIONS.md#adr-011-live-alert-center-and-mock-backed-fleet-analytics) |
| **Commands & Maintenance** | Accessible modal for high-risk commands; 2-tick async command resolution; maintenance schedule. | Commands take ~2 seconds to resolve; maintenance is the sole operations domain. | [ADR-012](./docs/DECISIONS.md#adr-012-mock-command-workflow-and-maintenance-operations) |
| **Desktop Quality Boundary** | Min desktop width 1024px; inner scrolling; keyboard accessibility; paused transport state. | Mobile/tablet layouts are explicitly excluded from the product scope. | [ADR-013](./docs/DECISIONS.md#adr-013-integrated-operator-workflow-and-desktop-quality-boundary) |
| **Injectable App Composition** | `createFleetApp` composition root. Decouples Zustand store factories from mock repository. | Swapping adapters requires re-configuring entry point in `main.tsx`. | [ADR-014](./docs/DECISIONS.md#adr-014-injectable-fleet-app-composition) |

---

## Replacing the live adapter

The application was intentionally architected to allow replacing the simulation engine with a real backend (e.g., WebSocket streaming service or HTTP polling gateway) without altering domain contracts or UI components.

### What Stays Unchanged

- **Domain core (`src/domain/*`)**: Entity schemas (`Vehicle`, `Alert`, `OperationsItem`), invariants, validation rules, command definitions, and the state reducer (`applyFleetEventBatch`).
- **Zustand store & selectors (`src/store/*`)**: `createFleetStore`, `createFleetRuntime`, and all memoized selectors.
- **Presentation & feature UI (`src/pages/*`, `src/features/*`, `src/components/*`)**: All views continue reading through `useFleetStore(selector)` and dispatching actions through `state.actions`.

### Implementing the Real Repository

Create an implementation of `FleetRepository` (defined in [`src/repositories/FleetRepository.ts`](./src/repositories/FleetRepository.ts)):

```ts
export interface FleetRepository {
  getSnapshot(): FleetSnapshot
  subscribe(listener: (batch: FleetEventBatch) => void): () => void
  start(): void
  stop(): void
  isRunning(): boolean
  getIntervalMs(): number
  setIntervalMs(intervalMs: number): void
  sendCommand(input: SendVehicleCommandInput): VehicleCommand
  updateOperation(itemId: OperationsItem['id'], status: OperationsStatus): OperationsItem
}
```

#### Key Implementation Steps:

1. **Protocol mapping to `FleetEventBatch`**:
   Map incoming server WebSocket frames or polling responses into typed `FleetEventBatch` payloads:
   - Vehicle telemetry frames → `{ type: 'vehicle-updated', cause: 'tick', vehicle }`
   - Diagnostic state changes → `{ type: 'vehicle-health-changed', vehicleId, previousHealth, nextHealth }`
   - System alert events → `{ type: 'alert-raised', alert }`
   - Aggregated metrics → `{ type: 'analytics-sampled', sample }`
   - Command acknowledgements → `{ type: 'command-status-changed', command }`
   - Schedule updates → `{ type: 'operations-item-updated', item }`

2. **Network lifecycle management**:
   - `start()` opens the WebSocket connection or initiates HTTP polling.
   - `stop()` closes sockets and cancels pending timers.
   - Connection drops and reconnect attempts can map to `transport.status = 'connecting'` or `'error'`.

3. **Wire up in `src/main.tsx`**:
   Replace `createMockFleetApp()` with `createFleetApp`:

   ```ts
   // In src/main.tsx:
   import { createFleetApp } from './store/createFleetApp'
   import { WebSocketFleetRepository } from './repositories/WebSocketFleetRepository'

   const repository = new WebSocketFleetRepository({
     endpoint: import.meta.env.VITE_FLEET_WS_URL,
   })

   const fleetApp = createFleetApp({
     repository,
     capabilities: {
       demo: false,             // Hides MockDemoControls on /fleet
       pauseSimulation: false,  // Hides Pause/Resume in utility bar
     },
   })
   ```

By omitting `scenarioController` and setting `capabilities.demo` and `capabilities.pauseSimulation` to `false`, the UI automatically suppresses simulation-only controls (`MockDemoControls` and shell pause controls), providing a clean, production-ready interface connected directly to live fleet infrastructure.
