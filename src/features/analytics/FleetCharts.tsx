import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { TooltipContentProps } from 'recharts'
import type { AnalyticsSample, VehicleId, VehicleIdentity } from '../../domain/fleet'
import {
  formatBatteryPercent,
  formatClock,
  formatSpeedKph,
} from '../../presentation/formatters'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { formatTimestamp } from '../map/statusPresentation'
import {
  buildAnalyticsChartModel,
  DEFAULT_CHART_WINDOW_ID,
  getChartWindowOption,
  CHART_WINDOW_OPTIONS,
  type ChartWindowId,
} from './analyticsViewModel'
import styles from './FleetCharts.module.css'

interface FleetChartsProps {
  readonly samples: readonly AnalyticsSample[]
  readonly transportStatus: FleetTransportStatus
  readonly vehicles?: readonly VehicleIdentity[]
  readonly selectedVehicleId?: VehicleId | null
  readonly onSelectVehicle?: (vehicleId: VehicleId | null) => void
}

const FLEET_BATTERY_STROKE = '#005f96'
const FLEET_SPEED_STROKE = '#765500'
const SELECTED_BATTERY_STROKE = '#146c43'
const SELECTED_SPEED_STROKE = '#2b3a45'
const SELECTED_BAR_FILL = '#e2f5e9'
const SELECTED_BAR_STROKE = '#146c43'
const DEFAULT_BAR_FILL = '#e8f1f8'
const DEFAULT_BAR_STROKE = '#005f96'

function TelemetryTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || payload.length === 0) {
    return null
  }

  return (
    <div className={styles.tooltip}>
      <p>{formatTimestamp(Number(label))}</p>
      {payload.map((item) => {
        const dataKey = String(item.dataKey)
        const isBattery = dataKey.includes('Battery')
        const value = Number(item.value)
        return (
          <p key={dataKey}>
            {String(item.name)}:{' '}
            {isBattery ? formatBatteryPercent(value, 1) : formatSpeedKph(value)}
          </p>
        )
      })}
    </div>
  )
}

