# qrcodesolid

QR code components for Solid 2: SVG and canvas renderers, shapes, gradients, a logo with a scan
guard, captions, frames, headless export and payload helpers.

- Package and docs: [`packages/qrcodesolid`](packages/qrcodesolid/README.md)
- Playground: [`apps/playground`](apps/playground) (`bun run --filter playground dev`)

## Development

```sh
bun install
bun run format:check && bun run lint && bun run typecheck
bun run test && bun run test:browser   # browser tests need: bunx playwright install chromium
bun run build
bun run --filter qrcodesolid lint:pkg  # publint + attw
bun run --filter qrcodesolid size      # size-limit budgets
bun run --filter qrcodesolid bench     # vitest bench, version 40
```

Releases use [Changesets](https://github.com/changesets/changesets): add a file with
`bunx changeset`, then `bunx changeset version`.

## License

MIT © Rizal
