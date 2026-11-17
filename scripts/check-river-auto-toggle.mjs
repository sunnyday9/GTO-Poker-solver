import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Uses an existing Playwright installation; never opens a visible browser.
let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); }
catch {
  const cache = join(process.env.LOCALAPPDATA, 'npm-cache', '_npx');
  for (const directory of await readdir(cache)) {
    try { playwright = createRequire(join(cache, directory, 'package.json'))('playwright'); break; } catch {}
  }
}
assert(playwright, 'Install Playwright before running this headless check.');
const baseline = process.argv.includes('--baseline');
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, plugins: [{
  name: 'river-toggle-check', transform(code, id) {
    if (baseline && id.endsWith('/scripts/fixtures/river-toggle.tsx')) return code.replaceAll('../../src/', '../../output/fresh-user-repairs/baseline/src/');
  }, configureServer(vite) {
    vite.middlewares.use('/__river-toggle.html', (_request, response) => {
      response.setHeader('Content-Type', 'text/html');
      response.end('<html><div id="root"></div><script type="module" src="/scripts/fixtures/river-toggle.tsx"></script></html>');
    });
  },
}] });
await server.listen();
const browser = await playwright.chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ acceptDownloads: true });
const errors = [], checks = [];
page.on('pageerror', error => errors.push(error.message));
await page.addInitScript(() => {
  const NativeWorker = window.Worker;
  window.__riverMessages = [];
  window.Worker = class extends NativeWorker {
    postMessage(message) { window.__riverMessages.push({ direction: 'request', message }); super.postMessage(message); }
    constructor(...args) { super(...args); this.addEventListener('message', event => {
      window.__riverMessages.push({ direction: 'reply', message: event.data });
      if (window.__stopOnPartial && event.data.snapshot?.phase === 'running') {
        window.__stopOnPartial = false;
        setTimeout(() => document.querySelector('.solve-auto input').click(), 0);
      }
      if (window.__navigateOnPartial && event.data.snapshot?.phase === 'running') {
        window.__navigateOnPartial = false;
        const inspect = () => {
          const button = [...document.querySelectorAll('.solve-next button')].find(button => button.textContent === 'Check');
          if (button) button.click(); else setTimeout(inspect, 10);
        };
        setTimeout(inspect, 0);
      }
    }); }
  };
});
const starts = () => page.evaluate(() => window.__riverMessages.filter(entry => entry.message.type === 'start').length);
const download = async () => {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export strategy JSON', exact: true }).click();
  return JSON.parse(await readFile(await (await pending).path(), 'utf8'));
};
const state = () => page.evaluate(() => ({
  label: document.querySelector('.solve-quality-heading strong').textContent,
  matrix: document.querySelector('.range-grid').textContent,
  detail: document.querySelector('.hand-strategy-detail').textContent,
  path: document.querySelector('.solve-path').textContent,
  combo: document.querySelector('[aria-label="Card combination"]').value,
}));
try {
  await page.goto(`${server.resolvedUrls.local[0]}__river-toggle.html`);
  await page.waitForFunction(() => /budget reached|target reached/i.test(document.querySelector('.solve-quality-heading strong')?.textContent ?? ''));
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.solve-results h2')?.textContent.includes('IP'));
  await page.locator('[data-hand="AKo"]').click();
  await page.getByRole('combobox', { name: 'Card combination', exact: true }).selectOption('AcKd');
  const before = await state(), exportedBefore = await download(), countBefore = await starts();
  await page.getByRole('checkbox').uncheck();
  await page.waitForTimeout(650);
  assert.deepEqual(await state(), before, 'Disabling auto must retain label, node, matrix and exact-combo selection.');
  assert.deepEqual(await download(), exportedBefore, 'Export retains computed request/node provenance.');
  assert.equal(await starts(), countBefore);
  checks.push('completed snapshot, quality, selected exact combo, explored node and export survive auto off');

  await page.getByRole('button', { name: 'River start', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.solve-results h2')?.textContent.includes('OOP'));
  assert.equal(await starts(), countBefore, 'Node inspection cannot train.');
  checks.push('node inspection after disabling auto does not train');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.solve-results h2')?.textContent.includes('IP'));

  const pot = page.getByRole('spinbutton', { name: 'Starting pot (BB)', exact: true });
  const originalPot = await pot.inputValue();
  await pot.fill('75');
  assert.equal(await page.getByRole('button', { name: 'Export strategy JSON', exact: true }).isDisabled(), true);
  await page.waitForTimeout(650);
  assert.equal(await starts(), countBefore, 'Editing with auto off cannot train.');
  await pot.fill(originalPot);
  await page.getByRole('button', { name: 'Export strategy JSON', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Export strategy JSON', exact: true }).isEnabled(), true, 'Restoring the last request reveals its snapshot.');
  assert.deepEqual((await download()).node.path, ['check'], 'Restoration retains the previously explored node.');
  await page.getByRole('button', { name: 'River start', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.solve-results h2')?.textContent.includes('OOP'));
  assert.equal(await starts(), countBefore);
  checks.push('incompatible edits hide results; restoring the request reveals cache without training');

  // A manual request must be one-shot even when inputs later return to its identity.
  await page.getByRole('button', { name: 'Compute strategy', exact: true }).click();
  await page.waitForFunction(() => /budget reached|target reached/i.test(document.querySelector('.solve-quality-heading strong')?.textContent ?? ''));
  const manualCount = await starts();
  await pot.fill('70'); await page.waitForTimeout(550); await pot.fill(originalPot); await page.waitForTimeout(650);
  assert.equal(await starts(), manualCount, 'Returning to a manually computed request must not replay the old Compute command.');
  checks.push('manual compute is one-shot across subsequent edits and restoration');

  await page.getByRole('combobox', { name: 'Iteration budget', exact: true }).selectOption('50000');
  await page.evaluate(() => { window.__stopOnPartial = true; });
  await page.getByRole('checkbox').check();
  await page.waitForFunction(() => document.querySelector('.solve-quality-heading strong')?.textContent === 'Stopped · partial result', { timeout: 20000 });
  const partial = await download(), partialCount = await starts();
  assert.equal(partial.browserStatus, 'cancelled');
  assert.equal(partial.phase, 'running');
  assert(partial.iterations > 0 && partial.iterations < 50000);
  assert.equal(partial.specification.pot, exportedBefore.specification.pot);
  await page.waitForTimeout(750);
  assert.deepEqual(await download(), partial, 'Stopped partial snapshot remains frozen.');
  assert.equal(await starts(), partialCount);
  await page.getByRole('button', { name: 'Compute strategy', exact: true }).click();
  await page.waitForFunction(count => window.__riverMessages.filter(entry => entry.message.type === 'start').length > count, partialCount);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  checks.push('running auto-off freezes a truthful partial result; explicit Compute restarts');

  // Inspect a child before completion, then revisit the final root after its
  // worker has been terminated by an edit. This catches an iteration-stale cache.
  await page.reload();
  await page.waitForFunction(() => /budget reached|target reached/i.test(document.querySelector('.solve-quality-heading strong')?.textContent ?? ''));
  await page.evaluate(() => { window.__navigateOnPartial = true; });
  await page.getByRole('combobox', { name: 'Iteration budget', exact: true }).selectOption('50000');
  await page.waitForFunction(() => window.__riverMessages.some(entry => entry.message.snapshot?.phase === 'running' && entry.message.snapshot?.node?.path.join(',') === 'check'));
  await page.waitForFunction(() => /budget reached|target reached/i.test(document.querySelector('.solve-quality-heading strong')?.textContent ?? ''), undefined, { timeout: 35000 });
  await page.getByRole('checkbox').uncheck();
  const completedChild = await download(), completedStarts = await starts();
  assert.deepEqual(completedChild.node.path, ['check']);
  await pot.fill('75'); await pot.fill(originalPot);
  await page.getByRole('button', { name: 'River start', exact: true }).click();
  await page.waitForTimeout(200);
  const completedRoot = await download();
  assert.deepEqual(completedRoot.node.path, [], 'A root inspected before the last training update must be available after completion and request restoration.');
  assert.equal(completedRoot.iterations, completedChild.iterations, 'The restored root must use the completed training iteration.');
  assert.equal(completedRoot.phase, completedChild.phase);
  assert.equal(completedRoot.browserStatus, 'done');
  assert(completedRoot.node.rows.some(row => row.trained));
  assert.equal(await starts(), completedStarts, 'Restoring the completed root cannot silently train.');
  checks.push('navigation during training retains a final root matrix for later request restoration');
  assert.deepEqual(errors, []);
  const output = { checks, errors };
  await mkdir('output/fresh-user-repairs/ticket07', { recursive: true });
  await writeFile('output/fresh-user-repairs/ticket07/headless.json', JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output, null, 2));
} catch (error) {
  await mkdir('output/fresh-user-repairs/ticket07', { recursive: true });
  await writeFile(`output/fresh-user-repairs/ticket07/${baseline ? 'baseline-red' : 'failure'}.json`, JSON.stringify({
    baseline, checks, errors, failure: error.message, expectedLabel: error.expected?.label, actualLabel: error.actual?.label,
    expectedCombo: error.expected?.combo, actualCombo: error.actual?.combo,
  }, null, 2));
  throw error;
} finally { await browser.close(); await server.close(); }
