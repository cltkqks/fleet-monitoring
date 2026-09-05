# 아키텍처

이 문서는 현재 구현을 설명한다. [`docs/DECISIONS.md`](./docs/DECISIONS.md) ADR-001부터 ADR-013을 따른다.

## 소스 트리

`public/` 디렉터리는 없다. 진입점은 [`index.html`](./index.html) → [`src/main.tsx`](./src/main.tsx)이다.

```text
.
├── index.html
├── src/
│   ├── main.tsx                 # StrictMode, BrowserRouter, 토큰 + 전역 CSS
│   ├── vite-env.d.ts            # 공개 지도 설정 + 개발 진단 타입
│   ├── app/
│   │   ├── App.tsx              # 라우트: /, /fleet, /insights, /operations, *
│   │   ├── AppLayout.tsx        # skip link, Header, 유틸리티 바, main, FleetRuntime
│   │   ├── ErrorBoundary.tsx
│   │   └── FleetRuntime.tsx     # 참조 카운트 저장소 마운트
│   ├── components/
│   │   ├── Header.tsx           # Fleet / Insights / Operations
│   │   ├── ConnectionStatus.tsx
│   │   ├── GlobalNoticeRegion.tsx
│   │   └── transportPresentation.ts
│   ├── domain/                  # 공유 계약, reducer, 불변식, 명령/운영 규칙
│   ├── simulation/              # 시드, PRNG, 시나리오, 명령 물리
│   ├── repositories/            # FleetRepository + MockFleetRepository
│   ├── store/                   # Zustand domain / transport / ui + selector
│   ├── presentation/formatters.ts  # Asia/Seoul 일시, 속도, 배터리
│   ├── pages/                   # FleetPage, InsightsPage, OperationsPage, NotFoundPage
│   ├── features/
│   │   ├── map/                 # MapLibre 어댑터, 레이어, 범례, FleetMonitor
│   │   ├── vehicles/            # KPI, 필터, 표, 배지, 상세
│   │   ├── demo/                # MockDemoControls
│   │   ├── alerts/              # 실시간 배너, 이력, 질의
│   │   ├── analytics/           # Recharts 뷰 모델 + 차트
│   │   ├── commands/            # 패널, 확인 대화상자
│   │   └── operations/          # 정비 일정
│   ├── styles/                  # tokens.css, global.css
│   └── test/                    # Vitest 설정, MapLibre stub, 차량 팩토리
├── tests/e2e/                   # Playwright 스펙
├── scripts/                     # docs:check
└── docs/                        # ADR
```

`src/pages/PagePlaceholder.tsx`는 사용하지 않는다. 기능 UI는 `src/simulation/fleetScenario.ts`를 import하면 안 된다.

컴포넌트 책임:

| 모듈 | 역할 |
|---|---|
| `App` | 라우트 표만 |
| `AppLayout` | 셸 랜드마크, `FleetRuntime`, 연결 상태, 실시간 알림 영역 |
| `FleetPage` / `FleetMonitor` | KPI → Mock 데모 → 지도 → 목록/상세/명령 |
| `FleetMap` + `createFleetMapView` | MapLibre 인스턴스, 소스, 클릭, 팝업, 카메라 |
| `InsightsPage` | `FleetCharts` + `AlertHistory` |
| `OperationsPage` | `OperationsSchedule` |
| `mockFleetRepository` / `fleetStore` | `fleetStore.ts`의 프로세스 전역 싱글톤 |

의존 방향: `pages` → `features` → `store` / `domain` / `presentation`. `store` → `repositories` → `simulation` + `domain`. `features`는 store 액션을 통하지 않고 `MockFleetRepository`를 import하지 않는다.

## 데이터 흐름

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

1. `createFleetScenario({ seed, now, random })`가 차량 12대, 궤적, 초기 알림, 분석 샘플 1개, 정비 행 12개, 빈 명령을 만든다.
2. `MockFleetRepository`가 그 스냅샷, PRNG, 대기 명령 큐, interval을 소유한다.
3. `createFleetStore(repository, scenarioController)`가 `domain`(스냅샷), `transport`(`stopped` \| `connecting` \| `live` \| `paused` \| `error`), `ui`(`selectedVehicleId`, `acknowledgedAlertIds`)를 보유한다.
4. `createFleetRuntime`은 첫 `mount()`에서 `transport=connecting`, `subscribe(applyBatch)`, `start()`, `transport=live`이다. 각 배치는 `applyFleetEventBatch`와, 축출된 알림의 확인 ID 정리이다.
5. 뷰는 `useFleetStore(selector)`로 읽는다. 선택과 확인은 `ui`만 갱신한다. `sendCommand` / `updateOperation` / `triggerScenario` / pause / resume은 저장소를 호출하고, 도메인 변경은 배치로 돌아온다.

UI 필터(차량, 알림, 운영 질의)는 Zustand가 아니라 기능의 React 상태이다.

## 실시간 처리

