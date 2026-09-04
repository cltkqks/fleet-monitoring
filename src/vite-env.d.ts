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

interface Window {
  __fleetMapDiagnostics?: FleetMapDiagnostics
}
