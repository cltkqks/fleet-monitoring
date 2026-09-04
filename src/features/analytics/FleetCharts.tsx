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
import type { AnalyticsSample } from '../../domain/fleet'
import {
  formatBatteryPercent,
  formatClock,
  formatSpeedKph,
} from '../../presentation/formatters'
import type { FleetTransportStatus } from '../../store/fleetStore'
import { formatTimestamp } from '../map/statusPresentation'
import { buildAnalyticsChartModel } from './analyticsViewModel'
import styles from './FleetCharts.module.css'

interface FleetChartsProps {
  readonly samples: readonly AnalyticsSample[]
  readonly transportStatus: FleetTransportStatus
}

function TelemetryTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || payload.length === 0) {
    return null
  }

  return (
    <div className={styles.tooltip}>
      <p>{formatTimestamp(Number(label))}</p>
      {payload.map((item) => {
        const isBattery = item.dataKey === 'averageBatteryPercent'
        const value = Number(item.value)
        return (
          <p key={String(item.dataKey)}>
            {String(item.name)}:{' '}
            {isBattery ? formatBatteryPercent(value, 1) : formatSpeedKph(value)}
          </p>
        )
      })}
    </div>
  )
}

export function FleetCharts({ samples, transportStatus }: FleetChartsProps) {
  const model = buildAnalyticsChartModel(samples)
  const loading = transportStatus === 'connecting'

  return (
    <section
      aria-labelledby="fleet-charts-heading"
      className={styles.charts}
      data-latest-critical={String(model.latest?.healthCounts.critical ?? 0)}
      data-sample-count={String(model.points.length)}
      data-testid="fleet-charts"
    >
      <div className={styles.header}>
        <h2 id="fleet-charts-heading">함대 분석</h2>
        <p>
          시계열과 상태 분포는 Mock 엔진이 축적한 분석 샘플에서만 계산합니다. 최근{' '}
          {Math.round(model.windowMs / 1000)}초, 최대 {model.maxSamples}개 샘플을 표시합니다.
        </p>
      </div>
      {transportStatus === 'paused' || transportStatus === 'error' ? (
        <p className={styles.state} data-testid="fleet-charts-transport-state">
          {transportStatus === 'paused'
            ? '실시간 갱신이 일시 중지되어 마지막 분석 샘플을 표시합니다.'
            : '연결 오류로 마지막 분석 샘플을 표시합니다.'}
        </p>
      ) : null}
      {loading ? (
        <p className={styles.state} data-testid="fleet-charts-loading">
          실시간 샘플을 연결하는 중입니다.
        </p>
      ) : model.points.length === 0 ? (
        <p className={styles.state} data-testid="fleet-charts-empty">
          표시할 분석 샘플이 없습니다.
        </p>
      ) : (
        <>
          <p className={styles.summary} data-testid="fleet-charts-summary">
            최근 평균 배터리{' '}
            {formatBatteryPercent(model.latest?.averageBatteryPercent ?? Number.NaN, 1)} · 평균 속도{' '}
            {formatSpeedKph(model.latest?.averageSpeedKph ?? Number.NaN)} · 온라인{' '}
            {model.latest?.onlineVehicleCount}/{model.latest?.vehicleCount}대 · 샘플{' '}
            {model.points.length}개
            {model.truncated ? ' · 상한 적용' : ''}
          </p>
          <figure className={styles.figure}>
            <figcaption>평균 배터리와 평균 속도 시계열</figcaption>
            <div className={styles.chartFrame}>
              <ResponsiveContainer debounce={80} height={280} initialDimension={{ height: 280, width: 640 }}>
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
                    name="평균 배터리 (%)"
                    stroke="#005f96"
                    strokeWidth={2}
                    type="monotone"
                    yAxisId="battery"
                  />
                  <Line
                    dataKey="averageSpeedKph"
                    dot={{ r: 3, strokeDasharray: '0' }}
                    isAnimationActive={false}
                    name="평균 속도 (km/h)"
                    stroke="#765500"
                    strokeDasharray="6 4"
                    strokeWidth={2}
                    type="monotone"
                    yAxisId="speed"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </figure>
          <figure className={styles.figure}>
            <figcaption>최근 샘플 기준 차량 상태 분포</figcaption>
            <ul className={styles.healthLegend}>
              {model.healthBars.map((bar) => (
                <li key={bar.key}>
                  <span aria-hidden="true">{bar.symbol}</span>
                  {bar.label} {bar.value}대
                </li>
              ))}
            </ul>
            <div className={styles.chartFrame}>
              <ResponsiveContainer debounce={80} height={240} initialDimension={{ height: 240, width: 640 }}>
                <BarChart data={[...model.healthBars]} margin={{ bottom: 8, left: 8, right: 8, top: 24 }}>
                  <CartesianGrid stroke="#cbd6dd" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" />
                  <YAxis allowDecimals={false} unit="대" width={40} />
                  <Tooltip isAnimationActive={false} />
                  <Bar dataKey="value" isAnimationActive={false} name="차량 수" strokeWidth={2}>
                    {model.healthBars.map((bar) => (
                      <Cell fill={bar.fill} key={bar.key} stroke={bar.stroke} />
                    ))}
                    <LabelList dataKey="value" position="top" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </figure>
        </>
      )}
    </section>
  )
}
