import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch {
  const cache = join(process.env.LOCALAPPDATA, 'npm-cache', '_npx');
  for (const directory of await readdir(cache)) {
    try { playwright = createRequire(join(cache, directory, 'package.json'))('playwright'); break; } catch {}
  }
}
assert(playwright, 'Install Playwright before running headless verification.');
const outDir = process.argv.find(arg => arg.startsWith('--dist='))?.slice(7) ?? 'dist';
const evidence = process.argv.find(arg => arg.startsWith('--evidence='))?.slice(11) ?? 'headless.json';
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await playwright.chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage();
const checks = [], errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.addInitScript(() => {
  window.__riverLifecycle = [];
  const NativeWorker = window.Worker;
  window.Worker = class extends NativeWorker {
    constructor(url, options) { super(url, options); this.river = String(url).includes('solver-worker'); if (this.river) window.__riverLifecycle.push('construct'); }
    postMessage(message, ...rest) { if (this.river && message.type === 'start') window.__riverLifecycle.push('start'); return super.postMessage(message, ...rest); }
    terminate() { if (this.river) window.__riverLifecycle.push('terminate'); return super.terminate(); }
  };
});
const events = () => page.evaluate(() => window.__riverLifecycle);
try {
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForTimeout(900);
  assert.deepEqual(await events(), [], 'Fresh Session review must not construct or start a custom river worker.');
  checks.push('fresh session review starts no hidden custom river worker');
  const areas = page.getByRole('navigation', { name: 'Application area', exact: true });
  await areas.getByRole('button', { name: 'Learn', exact: true }).click();
  await page.waitForTimeout(600);
  await areas.getByRole('button', { name: 'Practice', exact: true }).click();
  await page.waitForTimeout(600);
  assert.deepEqual(await events(), []);
  checks.push('Learn and Practice visits also start no custom river work');
  await areas.getByRole('button', { name: 'Study desk', exact: true }).click();
  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('button', { name: 'River solver', exact: true }).click();
  await page.waitForFunction(() => /target reached|budget reached/i.test(document.querySelector('.solve-quality-heading strong')?.textContent ?? ''), null, { timeout: 20000 });
  await page.locator('.solve-next').getByRole('button', { name: 'Check', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.strategy-heading h2')?.textContent.includes('IP'));
  const matrix = await page.locator('.solve-matrix .matrix-caption').innerText();
  const starts = (await events()).filter(event => event === 'start').length;
  await areas.getByRole('button', { name: 'Learn', exact: true }).click();
  assert((await events()).includes('terminate'));
  await areas.getByRole('button', { name: 'Study desk', exact: true }).click();
  await page.getByRole('heading', { name: 'River solver', exact: true }).waitFor();
  assert.equal(await page.locator('.solve-matrix .matrix-caption').innerText(), matrix);
  assert.equal((await events()).filter(event => event === 'start').length, starts);
  assert(await page.locator('.solve-next').getByRole('button', { name: 'Bet 1 BB', exact: true }).isDisabled(), 'Uncached nodes need an explicit Compute action after the worker has stopped.');
  await page.getByRole('button', { name: 'River start', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.strategy-heading h2')?.textContent.includes('OOP'));
  checks.push('leaving terminates the worker; returning preserves completed matrix and cached inspection without training');
  assert.match(await page.locator('.solve-results').innerText(), /Stored result: inspect cached nodes/);
  await page.getByRole('combobox', { name: 'Iteration budget', exact: true }).selectOption('50000');
  await page.waitForFunction(() => document.querySelector('.solve-quality-heading strong')?.textContent === 'Computing strategy'
    && document.querySelectorAll('.solve-quality-metrics strong').length > 0, null, { timeout: 20000 });
  const runningStarts = (await events()).filter(event => event === 'start').length;
  await areas.getByRole('button', { name: 'Learn', exact: true }).click();
  await areas.getByRole('button', { name: 'Study desk', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.solve-quality-heading strong')?.textContent === 'Stopped · partial result');
  await page.waitForTimeout(700);
  assert.equal((await events()).filter(event => event === 'start').length, runningStarts);
  assert(await page.getByRole('button', { name: 'Export strategy JSON', exact: true }).isEnabled());
  await page.getByRole('button', { name: 'Compute strategy', exact: true }).click();
  await page.waitForFunction(count => window.__riverLifecycle.filter(event => event === 'start').length > count, runningStarts);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  checks.push('interrupted work stays stopped on return, retains partial export and restarts only on explicit Compute');
  await page.getByRole('button', { name: 'Switch to Simplified Chinese', exact: true }).click();
  await page.setViewportSize({ width: 375, height: 812 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  checks.push('Chinese mobile solver layout remains within the viewport');
  assert.deepEqual(errors, []);
  await mkdir('output/fresh-user-repairs/ticket08', { recursive: true });
  await writeFile(join('output/fresh-user-repairs/ticket08', evidence), JSON.stringify({ checks, errors, events: await events() }, null, 2));
  console.log(JSON.stringify({ checks, errors }));
} catch (error) {
  await mkdir('output/fresh-user-repairs/ticket08', { recursive: true });
  await writeFile(join('output/fresh-user-repairs/ticket08', evidence), JSON.stringify({ checks, errors, events: await events(), failure: String(error) }, null, 2));
  throw error;
} finally { await browser.close(); await new Promise(resolve => server.httpServer.close(resolve)); }