- 기본 간격: 1000ms (`DEFAULT_INTERVAL_MS`). `setIntervalMs`는 단일 핸들을 멈추고 다시 시작하며, 두 번째 타이머를 추가하지 않는다.
- `start` / `stop` / unsubscribe는 멱등이다. `subscribe`는 그 리스너를 한 번 삭제하는 함수를 반환한다.
- `FleetRuntime`은 React 마운트를 참조 카운트한다. StrictMode 이중 마운트는 마지막 cleanup까지 interval 하나와 리스너 하나를 유지한다. `import.meta.hot.dispose`는 `fleetRuntime.dispose()`를 호출한다.
- 일시 중지: `repository.stop()`; 리스너는 유지; `transport.status='paused'`; 마지막 스냅샷과 `lastBatchAt`은 남는다; `live`가 아니면 UI에서 명령과 운영 변경을 비활성화한다. `applyBatch`는 paused를 `live`로 덮지 않고 `lastBatchAt`만 갱신한다. 재개: `connecting` → `start()` → `live`, 또는 throw 시 `error`.
- Tick: 온라인 차량은 `vehicle-updated`(`cause: 'tick'`)와 `analytics-sampled` 하나를 낸다. 오프라인 차량은 그 tick에서 빠진다. 시나리오 전이는 한 배치에 `vehicle-updated`(`cause: 'scenario'`), `vehicle-health-changed`, `alert-raised`를 낸다.
- 오프라인 규칙: idle, 속도 0, 통신 `offline`, 센서 `unavailable`, 명시적 트리거까지 stale `lastUpdatedAt` / 위치.
- `src/domain/invariants.ts`와 `fleetReducer.ts`의 상한: 궤적 60, 알림 100, 분석 120, 명령 50. 명령은 별도 pending 맵을 써서 이력 축출이 진행 중 결과를 떨어뜨리지 못하게 한다.
- 개발 전용 `window.__fleetDiagnostics`는 리스너 수, interval, 이력 길이를 노출한다. 프로덕션 빌드는 정의하지 않는다.
- 개발 전용 `window.__fleetMapDiagnostics`는 Playwright용 렌더된 마커 점과 카메라 이동을 노출한다. `FleetMap`은 unmount 시 제거한다.
- WebSocket 재연결 루프는 없다. Mock `error` transport 상태는 끊긴 소켓이 아니라 start/resume 예외이다.

## 지도와 선택 동기화

단일 선택 필드: `ui.selectedVehicleId`.

기록자: 지도 레이어 클릭(`fleet-vehicle-markers`와 heading chevron `fleet-vehicle-headings`), 차량 표(클릭 / Arrow / Enter / Space), Mock 데모 `onSelectTarget`, 실시간 배너 **차량 보기**, 알림 이력 행, 운영 행. 팝업 닫기는 선택을 지운다.

판독자: 선택된 마커 아이콘, 팝업, `VehicleList` 강조, `VehicleDetailPanel`, 선택 궤적 GeoJSON, 운영 폴백(`selectedItemId` 아니면 `selectedVehicleId` 아니면 첫 가시 행).

지도는 항상 `orderedVehicles`(id 정렬된 전체 12대)를 그린다. 목록 필터는 마커를 숨기지 않는다. 필터로 가려진 선택은 마커와 상세를 유지하고 초기화 안내를 보여준다.

소스 `fleet-vehicles`와 `fleet-vehicle-trail`은 한 번 만들고, tick은 `setData`를 쓴다. 건강 심볼 레이어는 회전하지 않고, heading chevron만 `headingDegrees`로 회전한다. 초기 카메라 fit은 `styleReady`와 비어 있지 않은 차량 스냅샷 둘 다로 게이트되어, 어느 도착 순서든 동작한다. 명시적 **Fit to fleet** / **View selected vehicle**가 이후 다시 맞춘다. 스타일 실패는 `{ diff: false }`로 스타일을 바꿔, MapLibre의 미완성 스타일 diff 경고를 피하고 `style.load` 후 차량 레이어를 유지한다.

Playwright는 로컬 배경 전용 기본 스타일을 제공하고, 예상하지 않은 외부 요청을 거부하며, 마커 클릭 전에 MapLibre의 렌더된 feature 점을 질의한다. 별도 테스트는 기본 스타일이 503을 반환하게 강제하고, 프로세스 안에서 Carto 타일을 stub하며, 공개 네트워크 없이 폴백 문구, 마커 12개, 팝업, 선택을 검증한다.

## 명령 상태 전이

```mermaid
stateDiagram-v2
  [*] --> queued: sendCommand
  queued --> sent: next tick
  sent --> succeeded: online, not timed out
  sent --> failed: offline or 3 ticks after sent
```

