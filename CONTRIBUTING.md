# Contributing to AnalySoft

Thank you for contributing to **AnalySoft**!

## Development Setup

```bash
pnpm install
pnpm --filter @analysoft/api exec prisma generate
pnpm build
pnpm start
```

## Running Tests & Quality Checks

```bash
# Core engine (Health, Neural, Advisor, UML) with coverage
pnpm --filter @analysoft/core test:cov

# Binary inspector with coverage
pnpm --filter @analysoft/binary-inspector test:cov

# Web UI tests & typecheck
pnpm --filter @analysoft/web exec tsc --noEmit
pnpm --filter @analysoft/web test

# API build & unit tests
pnpm --filter @analysoft/api build
pnpm --filter @analysoft/api test
```

## Coding Guidelines

1. **Local-first & zero telemetry:** Never send user source code, file paths, or binary contents to external servers.
2. **Keep modules small and maintainable:** Aim for focused functions (< 50 lines), low cyclomatic complexity (`CC <= 13` in core/backend, `CC <= 22` in UI), and **0 circular dependencies**.
3. **Dogfood AnalySoft:** Run AnalySoft against its own repository and keep every file at `healthScore >= 80` with `0` cycles.
4. **Tests required:** Include unit tests for new features and regression tests for bug fixes.
5. **Commit style:** Follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`).

