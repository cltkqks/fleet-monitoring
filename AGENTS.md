# 저장소 작업 합의

이 저장소는 공개 포트폴리오용 데스크톱 함대 관제 프로토타입이다.

## 보안

- 비공개 입력과 어시스턴트 대화 전문을 저장소에 넣지 않는다.
- 이 프로토타입만 기술한다. 외부 조직 언급을 피한다.
- `private/`, 실제 `.env`, 시크릿을 커밋하지 않는다. `.env.example`만 플레이스홀더를 담는다.
- Git remote 추가와 push는 사용자가 명시할 때만 한다.

## 제품

- Mock 도메인은 [`docs/DECISIONS.md`](./docs/DECISIONS.md)와 [`src/simulation/fleetScenario.ts`](./src/simulation/fleetScenario.ts)와 일치한다.
- 기능 UI는 `fleetScenario`를 직접 import하지 않는다.

## 검증

- 구현 변경: 가까운 단위/통합 테스트를 먼저 실행한다.
- 구현 커밋 전: lint, TypeScript 타입 검사, 단위/통합 테스트, 프로덕션 빌드.
- 기능 마일스톤: Playwright.
- 문서 변경: `npm run docs:check` (제목, 링크).
