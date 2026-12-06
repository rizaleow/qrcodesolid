# qrcodesolid

QR code components for Solid 2: SVG and canvas renderers, shapes, gradients, a logo with a scan
guard, captions, frames, headless export and payload helpers.

- Package and docs: [`packages/qrcodesolid`](packages/qrcodesolid/README.md)
- Playground: [`apps/playground`](apps/playground) (`bun run dev`)

## Development

Tasks run through [Turborepo](https://turborepo.dev), which caches results per package.
There is no hosted CI: `bun run ci` is the full check, run it before you push or release.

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
`bunx changeset`, then `bunx changeset version`.

## License

MIT © Rizal
