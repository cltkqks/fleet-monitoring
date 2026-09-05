# Fleet Monitoring

A desktop **fleet operations console**: live map, KPIs, alerts, charts, simulated vehicle commands, and a maintenance schedule. One seeded mock engine drives every screen. There is no backend and all data is simulated locally.

The running UI is English. Times use Asia/Seoul.

## 이 프로젝트

시드가 고정된 Mock 엔진 하나가 가상 `Haedam` 시험 구역의 가상 차량 12대를 공급한다.

- `/fleet` — KPI, 실시간 MapLibre 지도, 검색 가능한 목록, 공유 선택, 텔레메트리 상세, 실시간 알림, 시뮬레이션 명령
- `/insights` — 같은 이벤트의 알림 이력과 Recharts 시계열
- `/operations` — 같은 차량 ID의 정비 일정

구조와 데이터 흐름은 [`ARCHITECTURE.md`](./ARCHITECTURE.md)에, 채택한 결정은 [`docs/DECISIONS.md`](./docs/DECISIONS.md)에 있다.

## 사전 요구 사항

- Node.js `24.18.1` ([`.nvmrc`](./.nvmrc); `package.json` engines: `>=24.18.1 <25`)
- npm `11.16.0` 또는 호환 버전 (`package.json` engines: `>=11.16.0 <12`)
- 지도용 WebGL이 있는 데스크톱 브라우저
- 기본 OpenFreeMap Positron 스타일 `https://tiles.openfreemap.org/styles/positron`의 첫 지도 로드에 네트워크가 필요하다. 스타일 또는 타일이 실패하면 Carto 래스터(`https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png`), 이어서 배경만 있는 스타일로 폴백한다. 차량 마커는 남는다. `VITE_*`에 시크릿을 넣지 않는다. Vite가 브라우저에 노출한다.

## 로컬 실행

`.env` 파일은 필요하지 않다.

```sh
nvm use
npm ci
npm run dev
```

Vite 8은 [`vite.config.ts`](./vite.config.ts)에 `server.port`가 없으므로 URL은 `http://localhost:5173/`이다. `/`는 `/fleet`으로 리다이렉트한다. `/insights`, `/operations`도 있다. 알 수 없는 경로는 404를 렌더한다.

선택: [`.env.example`](./.env.example)을 `.env`로 복사하고 `VITE_MAP_STYLE_URL` 또는 `VITE_MAP_TILE_URL`을 다른 **공개·키 없는** 스타일 또는 래스터 템플릿으로 설정한다. 둘 다 비워 두면 OpenFreeMap을 유지한다.

`npm ci`는 레지스트리 접근이 필요하다. Playwright는 `npm run dev -- --host 127.0.0.1 --port 4173`으로 `http://127.0.0.1:4173`을 쓰며, 기본 개발 URL과는 별개다.

