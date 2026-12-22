# Contributing

## Setup

```bash
pnpm install
pnpm dev
```

## Checks

Run before opening a pull request:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Guidelines

- Keep the core playground zero-chrome by default; new UI surfaces should be opt-in.
- Avoid unnecessary runtime dependencies in `@frontmattercode/react`.
- Include unit tests in `packages/react/src/compiler/__tests__/` for compiler, loader, or capability changes.
