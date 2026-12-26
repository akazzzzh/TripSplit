# TripSplit regression report

Run date: 2026-12-25T19:25:03.601Z

## Results

- Node unit/API suite: 25 passed; see [unit-run.log](unit-run.log).
- Requested app browser suite: 14 passed, 0 failed, 0 skipped.
- Full Playwright suite: 29 passed, 0 failed, 0 skipped.
- Additional narrow split/theme checks: 16 passed.
- Syntax command: see [check-run.log](check-run.log).

The CSV enumerates every unit/API case, every full-suite browser case, and each additional edge check. App browser tests are a subset of the full browser run, not extra unique cases.

## Defects diagnosed and fixed

### 1. Stale accessibility role locator

The original expense failure waited for a button named Include Tara, while the rendered control exposed role checkbox with aria-checked and an Include/Exclude label. One click locator had been updated, but the second had not. Corrected the remaining locator to checkbox. The test now exercises all four modes, including Equally, using the same accessible labels. Production controls keep consistent checkbox semantics and keyboard activation; no arbitrary sleep or locator relaxation was added.

### 2. Responsive matrix exceeded the shared 30-second budget

The original responsive artifact reported only a 30000ms test timeout; it did not report a failed overflow assertion. This single case visits multiple routes at six widths and waits for fonts, screenshots and two themes. Gave this workload a dedicated 180-second ceiling, switched matrix navigation to DOMContentLoaded with an explicit rendered-heading wait, and retained real overflow/layout equality assertions. Added All groups to cover the New/Delete toolbar and explicit overflow verification in light theme as well as dark. Calendar labels now shrink/ellipsize inside their flex fields so narrow date controls cannot force horizontal overflow.

The matrix checks 320, 390, 768, 1024, 1440 and 1920 pixels across five routes and both themes: 60 route/viewport/theme combinations, with theme geometry comparisons. The additional checks exercise every split tab at 320 and 390 pixels in both themes. Eight keyboard exclusion/inclusion cycles (four modes at each narrow width) assert aria-checked false/true and Include/Exclude accessible names.

## Commands and evidence

1. npm test
2. npx playwright test tests/app.browser.mjs --reporter=list,json
3. npx playwright test --reporter=list,json
4. node scripts/qa-narrow-splits.mjs
5. npm run check

- [Cases CSV](tripsplit-regression-cases.csv)
- [Full structured browser results](browser-results.json)
- [App-only structured results](app-browser-results.json)
- [Additional edge results](edge-results.json)
- Original error-context files are preserved in original-failures/ before Playwright clears test-results/.

## Environment and limits

Windows, Node v24.16.0, installed Google Chrome via Playwright, one browser worker, isolated test server on port 3100 and test data in .data/browser-tests. Core tests include exact integer-money calculations, 1000 deterministic randomized settlement groups, parser and split behavior, API authorization, idempotency, conflicts, summaries, rate configuration, and UPI links. Browser coverage includes all group types, onboarding reset, offline reload/sync, payments, photo metadata removal, exports, bulk deletion/Undo, calendars, people input, Settings and responsive themes. These checks do not constitute an accessibility certification or verify live Google credentials/bank transfers.

## Final supplemental responsive run

The final strengthened matrix explicitly checks overflow in dark and light themes and geometry equality across both. Result: 1 passed, 0 failed, 0 skipped. This repeats the existing responsive case and is not counted as another unique browser test. See [responsive-results.json](responsive-results.json). The case completed in approximately 44 seconds, above the old 30-second budget.
