# Contributing to Canary

## Branch and PR conventions

1. Create a feature branch from `main`.
2. Keep PRs focused to one concern.
3. Use clear PR titles and include testing notes.

## Commit style

Use concise, imperative commit messages.

Examples:

- `Add scan queue retry handling`
- `Implement report export API`

## Local validation before PR

Run all checks before opening a pull request:

```bash
npm run lint
npm run type-check
npm run test
```

## Code standards

- TypeScript strict mode should remain enabled.
- Avoid breaking public route contracts without migration notes.
- Prefer small, composable helpers over large monolithic functions.
- Add tests for new behavior when possible.

## Pull request checklist

- [ ] Scope is limited and documented
- [ ] Lint/type-check/tests pass
- [ ] New env vars documented in `.env.example` or `.env.production.example`
- [ ] API or behavior changes documented (`README.md` / `docs/API.md`)
