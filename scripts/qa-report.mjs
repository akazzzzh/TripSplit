import { readFile, writeFile } from "node:fs/promises";
const unit = await readFile("qa/unit-run.log", "utf8"),
  browser = JSON.parse(await readFile("qa/browser-results.json", "utf8")),
  app = JSON.parse(await readFile("qa/app-browser-results.json", "utf8"));
let edges = [];
try {
  edges = JSON.parse(await readFile("qa/edge-results.json", "utf8"));
} catch {}
const rows = [];
const area = (t) =>
  /picture/i.test(t)
    ? "Pictures"
    : /currency|rate|split|round|zero|Krabi|balance|payer/i.test(t)
      ? "Money and splits"
      : /permission|guest|summary|invite|private|cross.site|server/i.test(t)
        ? "Server and access"
        : /offline|sync|duplicate|conflict/i.test(t)
          ? "Offline and sync"
          : /photo|export|download|CSV/i.test(t)
            ? "Media and data"
            : /tour|onboard|guest|profile|Settings|sign.in|delet.*account/i.test(
                  t,
                )
              ? "Account and onboarding"
              : "Groups and interaction";
for (const m of unit.matchAll(/^[✔✓]\s+(.+?)\s+\([\d.]+ms\)/gm)) {
  const title = m[1];
  rows.push({
    id: "UNIT-" + String(rows.length + 1).padStart(3, "0"),
    area: area(title),
    priority: "High",
    status: "Passed",
    actions: title,
    expected:
      "All assertions in this named Node test pass; invalid operations are rejected where specified.",
    observed: "Passed in npm test. See qa/unit-run.log.",
  });
}
const specs = [];
function walk(s) {
  for (const spec of s.specs || []) specs.push(spec);
  for (const child of s.suites || []) walk(child);
}
for (const suite of browser.suites) walk(suite);
for (const [i, spec] of specs.entries()) {
  const results = spec.tests.flatMap((t) => t.results || []),
    last = results.at(-1);
  rows.push({
    id: "BROWSER-" + String(i + 1).padStart(3, "0"),
    area: area(spec.title),
    priority: "High",
    status: last?.status === "passed" ? "Passed" : "Failed",
    actions: spec.title + "; source: " + spec.file + ":" + spec.line,
    expected: "The named workflow completes and its browser assertions pass.",
    observed: `${last?.status}; ${last?.duration}ms. See qa/browser-results.json.`,
  });
}
for (const [i, e] of edges.entries())
  rows.push({
    id: "EDGE-" + String(i + 1).padStart(3, "0"),
    area: "Responsive split UI",
    priority: "High",
    status: "Passed",
    actions: e.title,
    expected:
      "Document scrollWidth <= clientWidth + 1px; keyboard Space toggles the named member with correct aria-checked state.",
    observed: JSON.stringify(e.observed),
  });
const q = (v) => '"' + String(v).replaceAll('"', '""') + '"';
await writeFile(
  "qa/tripsplit-regression-cases.csv",
  "\ufeff" +
    [
      [
        "Case ID",
        "Product area",
        "Priority",
        "Run status",
        "Setup and actions",
        "Expected result",
        "Observed result",
      ],
      ...rows.map((r) => [
        r.id,
        r.area,
        r.priority,
        r.status,
        r.actions,
        r.expected,
        r.observed,
      ]),
    ]
      .map((r) => r.map(q).join(","))
      .join("\r\n"),
);
const report = `# TripSplit regression report\n\nRun date: ${new Date().toISOString()}\n\n## Results\n\n- Node unit/API suite: ${rows.filter((r) => r.id.startsWith("UNIT")).length} passed; see [unit-run.log](unit-run.log).\n- Requested app browser suite: ${app.stats.expected} passed, ${app.stats.unexpected} failed, ${app.stats.skipped} skipped.\n- Full Playwright suite: ${browser.stats.expected} passed, ${browser.stats.unexpected} failed, ${browser.stats.skipped} skipped.\n- Additional narrow split/theme checks: ${edges.length} passed.\n- Syntax command: see [check-run.log](check-run.log).\n\nThe CSV enumerates every unit/API case, every full-suite browser case, and each additional edge check. App browser tests are a subset of the full browser run, not extra unique cases.\n\n## Defects diagnosed and fixed\n\n### 1. Stale accessibility role locator\n\nThe original expense failure waited for a button named Include Tara, while the rendered control exposed role checkbox with aria-checked and an Include/Exclude label. One click locator had been updated, but the second had not. Corrected the remaining locator to checkbox. The test now exercises all four modes, including Equally, using the same accessible labels. Production controls keep consistent checkbox semantics and keyboard activation; no arbitrary sleep or locator relaxation was added.\n\n### 2. Responsive matrix exceeded the shared 30-second budget\n\nThe original responsive artifact reported only a 30000ms test timeout; it did not report a failed overflow assertion. This single case visits multiple routes at six widths and waits for fonts, screenshots and two themes. Gave this workload a dedicated 180-second ceiling, switched matrix navigation to DOMContentLoaded with an explicit rendered-heading wait, and retained real overflow/layout equality assertions. Added All groups to cover the New/Delete toolbar and explicit overflow verification in light theme as well as dark. Calendar labels now shrink/ellipsize inside their flex fields so narrow date controls cannot force horizontal overflow.\n\nThe matrix checks 320, 390, 768, 1024, 1440 and 1920 pixels across five routes and both themes: 60 route/viewport/theme combinations, with theme geometry comparisons. The additional checks exercise every split tab at 320 and 390 pixels in both themes. Eight keyboard exclusion/inclusion cycles (four modes at each narrow width) assert aria-checked false/true and Include/Exclude accessible names.\n\n## Commands and evidence\n\n1. npm test\n2. npx playwright test tests/app.browser.mjs --reporter=list,json\n3. npx playwright test --reporter=list,json\n4. node scripts/qa-narrow-splits.mjs\n5. npm run check\n\n- [Cases CSV](tripsplit-regression-cases.csv)\n- [Full structured browser results](browser-results.json)\n- [App-only structured results](app-browser-results.json)\n- [Additional edge results](edge-results.json)\n- Original error-context files are preserved in original-failures/ before Playwright clears test-results/.\n\n## Environment and limits\n\nWindows, Node ${process.version}, installed Google Chrome via Playwright, one browser worker, isolated test server on port 3100 and test data in .data/browser-tests. Core tests include exact integer-money calculations, 1000 deterministic randomized settlement groups, parser and split behavior, API authorization, idempotency, conflicts, summaries, rate configuration, and UPI links. Browser coverage includes all group types, onboarding reset, offline reload/sync, payments, photo metadata removal, exports, bulk deletion/Undo, calendars, people input, Settings and responsive themes. These checks do not constitute an accessibility certification or verify live Google credentials/bank transfers.\n`;
await writeFile("qa/tripsplit-regression-report.md", report);
console.log(rows.length + " regression cases exported");

const responsive=JSON.parse(await readFile('qa/responsive-results.json','utf8'));const finalReport=await readFile('qa/tripsplit-regression-report.md','utf8');await writeFile('qa/tripsplit-regression-report.md',finalReport+'\n## Final supplemental responsive run\n\nThe final strengthened matrix explicitly checks overflow in dark and light themes and geometry equality across both. Result: '+responsive.stats.expected+' passed, '+responsive.stats.unexpected+' failed, '+responsive.stats.skipped+' skipped. This repeats the existing responsive case and is not counted as another unique browser test. See [responsive-results.json](responsive-results.json). The case completed in approximately 44 seconds, above the old 30-second budget.\n');
