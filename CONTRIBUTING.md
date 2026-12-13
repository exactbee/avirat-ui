# Contributing to Avirat UI

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Set up

You need [Bun](https://bun.sh) 1.2 or newer.

```sh
git clone https://github.com/exactbee/avirat-ui.git
cd avirat-ui
bun install
bun run build
bun test
```

## Before you send a pull request

- `bun run typecheck` and `bun test` pass. The tests include axe accessibility checks and a contrast check of every theme in light and dark mode.
- New components follow the house rules: native elements and real labels first, full keyboard support, 44px touch targets, a `data-av` name on the root, and an `agentId` prop for tests and agents.
- New colours or styles use the `--av-*` tokens, so every theme and dark mode keep working.
- Changes you can see come with a note in the pull request on what to look at, and, where you can, `bun run test:e2e` (run `bunx playwright install chromium` once first).
- Docs in `docs/*.md` and the README match what you changed.

## Reporting a bug

Open an issue at https://github.com/exactbee/avirat-ui/issues. Say what you did, what you expected and what happened, with the browser and screen size. A small code sample helps most.

By contributing, you agree that your contributions are released under the [MIT License](LICENSE).
