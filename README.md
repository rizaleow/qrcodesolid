# qrcodesolid

QR code components for Solid 2: SVG and canvas renderers, shapes, gradients, a logo with a scan
guard, captions, frames, headless export and payload helpers.

- Package and docs: [`packages/qrcodesolid`](packages/qrcodesolid/README.md)
- Live playground: https://rizaleow.github.io/qrcodesolid/ (source: [`apps/playground`](apps/playground), `bun run dev`)
- For agents: https://rizaleow.github.io/qrcodesolid/llms.txt

## Development

Tasks run through [Turborepo](https://turborepo.dev), which caches results per package.
`bun run ci` is the full local check. The pre-push hook runs it. GitHub Actions runs the same checks
except the browser tests.

```sh
bun install
bunx playwright install chromium   # once, for the browser tests
bun run ci                         # format, lint, typecheck, test, browser test, build, lint:pkg, size
bun run dev                        # playground at http://127.0.0.1:13000
bun run bench                      # vitest bench, version 40 (not cached)
```

Single tasks: `bun run build`, `bun run test`, `bun run test:browser`, `bun run typecheck`,
`bun run lint:pkg`, `bun run size`. Scope one with `bunx turbo run <task> --filter qrcodesolid`.

Releases use [Changesets](https://github.com/changesets/changesets): add a file with
`bunx changeset` in each pull request. After merge, the release workflow opens a
"chore: release packages" pull request. Merging it publishes to npm with provenance.
See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT © Rizal Rinaldi
