# Playwright E2E

Run from `ncku-study-next-s` with Chrome installed.

```sh
npm run test:e2e
npm run test:e2e -- tests/journeys.spec.ts --project=desktop
```

The runner reuses a compatible E2E mock server when available. Otherwise it starts an isolated Next.js development server on an available port from 3000 to 3010 and stops it after the run. Normal development data remains unchanged.

The three Chromium projects use desktop 1440 × 900, tablet 768 × 1024, and mobile 390 × 844 viewports. The committed screenshots were generated on Windows with Chrome 159.0.8154.113. Browser version, OS and fonts can affect pixel comparisons.

After an intentional visual change, regenerate and review the screenshots with

```sh
npm run test:e2e -- tests/journeys.spec.ts --update-snapshots
```

The E2E mock reads standalone JSON files from `src/lib/repositories/e2e/fixtures`. These files contain the first 100 comment records and the two available study records. The original one-time conversion preserved text lengths and line breaks. Edit the JSON fixtures directly when changing test data. Submission requests are intercepted and checked in the browser without saving them.

The POST page snapshots are taken before every Next click in both submission flows.