- 카탈로그: `emergency-stop`과 `return-to-base`는 `high`, `reroute`는 `low` (`src/domain/commands.ts`).
- UI: 고위험은 `ConfirmCommandDialog`를 열고 **실행** 전까지 저장소를 호출하지 않는다. **취소**가 먼저 포커스된다. 저위험 `reroute`는 즉시 `sendCommand`를 호출한다.
- 저장소: 차량당 두 번째 진행 중 명령을 거부한다. 오프라인은 예정 `failed`로 큐에 넣고, 나머지는 예정 `succeeded`이다. 큐 다음 첫 tick: `queued` → `sent`. 이후: 성공은 `applySuccessfulCommand`를 적용한다 (긴급 정지 hold/속도 0; 기지 복귀는 depot 방향 heading; 경로 변경은 hold 해제). 실패는 텔레메트리를 바꾸지 않고 `command-failed`를 올린다. 시간 초과: `sent` 이후 `COMMAND_TIMEOUT_TICKS = 3`.
- UI 문구: 처리 대기 / 전송 완료 · 결과 대기 / 처리 성공 / 처리 실패. 진행 중이거나 `transportStatus !== 'live'`이면 비활성화.

운영 전이는 `src/domain/operations.ts`의 별도 표이다 (`scheduled` → `in-progress`/`blocked`/`completed` 등)이며 같은 `vehicleId`에 겹침 검사가 있다.

## 결정과 trade-off

| 주제 | 선택 | 비용 |
|---|---|---|
| 세 라우트 | 관제는 `/fleet`에 두고, 이력/차트와 정비는 각자 집이 있다 | 데모에서 추가 내비게이션 |
| Mock 도메인 하나 | 모순된 fixture 없음 | 어댑터가 유일한 쓰기 경로여야 한다 |
| 건강 ≠ 이동 | 필터와 KPI가 모호하지 않다 | 설명할 요약 가족 둘 |
| 상한 있는 이력 | 긴 실행이 메모리를 누수하지 않는다 | 가장 오래된 알림/명령이 떨어지고 UI 확인은 정리된다 |
| 키 없는 MapLibre | 토큰 없이 로컬 시작 | 공개 타일 장애; 큰 번들 |
| GeoJSON `setData` | HTML Marker 재생성보다 깜박임이 적다 | Vitest가 MapLibre를 stub해야 한다 |
| 결정적 E2E 지도 스타일 | 재현 가능한 캔버스/네트워크 어서션; 명시적 폴백 테스트 | 공개 제공자 렌더는 여전히 수동 브라우저 검사가 필요하다 |
| `window.confirm`가 아닌 확인 대화상자 | 차량/영향 명시, 포커스 트랩, 테스트 가능 | 밀도 높은 1280×720 패널에 추가 UI |
| 2 tick 명령 결과 | 운영자가 queued/sent를 본다 | 서두른 데모는 약 2초 idle처럼 보인다 |
| 결정적 명령 실패 | 오프라인 + 강제 트리거만; 무작위 전송 실패 제거 | 무작위 전송 flake 없음 |
| 정비만 운영 | 데모 축 하나 | 모델에 충전/배차 타입이 있으나 시드하지 않는다 |
| 일시 중지가 스냅샷을 유지 | 빈 데이터가 아니라 일시 중지된 transport처럼 보인다 | 변경을 명시적으로 비활성화해야 한다 |
| 최소 1024px | 정직한 데스크톱 범위 | 모바일 레이아웃 없음 |
| 무거운 라이브러리 늦게 설치 | 초기 lockfile이 작게 유지됐다 | 시점을 위한 ADR이 필요했다 ([ADR-007](./docs/DECISIONS.md)) |

거부한 대안은 [`docs/DECISIONS.md`](./docs/DECISIONS.md)의 ADR별 목록에 있다.

## 실시간 어댑터 교체

유지:

- `src/domain/*` 타입, reducer, 불변식
- Zustand store 형태와 selector
- 기능 뷰

교체:

- `src/repositories/FleetRepository.ts`의 `FleetRepository` 구현으로 `MockFleetRepository`를 바꾼다: `getSnapshot`, `subscribe`, `start`, `stop`, `isRunning`, `getIntervalMs` / `setIntervalMs`, `sendCommand`, `updateOperation`.
- `src/store/fleetStore.ts`의 생성 (`mockFleetRepository`, `createFleetStore`, `createFleetRuntime`). `FleetScenarioController` (`triggerScenario`, `advanceOneTick`)는 Mock 전용이며 실제 어댑터에 두지 않는다. `MockDemoControls`를 숨기거나 그 액션을 no-op한다.
- clock/scheduler 주입은 테스트 관심사로 남는다. WebSocket 클라이언트는 `setInterval` 대신 네트워크 이벤트를 쓴다.
- 지도 스타일 URL은 `VITE_*` 공개 설정으로 남는다. 실제 백엔드는 그 변수에 시크릿을 요구하면 안 된다.

현실적인 교체는 서버 메시지를 `FleetEventBatch`(`vehicle-updated`, `vehicle-health-changed`, `alert-raised`, `analytics-sampled`, `command-status-changed`, `operations-item-updated`)로 매핑하고 같은 reducer로 적용해 KPI, 지도, 목록, 알림, 차트, 명령, 운영이 일관되게 한다.