export function FleetCharts({
  samples,
  transportStatus,
  vehicles = [],
  selectedVehicleId = null,
  onSelectVehicle,
}: FleetChartsProps) {
  const [windowId, setWindowId] = useState<ChartWindowId>(DEFAULT_CHART_WINDOW_ID)
  const windowOption = getChartWindowOption(windowId)
  const model = buildAnalyticsChartModel(samples, {
    windowMs: windowOption.windowMs,
    maxSamples: windowOption.maxSamples,
    selectedVehicleId,
    vehicles,
  })
  const loading = transportStatus === 'connecting'
  const selectedOverlay = Boolean(model.selectedVehicleLabel)
  const windowLabel = Number.isFinite(model.windowMs)
    ? `the last ${Math.round(model.windowMs / 1000)} seconds`
    : 'all retained samples'

  return (
    <section
      aria-labelledby="fleet-charts-heading"
      className={styles.charts}
      data-latest-critical={String(model.latest?.healthCounts.critical ?? 0)}
      data-sample-count={String(model.points.length)}
      data-selected-vehicle={selectedVehicleId ?? ''}
      data-testid="fleet-charts"
      data-window={windowId}
    >
      <div className={styles.header}>
        <h2 id="fleet-charts-heading">Fleet analytics</h2>
        <p>
          Time series, per-vehicle battery, and status distribution are computed only from
          analytics samples accumulated by the mock engine. Showing {windowLabel}, up to{' '}
          {model.maxSamples} samples.
        </p>
      </div>
      <div className={styles.controls}>
        <div aria-label="Chart time range" className={styles.windowGroup} role="group">
          {CHART_WINDOW_OPTIONS.map((option) => (
            <button
              aria-pressed={windowId === option.id}
              data-testid={`chart-window-${option.id}`}
              key={option.id}
              onClick={() => setWindowId(option.id)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
        <label className={styles.vehicleSelect}>
          Compare vehicle
          <select
            data-testid="chart-vehicle-select"
            onChange={(event) => {
              const nextId = event.target.value
              onSelectVehicle?.(nextId === '' ? null : (nextId as VehicleId))
            }}
            value={selectedVehicleId ?? ''}
          >
            <option value="">Fleet average only</option>
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.displayName}
              </option>
            ))}
          </select>
        </label>
      </div>
      {transportStatus === 'paused' || transportStatus === 'error' ? (
        <p className={styles.state} data-testid="fleet-charts-transport-state">
          {transportStatus === 'paused'
            ? 'Live updates are paused. Showing the last analytics samples.'
            : 'Connection error. Showing the last analytics samples.'}
        </p>
      ) : null}
      {loading ? (
        <p className={styles.state} data-testid="fleet-charts-loading">
          Connecting live samples.
        </p>
      ) : model.points.length === 0 ? (
        <p className={styles.state} data-testid="fleet-charts-empty">
          No analytics samples to display.
        </p>
      ) : (
        <>
          <p className={styles.summary} data-testid="fleet-charts-summary">
            Recent avg battery{' '}
            {formatBatteryPercent(model.latest?.averageBatteryPercent ?? Number.NaN, 1)} · avg speed{' '}
            {formatSpeedKph(model.latest?.averageSpeedKph ?? Number.NaN)} · online{' '}
            {model.latest?.onlineVehicleCount}/{model.latest?.vehicleCount} · samples{' '}
            {model.points.length}
            {model.truncated ? ' · cap applied' : ''}
            {selectedOverlay
              ? ` · ${model.selectedVehicleLabel} ${formatBatteryPercent(model.latest?.selectedBatteryPercent ?? Number.NaN, 1)}`
              : ''}
          </p>
          <figure className={styles.figure}>
            <figcaption>
              {selectedOverlay
                ? `Average battery and speed vs ${model.selectedVehicleLabel}`
                : 'Average battery and average speed time series'}
            </figcaption>
            <div className={styles.chartFrame}>
              <ResponsiveContainer debounce={80} height={240} initialDimension={{ height: 240, width: 640 }}>
                <LineChart data={[...model.points]} margin={{ bottom: 8, left: 8, right: 16, top: 12 }}>
                  <CartesianGrid stroke="#cbd6dd" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="recordedAt"
                    domain={(domain) =>
                      domain[0] === domain[1]
                        ? [domain[0] - 1_000, domain[1] + 1_000]
                        : [domain[0], domain[1]]
                    }
                    minTickGap={24}
                    tickFormatter={formatClock}
                    type="number"
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(value: number) => `${value}%`}
                    width={52}
                    yAxisId="battery"
                  />
                  <YAxis
                    orientation="right"
                    tickFormatter={(value: number) => `${value}`}
                    width={48}
                    yAxisId="speed"
                  />
                  <Tooltip content={TelemetryTooltip} isAnimationActive={false} />
                  <Legend />
                  <Line
                    dataKey="averageBatteryPercent"
                    dot={{ r: 3 }}
                    isAnimationActive={false}
                    name="Avg battery (%)"
                    stroke={FLEET_BATTERY_STROKE}
                    strokeWidth={2}
                    type="monotone"
                    yAxisId="battery"
                  />
                  <Line
                    dataKey="averageSpeedKph"
                    dot={{ r: 3, strokeDasharray: '0' }}
                    isAnimationActive={false}
                    name="Avg speed (km/h)"
                    stroke={FLEET_SPEED_STROKE}
                    strokeDasharray="6 4"
                    strokeWidth={2}
                    type="monotone"
                    yAxisId="speed"
                  />
                  {selectedOverlay ? (
                    <>
                      <Line
                        dataKey="selectedBatteryPercent"
                        dot={{ r: 3 }}
                        isAnimationActive={false}
                        name={`${model.selectedVehicleLabel} battery (%)`}
                        stroke={SELECTED_BATTERY_STROKE}
                        strokeWidth={2}
                        type="monotone"
                        yAxisId="battery"
                      />
                      <Line
                        dataKey="selectedSpeedKph"
                        dot={{ r: 3, strokeDasharray: '0' }}
                        isAnimationActive={false}
                        name={`${model.selectedVehicleLabel} speed (km/h)`}
                        stroke={SELECTED_SPEED_STROKE}
                        strokeDasharray="2 3"
                        strokeWidth={2}
                        type="monotone"
                        yAxisId="speed"
                      />
                    </>
                  ) : null}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </figure>
          <div className={styles.barGrid}>
            {model.vehicleBars.length > 0 ? (
              <figure className={styles.figure}>
                <figcaption>Battery by vehicle from the latest sample</figcaption>
                <div className={styles.chartFrame}>
                  <ResponsiveContainer
                    debounce={80}
                    height={200}
                    initialDimension={{ height: 200, width: 320 }}
                  >
                    <BarChart
                      data={[...model.vehicleBars]}
                      margin={{ bottom: 8, left: 8, right: 8, top: 24 }}
                    >
                      <CartesianGrid stroke="#cbd6dd" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="shortLabel" />
                      <YAxis domain={[0, 100]} tickFormatter={(value: number) => `${value}%`} width={44} />
                      <Tooltip isAnimationActive={false} />
                      <Bar
                        dataKey="batteryPercent"
                        isAnimationActive={false}
                        name="Battery (%)"
                        onClick={(entry) => {
                          const vehicleId = (entry as { vehicleId?: VehicleId }).vehicleId
                          if (vehicleId) {
                            onSelectVehicle?.(vehicleId)
                          }
                        }}
                        strokeWidth={2}
                      >
                        {model.vehicleBars.map((bar) => (
                          <Cell
                            cursor="pointer"
                            fill={bar.selected ? SELECTED_BAR_FILL : DEFAULT_BAR_FILL}
                            key={bar.vehicleId}
                            stroke={bar.selected ? SELECTED_BAR_STROKE : DEFAULT_BAR_STROKE}
                          />
                        ))}
                        <LabelList dataKey="batteryPercent" position="top" />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </figure>
            ) : null}
            <figure className={styles.figure}>
              <figcaption>Vehicle status distribution from the latest sample</figcaption>
              <ul className={styles.healthLegend}>
                {model.healthBars.map((bar) => (
                  <li key={bar.key}>
                    <span aria-hidden="true">{bar.symbol}</span>
                    {bar.label} {bar.value}
                  </li>
                ))}
              </ul>
              <div className={styles.chartFrame}>
                <ResponsiveContainer
                  debounce={80}
                  height={200}
                  initialDimension={{ height: 200, width: 320 }}
                >
                  <BarChart data={[...model.healthBars]} margin={{ bottom: 8, left: 8, right: 8, top: 24 }}>
                    <CartesianGrid stroke="#cbd6dd" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" />
                    <YAxis allowDecimals={false} width={40} />
                    <Tooltip isAnimationActive={false} />
                    <Bar dataKey="value" isAnimationActive={false} name="Vehicles" strokeWidth={2}>
                      {model.healthBars.map((bar) => (
                        <Cell fill={bar.fill} key={bar.key} stroke={bar.stroke} />
                      ))}
                      <LabelList dataKey="value" position="top" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </figure>
          </div>
        </>
      )}
    </section>
  )
}
