import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { exerciseById } from '../src/tutorial/pilot-exercises.ts';

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch {
  const cache = join(process.env.LOCALAPPDATA, 'npm-cache', '_npx');
  for (const directory of await readdir(cache)) {
    try { playwright = createRequire(join(cache, directory, 'package.json'))('playwright'); break; } catch {}
  }
}
assert(playwright, 'Install Playwright before running headless verification.');
const outDir = process.argv.find(arg => arg.startsWith('--dist='))?.slice(7) ?? 'dist';
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
const browser = await playwright.chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [], checks = [];
page.on('pageerror', error => errors.push(error.message));
// This regression targets the retained full presentation; the primary route has its own journey.
await page.addInitScript(()=>{if(location.protocol==='http:')localStorage.setItem('riverlab-lesson-presentation-v1',JSON.stringify({mode:'full',routes:{}}));});
await page.addInitScript(() => localStorage.setItem('riverlab-locale', 'en'));
try {
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('navigation', { name: 'Application area', exact: true }).getByRole('button', { name: 'Learn', exact: true }).click();
  assert.match(await page.locator('.academy-course-card').first().innerText(), /0\/16 independent concept checks/);
  await page.getByRole('button', { name: 'Start with poker rules', exact: true }).click();
  await page.getByRole('tab', { name: '3. Submit & review', exact: true }).click();
  const practice = page.getByRole('region', { name: 'Varied concept practice', exact: true });
  await practice.getByRole('button', { name: /^Independent check/ }).click();
  for (let index = 0; index < 2; index++) {
    await practice.getByRole('button', { name: index ? 'Choose another case' : 'Choose unseen case', exact: true }).click();
    const exercise = exerciseById(await practice.locator('.exercise-case').getAttribute('data-exercise'));
    assert.equal(exercise.kind, 'choice');
    await practice.getByRole('radio', { name: exercise.options.find(option => option.id === exercise.correct).label.en, exact: true }).check();
    await practice.getByRole('button', { name: 'Submit prediction', exact: true }).click();
  }
  assert.match(await page.locator('.academy-unit-footer').innerText(), /Independent concept check passed.*Written work pending/s);
  assert(await page.getByRole('button', { name: 'Continue to next module', exact: true }).isDisabled());
  assert.match(await page.locator('.academy-week-nav li').first().innerText(), /independent check passed/);
  await page.getByRole('button', { name: 'Course catalog', exact: true }).click();
  assert.match(await page.locator('.academy-course-card').first().innerText(), /1\/16 independent concept checks/);
  assert.match(await page.locator('.academy-course-card').first().innerText(), /0\/16 work self-reviewed/);
  await page.locator('.academy-course-card').first().getByRole('button').click();
  assert.match(await page.locator('.academy-overview').innerText(), /1\/16 independent concept checks/);
  checks.push('two real UI submissions reactively update footer, navigation, catalog and overview without reload; writing remains pending and continuation disabled');
  await page.getByRole('button', { name: 'Switch to Simplified Chinese', exact: true }).click();
  await page.setViewportSize({ width: 375, height: 812 });
  assert.match(await page.locator('.academy-overview').innerText(), /1\/16 独立概念测验/);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  checks.push('Chinese mobile current-progress labels and reflow');
  assert.deepEqual(errors, []);
  await mkdir('output/fresh-user-repairs/ticket09', { recursive: true });
  await writeFile('output/fresh-user-repairs/ticket09/headless.json', JSON.stringify({ production: true, checks, errors }, null, 2));
  console.log(JSON.stringify({ checks, errors }));
} finally { await browser.close(); await new Promise(resolve => server.httpServer.close(resolve)); }
