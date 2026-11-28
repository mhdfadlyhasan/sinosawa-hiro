# sinosawa-hiro

A time-trial reading trainer for **Hangul**, **Hiragana**, and **Katakana**.
Read the glyphs, type the romanization, and keep the clock moving.

## Features

- Three scripts with romanization variants (Revised Romanization / Hepburn).
- Timed prompts that grow longer as your clean streak builds.
- Three configurable hearts — miss a prompt and lose one; run out and the run ends.
- Weak-glyph weighting: prompts lean toward the glyphs you miss most.
- Per-script glyph stats with weak/strong views and reset.
- Session history with score/accuracy trend chart per script.
- Local leaderboard stored in `localStorage`.
- Installable, offline-capable PWA.

## Getting started

Requires Node 22+.

```bash
npm install
npm run dev
```

Open the printed local URL. The app is a static Vite build with no backend.

## Scripts

| Command                | Description                              |
| ---------------------- | ---------------------------------------- |
| `npm run dev`          | Start the Vite dev server                |
| `npm run build`        | Type-check with TypeScript 7, then build |
| `npm run preview`      | Preview the production build             |
| `npm test`             | Run the Vitest suite once                |
| `npm run test:watch`   | Run Vitest in watch mode                 |
| `npm run typecheck`    | Type-check only                          |
| `npm run lint`         | Lint with ESLint                         |
| `npm run format`       | Format with Prettier                     |
| `npm run format:check` | Verify formatting without writing        |

## Configuration

Gameplay is configured through Vite env vars. Copy `.env.example` to `.env` and
adjust as needed. See `src/config.ts` for parsing and clamping.

| Variable                           | Default           | Description                          |
| ---------------------------------- | ----------------- | ------------------------------------ |
| `VITE_QUESTION_TIME_LIMIT_SECONDS` | `15`              | Seconds allowed per prompt           |
| `VITE_MAX_HEARTS`                  | `3`               | Hearts before the run ends           |
| `VITE_MAX_WRONG_ATTEMPTS`          | `3`               | Wrong tries before a prompt is lost  |
| `VITE_CLEAN_ANSWER_POINTS`         | `5`               | Points for a first-try answer        |
| `VITE_CORRECTED_ANSWER_POINTS`     | `3`               | Points after a wrong attempt         |
| `VITE_CLEAN_STREAK_FOR_LEVEL_UP`   | `5`               | Clean answers needed to level up     |
| `VITE_STARTING_LEVEL`              | `1`               | Glyphs per prompt at the start       |
| `VITE_MAX_SYLLABLES`               | `4`               | Max glyphs per prompt                |
| `VITE_RUN_TIME_LIMIT_SECONDS`      | `0`               | Whole-run limit (`0` disables)       |
| `VITE_LEADERBOARD_SIZE`            | `10`              | Runs shown on the leaderboard        |
| `VITE_HISTORY_SIZE`                | `100`             | Runs kept per script for history     |
| `VITE_FEEDBACK_DELAY_MS`           | `450`             | Correct-answer feedback delay        |
| `VITE_REVEAL_DELAY_MS`             | `1500`            | Answer-reveal delay on a missed item |
| `VITE_BASE_PATH`                   | `/sinosawa-hiro/` | Public base path at build time       |

## TypeScript version note

The project builds with TypeScript 7 (the native compiler). `typescript-eslint`
does not yet support TS 7, so `package.json` installs two aliases:

- `typescript` → `@typescript/typescript6` (the TS 6 API that ESLint uses)
- `typescript7` → `typescript@7` (the native `tsc` used by `npm run typecheck`)

`npm run typecheck` calls `node_modules/typescript7/bin/tsc` directly. Once
`typescript-eslint` supports TS 7.1+, these aliases can be removed.

## Deployment

Pushes to `main` deploy to GitHub Pages via `.github/workflows/deploy.yml`,
which lints, tests, resolves the base path from the repository name, and builds
the app. To deploy under a different path locally, set `VITE_BASE_PATH`:

```bash
VITE_BASE_PATH=/my-repo/ npm run build
```

## Data

All progress is stored locally in the browser:

- `sinosawa-hiro:records:v1` — run history (kept up to `VITE_HISTORY_SIZE` per script)
- `sinosawa-hiro:glyph-stats:v2` — per-glyph seen/miss counts (v1 is migrated)