## 검증

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
npm run verify
npm run docs:check
```

`verify`는 lint, 타입 검사, Vitest, 프로덕션 빌드, Playwright를 그 순서로 실행한다. `docs:check`는 README/아키텍처 제목, 패키지 스크립트, 로컬 Markdown 링크를 검사한다.

| 스크립트 | 명령 | 역할 |
|---|---|---|
| `npm run lint` | `eslint .` | ESLint flat config |
| `npm run typecheck` | `tsc -b --pretty false` | 엄격 TypeScript 프로젝트 빌드 |
| `npm run test` | `vitest run` | 단위/통합 테스트 (JSDOM; `maplibre-gl`은 stub) |
| `npm run build` | `tsc -b && vite build` | 프로덕션 번들 |
| `npm run test:e2e` | `playwright test` | Chromium; 포트 4173에서 Vite를 시작하고 프로세스 내 결정적 지도 스타일을 제공한다 |
| `npm run docs:check` | `node scripts/check-docs.mjs` | 문서 제목과 링크 |

Playwright Chromium이 없으면 한 번 설치한다 (`npx playwright install chromium`). Vitest는 WebGL을 호스팅할 수 없다.

## 기술 스택

| 라이브러리 | 고정 버전 | 사용 이유 | 사용하지 않은 대안 |
|---|---|---|---|
| React | `19.2.8` | 세 라우트와 하나의 store 기반 셸 | 메타프레임워크는 이 클라이언트 전용 프로토타입에 서버/배포 범위를 더한다 ([ADR-007](./docs/DECISIONS.md)) |
| TypeScript | `6.0.3` | 도메인, 어댑터, UI의 엄격 타입 | TypeScript 7은 당시 `typescript-eslint` `8.68.0`이 6.0.x까지만 지원한다고 선언해 거부했다 |
| Vite | `8.2.2` | 개발 서버와 프로덕션 번들러 | — |
| React Router DOM | `7.18.3` | `/fleet`, `/insights`, `/operations`, `/` 리다이렉트, 404 | 한 거대 페이지는 관제를 과밀하게 하고, 위젯마다 라우트를 두면 탐색이 느려진다 ([ADR-002](./docs/DECISIONS.md), [ADR-013](./docs/DECISIONS.md)) |
| Zustand | `5.0.15` | 좁은 selector를 쓰는 domain / transport / UI 슬라이스 | Redux Toolkit은 이 인메모리 시뮬레이터에 더 무겁다 ([ADR-001](./docs/DECISIONS.md)) |
| MapLibre GL JS | `6.6.0` | 키 없는 벡터 지도, GeoJSON `setData` 갱신 | Mapbox는 토큰이 필요하고, `react-map-gl`은 지도 어댑터를 mock하기 어렵게 해 건너뛰었다 ([ADR-009](./docs/DECISIONS.md)) |
| Recharts | `3.10.1` | `/insights`의 선·막대 차트 | 차트 전용 fixture는 거부했다 ([ADR-011](./docs/DECISIONS.md)) |
| react-is | `19.2.8` | Recharts peer | 차트와 함께만 설치 |
| CSS custom properties + CSS Modules | — | 두 번째 스타일 언어 없이 토큰과 컴포넌트별 CSS | Tailwind는 뒤로 미뤘다 ([ADR-007](./docs/DECISIONS.md)) |
| Vitest + React Testing Library + JSDOM | `4.1.11` / `16.3.3` / `30.0.1` | 도메인, reducer, 기능 테스트 | Vitest 안에서 실제 MapLibre를 구동하는 것은 WebGL 없이 불가능하다 |
| Playwright | `1.62.1` | 라우트, 지도, 모니터, insights, 명령, 운영, 통합 흐름 | Cypress는 이를 중복한다 ([ADR-001](./docs/DECISIONS.md)) |
| npm | engines `>=11.16.0 <12` | `npm ci`로 lockfile만 설치 | — |

MapLibre, Zustand, Recharts는 각 기능을 쓰는 증분에서만 설치했다.

## 기능

- **지도.** `/fleet`은 `createFleetMapView`를 통해 MapLibre를 마운트한다. 기본 스타일은 OpenFreeMap Positron이다. 스타일/타일 오류는 Carto 래스터, 이어서 배경으로 저하된다. 차량 12대는 GeoJSON 소스 `fleet-vehicles`로 렌더되고, tick은 `setData`를 호출한다. 건강 상태는 축 정렬된 색·캔버스 도형·범례 텍스트·접근성 라벨로 구분한다 (`Normal` circle, `Warning` triangle, `Critical` diamond, `Offline` ring). 진행 방향은 같은 소스의 heading chevron 레이어(`fleet-vehicle-headings`)가 `headingDegrees`로만 회전한다. 마커 클릭, 목록, 키보드, 팝업, 상세는 `ui.selectedVehicleId`를 공유한다. 선택 궤적은 소스 `fleet-vehicle-trail`(최대 60점)을 쓴다. 잘못된 WGS84 점은 생략한다. 초기 카메라 fit은 로드된 스타일과 첫 차량 스냅샷을 모두 기다린다. 이후 fit은 **Fit to fleet** / **View selected vehicle**에서만 발생한다.
- **관제.** KPI 스트립 `Fleet status`는 `selectFleetSummary`를 쓴다. 건강과 이동은 독립이며 각각 합이 12이다. 표는 ID, 이름, 건강, 속도, 배터리, Asia/Seoul 마지막 갱신을 나열한다. 상태 필터와 ID/이름 검색은 로컬에서 조합한다. 지도는 전체 함대를 계속 보여준다. 선택 행이 필터로 가려져도 선택은 유지되고 안내가 표시된다. tick은 새로고침 없이 행을 갱신한다. 오프라인 행은 stale로 남고 깜박이지 않는다. 상세는 배터리, 속도, 통신, LiDAR, 카메라, 측위, 좌표, heading, 마지막 갱신을 보여준다.
- **알림.** 마운트 이후의 새 `alert.id`는 유틸리티 바 live region에 한 번 나타난다 (큐 상한 5). 스냅샷 알림은 토스트하지 않는다. 우선순위는 심볼과 텍스트와 함께 `Info` / `Warning` / `Critical`이다. `/insights` 이력은 시각, 차량, 분류, 우선순위, 메시지를 나열한다. 필터는 우선순위, 분류, 확인 상태, 텍스트를 조합한다. 확인은 UI 슬라이스 상태만이다. 실시간 또는 이력 알림을 선택하면 `selectedVehicleId`를 쓰고 `/fleet`을 연다.
- **분석.** `/insights` 차트는 120초 창과 표시 상한 60샘플로 `selectAnalytics`를 쓴다. 선 차트: 평균 배터리(%)와 속도(km/h). 막대 차트: 최신 건강 건수. 애니메이션은 끈다. 오프라인 차량은 평균에서 제외하고, 건강 건수는 독립을 유지한다. 빈/로딩/일시 중지 문구는 명시적이다.
- **명령.** 상세 패널 **Remote commands · simulation**은 Emergency stop, Return to base (high risk), Reroute (low risk)를 제공한다. 고위험은 **Confirm high-risk mock command**를 연다. 기본 초점은 **Cancel**이고 Escape / Cancel / Execute를 지원한다. 코드 상태는 `queued` → `sent` → `succeeded`/`failed`이며, UI는 Queued → Sent · awaiting result → Succeeded/Failed로 표시한다. 진행 중 중복 전송은 거부한다. 오프라인 차량은 실패한다. `sent` 명령은 3 tick 후 시간 초과한다. 성공한 긴급 정지는 `commandHold: 'stopped'`, 속도 0, idle, `command-applied` 알림을 설정한다. 진행 중이거나 transport가 `live`가 아니면 버튼을 비활성화한다.
- **운영.** `/operations`는 정비 일정이다. 차량당 1건씩 12건, 종류 `maintenance`. 필터, 검색, 상세, 어댑터 기반 상태 변경(`Scheduled` / `In progress` / `Blocked` / `Completed`)은 겹침/날짜 가드를 쓴다. 행을 선택하면 `ui.selectedVehicleId`를 쓴다.
- **데모와 일시 중지.** `/fleet`의 **Demo only · Mock**은 `vehicle-01`을 대상으로 한다: **1 Prepare normal**, **2 Switch to warning**, **3 Critical + alert**, **4 Open alerts & charts**. **Pause live**는 interval을 멈추고 마지막 스냅샷을 유지하며, 화면을 일시 중지로 표시하고 **Resume live**까지 변경 명령을 비활성화한다.

## Mock 데이터

유일한 소스: [`MockFleetRepository`](./src/repositories/MockFleetRepository.ts)를 통한 [`src/simulation/fleetScenario.ts`](./src/simulation/fleetScenario.ts). 기능 UI는 시나리오 모듈을 import하지 않는다. 시드 `fleet-monitoring-session-03`, tick 간격 1000ms, 주입 가능한 clock/scheduler.

서비스 구역 `haedam-test-district` / `Haedam autonomous driving test district`, 경계 남 37.37, 북 37.45, 서 127.06, 동 127.16.

인덱스별 초기 건강 (vehicle-01 … vehicle-12): normal, normal, warning, normal, critical, normal, offline, normal, warning, normal, offline, normal (7 / 2 / 1 / 2). 표시 이름은 `Haedam 01` … `Haedam 12`. 오프라인 차량은 idle, 속도 0, 센서 `unavailable`이며 이후 `vehicle-updated` tick을 내지 않는다.

상한: 궤적 차량당 위치 60, 알림 100, 분석 샘플 120, 명령 50, 실시간 배너 5, 차트 표시 120초 안 60샘플.

시나리오 / 시드 사용:

- 프로덕션 런타임은 기본 시드와 `Date.now()`로 `new MockFleetRepository()`를 쓴다.
- 테스트는 `seed`, `clock`, `scheduler`를 넘긴다 (`src/simulation/fleetScenario.test.ts`, `src/repositories/MockFleetRepository.test.ts`).
- 데모 트리거는 `FleetScenarioController.triggerScenario`를 호출한다 (`normal`, `warning`, `critical-alert`, `offline`, `command-success`, `command-failure`).

타입은 [`src/domain/fleet.ts`](./src/domain/fleet.ts)에 있다. 예시 형태 (라이브 시드의 좌표는 vehicle-01 격자 원점 `37.382, 127.075` 주변 PRNG jitter이며 하드코딩이 아니다):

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

스냅샷 재현: 같은 `now`와 그 시드의 새 `SeededRandom`으로 `createFleetScenario({ seed: 'fleet-monitoring-session-03', now })`.

## 한계와 다음 단계

- 실제 WebSocket, HTTP API, 인증, 명령/운영 백엔드 없음. 교체 경계는 `FleetRepository`이다 ([ARCHITECTURE.md](./ARCHITECTURE.md)).
- `public/` 정적 자산 디렉터리가 없다. 앱 진입은 [`index.html`](./index.html)과 `src/`이다.
- `src/pages/PagePlaceholder.tsx`는 초기 셸의 미사용 잔여물이다.
- 뷰포트: 1440×900, 1280×720, 1024×900을 검증했다. 1024px 미만 너비는 범위 밖이다. 1024px에서는 메인 작업 공간이 내부 스크롤한다.
- 지도 타일은 공개 호스트에 의존한다. 타일 없는 긴 세션은 설득력이 떨어지지만, 폴백에서도 마커는 상호작용한다. 공개 OpenFreeMap 스타일은 업스트림 `highway-shield` 필터 경고를 낼 수 있다. 결정적 Playwright 커버리지는 그 제공자에 의존하지 않는다.
- 프로덕션 JS 청크가 500kB를 넘는다 (MapLibre + Recharts). 코드 분할은 하지 않았다.
- Mock 명령이 `queued`/`sent`를 떠나려면 시뮬레이션 tick 2회(~2초)가 걸린다.
- 프로파일러 기반 프레임 시간 예산은 없다.

가능한 다음 단계: `MockFleetRepository`를 WebSocket 어댑터로 교체, 지도/차트 청크 분할, `PagePlaceholder` 삭제, 프로파일러 기반 프레임 시간 예산 추가.

## 데모

1. `npm run dev` → 너비 ≥1024px에서 `http://localhost:5173/fleet`. 가능하면 타일용 네트워크를 연다.
2. **Fleet status**(차량 12대, 건강 4종 건수)과 지도를 가리킨다.
3. **Demo only · Mock**: **1 Prepare normal** → **2 Switch to warning** → **3 Critical + alert**. Haedam 01의 KPI, 마커, 행, 상세, 실시간 배너를 확인한다.
4. **4 Open alerts & charts**. 최신 알림과 건강 막대가 `vehicle-01` / Critical을 공유한다.
5. 내비게이션 **Operations**. 공유 선택은 여전히 `vehicle-01`. **Fleet**로 돌아온다.
6. **Emergency stop** → 대화상자 **Execute** → 약 2초 대기 → Succeeded, `0.0 km/h`, 실시간 `Command applied`.
7. 선택: **Pause live** / **Resume live**.

Mock 패널을 제품 제어로 소개하지 않는다. 타일이 실패하면 폴백 베이스맵의 마커로 계속한다.
