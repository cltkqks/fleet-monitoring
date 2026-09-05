# Repository working agreement

This repository is a public-portfolio desktop fleet operations prototype.

## Security

- Keep unpublished inputs and full assistant transcripts out of the repo.
- Describe only this prototype; avoid references to external organizations.
- Do not commit `private/`, a real `.env`, or secrets. `.env.example` may hold placeholders only.
- Add a Git remote and push only when the user explicitly asks.

## Product

- The mock domain must match [`docs/DECISIONS.md`](./docs/DECISIONS.md) and [`src/simulation/fleetScenario.ts`](./src/simulation/fleetScenario.ts).
- Feature UI must not import `fleetScenario` directly.

## Verification

- Implementation changes: run the nearest unit/integration tests first.
- Before an implementation commit: lint, TypeScript typecheck, unit/integration tests, production build.
- Feature milestones: Playwright.
- Documentation changes: `npm run docs:check` (headings, links).
