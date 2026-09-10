/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MAP_STYLE_URL?: string
  readonly VITE_MAP_TILE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

interface FleetMapDiagnostics {
  getRenderedVehiclePoint(vehicleId: string): { x: number; y: number } | null
  isCameraMoving(): boolean
}

interface FleetDiagnostics {
  readonly running: boolean
  readonly listenerCount: number
  readonly intervalMs: number
  readonly pendingCommandCount: number
  readonly maxTrailLength: number
  readonly alertCount: number
  readonly analyticsCount: number
  readonly commandCount: number
}

interface Window {
  __fleetMapDiagnostics?: FleetMapDiagnostics
  __fleetDiagnostics?: FleetDiagnostics
}
