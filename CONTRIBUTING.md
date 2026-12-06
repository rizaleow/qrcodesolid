# Contributing

## Setup

```sh
mise install                         # bun and node versions from mise.toml
bun install
bunx playwright install chromium    # once, for the browser tests
bun run dev                          # playground at http://127.0.0.1:13000
```

## Check your change

`bun run ci` runs format, lint, typecheck, tests, browser tests, build, `lint:pkg` and size
limits. The pre-push hook runs it. GitHub Actions runs the same checks except the browser tests.

Read [AGENTS.md](AGENTS.md) before you change components: Solid 2 differs from 1.x and React.
[GLOSSARY.md](GLOSSARY.md) names the stages of the pipeline.

## Pull requests

- Branch names: `<prefix>/<description>`, for example `fix/caption-overflow`.
- Commit and PR titles: `<prefix>: <description>`, lowercase, imperative, under 72 characters.
  Prefixes: `feat` `fix` `refactor` `docs` `test` `chore` `perf` `style` `build` `ci` `revert`.
- Add a changeset for any change that affects the published package: `bunx changeset`.
- Add a test with each fix or feature.

## Releases

Maintainers only. Merge the "chore: release packages" pull request. The release workflow
publishes to npm with provenance and creates the GitHub release.
