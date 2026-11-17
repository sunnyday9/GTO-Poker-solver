// Fresh real-backend release acceptance for the controlled local beta.
// Run from the repository root with: node --import tsx scripts/check-local-beta-acceptance.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename, join, relative, resolve, sep } from 'node:path';
import { build, preview } from 'vite';
import { unzipSync, strFromU8 } from 'fflate';
import { DEMO_TEXT } from '../src/demo.ts';
import { parseText } from '../src/domain/parser.ts';
import { compileDecisions } from '../src/analysis/session-model.ts';
import { handIdentity } from '../src/analysis/hand-analysis.ts';
import { browserJobId } from '../src/analysis/session-identity.ts';
import { parseArchive } from '../src/library/archive.ts';

const workspace = process.cwd();
const defaultEvidence = resolve('output/local-beta-readiness-2026-11-17/backend-v7');
const evidence = resolve(process.argv.find(value => value.startsWith('--evidence='))?.slice(11) ?? defaultEvidence);
const baselinePath = resolve(process.argv.find(value => value.startsWith('--baseline='))?.slice(11) ?? 'output/local-beta-readiness-2026-11-17/root-baseline-v1/manifest.json');
assert(evidence.startsWith(resolve('output/local-beta-readiness-2026-11-17') + '\\'), 'Evidence must stay under output/local-beta-readiness-2026-11-17.');
assert(!existsSync(evidence), `Refusing to overwrite existing evidence: ${evidence}`);
const workRoot = await mkdtemp(join(tmpdir(), 'riverlab-local-beta-backend-'));
const buildDir = join(workRoot, 'build');
const jobDir = join(workRoot, 'session-jobs');
const startedAt = new Date().toISOString();
const report = {
  startedAt,
  evidence,
  scope: 'Fresh fictional repository fixtures; real HTTP server and child solver; functional workflow only, no strategy-quality claim.',
  ownerDataUsed: false,
  hiddenProcesses: true,
  headlessBrowser: true,
  checks: [],
  processes: [],
  failures: [],
  limits: { longDecisionSeconds: 30, shortDecisionSeconds: 1, overallBackendSeconds: 210, uiWaitMaxMs: 15000 },
};
await mkdir(evidence, { recursive: true });
const persist = () => writeFile(join(evidence, 'report.json'), JSON.stringify(report, null, 2));
const digest = value => createHash('sha256').update(value).digest('hex');
async function manifest(directory) {
  const files = [];
  async function walk(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const item = join(path, entry.name);
      if (entry.isDirectory()) await walk(item);
      else files.push({ path: relative(directory, item).replaceAll('\\', '/'), sha256: digest(await readFile(item)) });
    }
  }
  await walk(directory);
  files.sort((a, b) => a.path.localeCompare(b.path));
  return { sha256: digest(JSON.stringify(files)), files };
}
async function check(id, body) {
  const began = Date.now();
  if (page && Number.isFinite(backendDeadline)) {
    const timeout = Math.max(1, Math.min(report.limits.uiWaitMaxMs, backendDeadline - Date.now()));
    page.setDefaultTimeout(timeout);
    page.setDefaultNavigationTimeout(timeout);
  }
  try {
    const details = await body();
    report.checks.push({ id, status: 'passed', ms: Date.now() - began, ...details });
    await persist();
    console.log(`${id}: passed`);
    return details;
  } catch (error) {
    const failure = { id, status: 'failed', ms: Date.now() - began, error: String(error), stack: error?.stack, pageErrors: pageErrors.slice() };
    report.checks.push(failure);
    report.failures.push(failure);
    await persist();
    console.error(`${id}: failed: ${String(error)}`);
    throw error;
  }
}

async function sourceManifest() {
  const raw = await manifest(resolve('src'));
  const files = raw.files.map(file => ({ path: `src/${file.path}`, sha256: file.sha256 })).sort((a, b) => a.path.localeCompare(b.path));
  return { sha256: digest(JSON.stringify(files)), files };
}
const baselineRows = JSON.parse(await readFile(baselinePath, 'utf8'));
const sourceBefore = await sourceManifest();
const baselineSource = baselineRows.filter(row => row.path.startsWith('src/')).map(({ path, sha256 }) => ({ path, sha256 })).sort((a, b) => a.path.localeCompare(b.path));
assert.deepEqual(sourceBefore.files, baselineSource, 'Production source differs from the root baseline.');
report.source = { ...sourceBefore, matchesBaseline: true, baseline: baselinePath };
await persist();

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch {
  const npmCache = join(process.env.LOCALAPPDATA ?? '', 'npm-cache', '_npx');
  for (const folder of await readdir(npmCache).catch(() => [])) {
    try { playwright = createRequire(join(npmCache, folder, 'package.json'))('playwright'); break; } catch {}
  }
}
assert(playwright, 'An installed Playwright runtime is required.');

let backend;
let previewServer;
let browser;
const contexts = new Set();
const backendLogs = [];
let backendOrigin = '';
let frontendOrigin = '';
let backendDeadline = Infinity;
let offlineWrites = 0;
let pageErrors = [];
const wait = ms => new Promise(resolveWait => setTimeout(resolveWait, ms));
const boundedPoll = async (read, predicate, label, timeout = 60000) => {
  const until = Math.min(backendDeadline, Date.now() + timeout);
  while (Date.now() < until) {
    const value = await read();
    if (predicate(value)) return value;
    await wait(80);
  }
  throw new Error(`Timed out waiting for ${label}`);
};
async function freeLoopbackPort() {
  const server = createServer();
  await new Promise((accept, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', accept); });
  const port = server.address().port;
  await new Promise((accept, reject) => server.close(error => error ? reject(error) : accept()));
  return port;
}
function startBackend(label, port) {
  const entry = pathToFileURL(join(workspace, 'src', 'server', 'main.ts')).href;
  const bootstrap = `const evalFlag = process.execArgv.findIndex(arg => arg === '-e' || arg === '--eval'); if (evalFlag >= 0) process.execArgv.splice(evalFlag); process.on('message', message => { if (message?.type === 'shutdown') process.emit('SIGTERM'); }); import(${JSON.stringify(entry)}).catch(error => { console.error(error); process.exit(1); });`;
  const proc = spawn(process.execPath, ['--import', 'tsx', '-e', bootstrap], {
    cwd: workspace,
    windowsHide: true,
    env: { ...process.env, RIVERLAB_PORT: String(port), RIVERLAB_JOB_DIR: jobDir },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  let log = '';
  proc.stdout.on('data', chunk => { log += chunk.toString(); });
  proc.stderr.on('data', chunk => { log += chunk.toString(); });
  proc.done = new Promise(resolveExit => proc.once('exit', (code, signal) => resolveExit({ code, signal })));
  proc.captureLog = async () => {
    const logPath = join(workRoot, `${label}.log`);
    await writeFile(logPath, log, 'utf8');
    backendLogs.push({ label, pid: proc.pid, logPath, logSha256: digest(log) });
    return log;
  };
  report.processes.push({ label, pid: proc.pid, windowsHide: true, command: 'node --import tsx -e <dynamic server import + private IPC shutdown wrapper>', shutdownMethod: 'private IPC causes the existing SIGTERM handler to run inside the server process' });
  return proc;
}
async function api(path, method = 'GET', body) {
  const response = await fetch(`${backendOrigin}${path}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const value = await response.json().catch(() => null);
  assert.equal(response.status, 200, `${method} ${path}: ${response.status} ${JSON.stringify(value)}`);
  return value;
}
async function waitForBackend(proc, label) {
  const health = await boundedPoll(async () => {
    try { const response = await fetch(`${backendOrigin}/api/health`); return response.ok ? await response.json() : null; }
    catch { return null; }
  }, value => value?.capabilities?.trainingCheckpoints === true, `${label} health`, 20000);
  assert.deepEqual(health.recoveryWarnings, []);
  assert.equal(proc.exitCode, null, `${label} exited during startup`);
  return health;
}
async function stopBackend(proc, label) {
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) return await proc?.done;
  proc.send({ type: 'shutdown' });
  let exit = await Promise.race([proc.done, wait(7000).then(() => null)]);
  let forced = false;
  if (!exit) {
    forced = true;
    const killed = spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true, encoding: 'utf8' });
    report.cleanupTaskkill = { pid: proc.pid, status: killed.status, stdout: killed.stdout, stderr: killed.stderr };
    exit = await Promise.race([proc.done, wait(5000).then(() => null)]);
  }
  await proc.captureLog();
  assert(exit, `Owned backend process ${proc.pid} did not exit.`);
  report.processes.find(item => item.pid === proc.pid).exit = { ...exit, forced };
  return exit;
}
const apiProxy = origin => ({ target: origin, changeOrigin: true, configure(proxy) { proxy.on('proxyReq', request => request.setHeader('Origin', origin)); } });
const settingsLong = { seed: 672119, passes: 10000, evaluationSamples: 2, secondsPerDecision: 30, raiseCap: 1, maxNodes: 250000 };
const settingsFast = { seed: 672120, passes: 1, evaluationSamples: 2, secondsPerDecision: 1, raiseCap: 1, maxNodes: 250000 };
const sourceHandText = DEMO_TEXT.split(/\r?\n\r?\n/).find(value => value.startsWith('Poker Hand #TMDEMO004:'));
assert(sourceHandText, 'Authored fictional heads-up fixture TMDEMO004 was not found.');
// The table name is free-form in the supported hand grammar. This fictional Unicode value
// makes the actual browser-to-HTTP request span multiple stream chunks on Node's HTTP server.
const unicodeTableName = `演示${'中'.repeat(11_998)}`;
const handText = sourceHandText.replace("Table 'Demo HU' 6-max Seat #1 is the button", `Table '${unicodeTableName}' 6-max Seat #1 is the button`);
const hand = parseText(handText, 'fictional-heads-up-final-table-a.txt', '', false).hands[0];
assert(hand, 'The fictional chip/ICM fixture did not parse.');
const decisionCount = compileDecisions(hand).decisions.length;
assert(decisionCount >= 3, `Expected a multi-street hand, found ${decisionCount} decisions.`);
function clonedFixture(id, tournament, time, filename) {
  const text = sourceHandText.replaceAll('TMDEMO004', id).replaceAll('900001', tournament).replace(/\d{2}:\d{2}:\d{2}/, time).replaceAll('Demo HU', `Beta ${id}`);
  const parsed = parseText(text, filename, '', false);
  assert.equal(parsed.problems.length, 0, `Fictional fixture ${id} did not parse cleanly.`);
  assert.equal(parsed.hands.length, 1);
  return { text, hand: parsed.hands[0], filename };
}
const fixtureB = clonedFixture('TMLOCALBETA002', '920002', '20:10:00', 'fictional-heads-up-final-table-b.txt');
const fixtureC = clonedFixture('TMLOCALBETA003', '920003', '20:11:00', 'fictional-heads-up-final-table-c.txt');
const field = [
  ...hand.players.map(player => ({ player: player.name, stack: player.startingStack, bounty: 0 })),
  { player: 'Outside Alpha', stack: 3500, bounty: 0 },
  { player: 'Outside Beta', stack: 9000, bounty: 0 },
];
const icmObjective = { kind: 'icm', version: 1, currency: 'USD', field, payouts: [200000, 120000, 80000, 50000], bounty: { kind: 'none' }, icmSamples: 8 };
const chipObjective = { kind: 'chip-ev' };
const listId = id => id.replace(/^TM/, '');
const unicodeRequestBytes = Buffer.byteLength(JSON.stringify({ hand, settings: settingsLong, objective: chipObjective }));
assert(unicodeRequestBytes > 64 * 1024, `Unicode HTTP request should exceed one Node stream high-water mark; got ${unicodeRequestBytes} bytes.`);
report.fixture = { handId: hand.id, authoredSource: 'src/demo.ts#TMDEMO004', chipEV: true, decisionCount, tablePlayers: hand.players.length, otherTablePlayersInICMField: 2, icmFieldPlayers: field.length, payoutsMinorCurrencyUnits: icmObjective.payouts, unicodeTableCodePoints: [...unicodeTableName].length, unicodeRequestBytes };
let page;
let onlineContext;
let backupPath;
let port;

try {
  await check('source-build-identity', async () => {
    await build({ build: { outDir: buildDir, emptyOutDir: true } });
    const after = await sourceManifest();
    assert.equal(after.sha256, sourceBefore.sha256, 'Source changed while the production bundle was built.');
    const assets = await manifest(buildDir);
    assert(assets.files.some(file => file.path === 'index.html'));
    report.build = { path: buildDir, sourceSha256: sourceBefore.sha256, assetsSha256: assets.sha256, assets };
    await writeFile(join(evidence, 'build-manifest.json'), JSON.stringify(report.build, null, 2));
    await persist();
    return { sourceSha256: sourceBefore.sha256, buildSha256: assets.sha256, assetCount: assets.files.length, baselineMatch: true };
  });

  port = await freeLoopbackPort();
  backendOrigin = `http://127.0.0.1:${port}`;
  backendDeadline = Date.now() + report.limits.overallBackendSeconds * 1000;
  backend = startBackend('backend-initial', port);
  const health = await waitForBackend(backend, 'initial backend');
  const emptyJobs = await api('/api/session-jobs');
  assert.deepEqual(emptyJobs, [], 'The isolated job directory must start empty.');
  report.backend = { port, origin: backendOrigin, jobDir, initialHealth: health, initialJobCount: 0 };
  await check('actual-http-backend-child-start', async () => ({ port, protocol: health.protocol, capabilities: health.capabilities, isolatedJobDir: jobDir, emptyCache: true }));
  console.log(`actual-server run started: pid=${backend.pid}, port=${port}, jobs=${jobDir}`);

  const proxy = apiProxy(backendOrigin);
  previewServer = await preview({ build: { outDir: buildDir }, preview: { host: '127.0.0.1', port: 0, open: false, proxy: { '/api': proxy } } });
  frontendOrigin = previewServer.resolvedUrls.local[0];
  browser = await playwright.chromium.launch({ headless: true, channel: 'chrome' });
  onlineContext = await browser.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' });
  contexts.add(onlineContext);
  await onlineContext.addInitScript(value => {
    try {
      window.localStorage.setItem('riverlab-session-settings', JSON.stringify(value.settings));
      window.localStorage.setItem('riverlab-locale', 'en');
    } catch { /* about:blank has an opaque origin before the app navigation. */ }
    window.__acceptanceNarrations = 0;
    if (window.speechSynthesis) window.speechSynthesis.speak = () => { window.__acceptanceNarrations++; };
  }, { settings: settingsLong });
  page = await onlineContext.newPage();
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(frontendOrigin);
  await page.getByRole('heading', { name: 'Session review', exact: true }).waitFor();

  await check('fictional-hand-import-and-active-checkpoint', async () => {
    await page.getByLabel('Import GGPoker history files', { exact: true }).setInputFiles({
      name: 'fictional-final-table-a.txt', mimeType: 'text/plain', buffer: Buffer.from(handText),
    });
    await page.locator('.hand-item').filter({ hasText: listId(hand.id) }).waitFor();
    const id = await boundedPoll(async () => {
      const jobs = await api('/api/session-jobs');
      return jobs.find(job => job.handId === hand.id && job.objectiveKind === 'chip-ev')?.id;
    }, value => !!value, 'real imported chip job');
    const job = await boundedPoll(async () => {
      const value = await api(`/api/session-jobs/${id}`);
      if (value.state === 'error') throw new Error(`Actual child solver failed before checkpoint: ${value.error ?? value.progress}`);
      return value;
    }, value => value?.state === 'running' && !!value.trainingCheckpoint, 'active child training checkpoint');
    const savedRequest = JSON.parse(await readFile(join(jobDir, `${id}.json`), 'utf8'));
    assert.equal(savedRequest.input.hand.raw, hand.raw, 'The actual HTTP server must preserve the complete Unicode hand source in its stored request.');
    assert.equal(savedRequest.input.hand.table, unicodeTableName);
    assert(Buffer.byteLength(savedRequest.input.hand.raw) > 32 * 1024, 'Unicode raw source should be large enough to span HTTP chunks.');
    const sidecar = join(jobDir, `${id}.training`);
    const sidecarStat = await stat(sidecar);
    assert.equal(job.handIdentity, handIdentity(hand));
    assert.equal(job.totalDecisions, decisionCount);
    assert.equal(job.trainingCheckpoint.engine, 'outcome-cfr-abstract-v1');
    assert.equal(job.trainingCheckpoint.cursor, job.currentCursor);
    assert(sidecarStat.size > 40, 'Training checkpoint sidecar must be a real persisted file.');
    report.backend.chipJobId = id;
    report.backend.checkpoint = { sidecar, bytes: sidecarStat.size, engine: job.trainingCheckpoint.engine, cursor: job.trainingCheckpoint.cursor, attempt: job.attempt };
    return { handId: hand.id, handIdentity: job.handIdentity, jobId: id, decisions: job.totalDecisions, sidecarBytes: sidecarStat.size, checkpointEngine: job.trainingCheckpoint.engine, attempt: job.attempt, unicodeHttpRoundTripBytes: Buffer.byteLength(savedRequest.input.hand.raw), unicodeExact: true };
  });

  await check('real-queue-stop-resume-prioritize-english-and-chinese', async () => {
    await page.getByLabel('Import GGPoker history files', { exact: true }).setInputFiles([
      { name: fixtureB.filename, mimeType: 'text/plain', buffer: Buffer.from(fixtureB.text) },
      { name: fixtureC.filename, mimeType: 'text/plain', buffer: Buffer.from(fixtureC.text) },
    ]);
    await page.locator('.hand-item').filter({ hasText: listId(fixtureB.hand.id) }).waitFor();
    await page.locator('.hand-item').filter({ hasText: listId(fixtureC.hand.id) }).waitFor();
    await page.waitForFunction(id => document.querySelector('.hand-meta')?.textContent.includes(`#${id}`), fixtureB.hand.id);
    const idB = await boundedPoll(async () => (await api('/api/session-jobs')).find(job => job.handId === fixtureB.hand.id)?.id, value => !!value, 'queued second fictional job');
    const idC = await boundedPoll(async () => (await api('/api/session-jobs')).find(job => job.handId === fixtureC.hand.id)?.id, value => !!value, 'queued third fictional job');
    const rowB = () => page.locator('.queue-item').filter({ hasText: fixtureB.hand.id });
    await page.getByRole('button', { name: 'Background jobs', exact: true }).click();
    await boundedPoll(() => api(`/api/session-jobs/${idB}`), value => value?.state === 'queued', 'second job waits behind the active child');
    await rowB().getByRole('button', { name: 'Prioritize', exact: true }).click();
    let jobB = await boundedPoll(() => api(`/api/session-jobs/${idB}`), value => value?.events?.some(event => event.type === 'prioritized'), 'real priority event');
    assert(jobB.priority > 0);
    await rowB().getByRole('button', { name: 'Stop', exact: true }).click();
    jobB = await boundedPoll(() => api(`/api/session-jobs/${idB}`), value => value?.state === 'cancelled' && value.events.some(event => event.type === 'cancelled'), 'real queue stop');
    await boundedPoll(async () => page.locator('.session-job-status strong').innerText().catch(() => ''), value => value.includes('cancelled'), 'selected matrix reflects queue stop');
    await rowB().getByRole('button', { name: 'Resume analysis', exact: true }).click();
    jobB = await boundedPoll(() => api(`/api/session-jobs/${idB}`), value => value?.state === 'queued' && value.events.some(event => event.type === 'resumed'), 'real queue resume');
    await boundedPoll(async () => page.locator('.session-job-status strong').innerText().catch(() => ''), value => value.includes('queued'), 'selected matrix reflects queue resume');
    await rowB().getByRole('button', { name: 'Stop', exact: true }).click();
    await boundedPoll(() => api(`/api/session-jobs/${idB}`), value => value?.state === 'cancelled', 'second queue stop before restart');
    assert(pageErrors.length === 0, pageErrors.join('\n'));
    await boundedPoll(async () => page.locator('.session-job-status strong').innerText().catch(() => ''), value => value.includes('cancelled'), 'selected matrix reflects second queue stop');
    const statusEn = await page.locator('.session-job-status strong').innerText();
    assert(statusEn.includes('cancelled'));

    await page.getByRole('button', { name: 'Switch to Simplified Chinese', exact: true }).click();
    const queueToggle = page.locator('.queue-panel > button');
    await queueToggle.waitFor();
    assert((await queueToggle.innerText()).startsWith('后台任务'), `Chinese queue button was: ${await queueToggle.innerText()}`);
    await rowB().getByRole('button', { name: '恢复分析', exact: true }).click();
    await boundedPoll(() => api(`/api/session-jobs/${idB}`), value => value?.state === 'queued', 'Chinese queue resume');
    await rowB().getByRole('button', { name: '停止', exact: true }).click();
    await boundedPoll(() => api(`/api/session-jobs/${idB}`), value => value?.state === 'cancelled', 'Chinese queue stop');
    const statusZh = await boundedPoll(async () => page.locator('.session-job-status strong').innerText().catch(() => ''), value => value.includes('已停止'), 'selected matrix reflects Chinese queue stop');
    assert(statusZh.includes('已停止'), `Chinese selected matrix status was: ${statusZh}`);
    await page.getByRole('button', { name: '切换为英语', exact: true }).click();
    assert.equal((await api(`/api/session-jobs/${idC}`)).state, 'queued');
    report.backend.queueJobIds = { prioritizedAndStopped: idB, waiting: idC };
    return { selectedHandAtAction: fixtureB.hand.id, englishStopResumePriority: true, chineseQueueResumeStop: true, englishStatus: statusEn, chineseStatus: statusZh, lowerPriorityJob: idC };
  });

  await check('real-process-shutdown-restart-and-checkpoint-restore', async () => {
    const before = await api(`/api/session-jobs/${report.backend.chipJobId}`);
    assert.equal(before.state, 'running');
    const oldAttempt = before.attempt;
    const oldPid = backend.pid;
    await stopBackend(backend, 'backend-before-restart');
    assert.equal(backend.exitCode, 0, 'Backend should shut down through its SIGTERM handler.');
    const savedJobPath = join(jobDir, `${before.id}.json`);
    const saved = JSON.parse(await readFile(savedJobPath, 'utf8')).job;
    assert.equal(saved.state, 'queued', 'Graceful server shutdown must durably pause the running job.');
    assert(saved.events.some(event => event.type === 'shutdown'));
    assert(existsSync(join(jobDir, `${before.id}.training`)), 'Checkpoint sidecar must survive server shutdown.');
    backend = startBackend('backend-after-restart', port);
    await waitForBackend(backend, 'restarted backend');
    const recovered = await boundedPoll(() => api(`/api/session-jobs/${before.id}`), value => value?.attempt > oldAttempt && value.events?.some(event => event.type === 'training-resumed'), 'restored child training event');
    assert.notEqual(backend.pid, oldPid);
    assert(recovered.events.some(event => event.type === 'shutdown'));
    assert(recovered.events.some(event => event.type === 'training-resumed'));
    assert.equal(recovered.trainingCheckpoint?.engine ?? before.trainingCheckpoint.engine, before.trainingCheckpoint.engine);
    assert.equal(recovered.attempt, oldAttempt + 1);
    report.backend.restart = { oldPid, newPid: backend.pid, stateOnDiskBeforeRestart: saved.state, oldAttempt, newAttempt: recovered.attempt, restoredEvent: recovered.events.find(event => event.type === 'training-resumed'), priorCheckpointEngine: before.trainingCheckpoint.engine, sidecarRetained: true };

    // Resume queued work in the browser, prioritize it while the recovered chip job is active,
    // then stop jobs through the real queue and verify the real scheduler order.
    await page.locator('.hand-item').filter({ hasText: listId(fixtureB.hand.id) }).click();
    if (await page.locator('.queue-panel > button').getAttribute('aria-expanded') !== 'true') await page.getByRole('button', { name: 'Background jobs', exact: true }).click();
    const rowB = () => page.locator('.queue-item').filter({ hasText: fixtureB.hand.id });
    const idB = report.backend.queueJobIds.prioritizedAndStopped;
    const idC = report.backend.queueJobIds.waiting;
    await rowB().getByRole('button', { name: 'Resume analysis', exact: true }).click();
    await boundedPoll(() => api(`/api/session-jobs/${idB}`), value => value?.state === 'queued', 'post-restart B resume');
    await rowB().getByRole('button', { name: 'Prioritize', exact: true }).click();
    const priorityB = await api(`/api/session-jobs/${idB}`);
    assert(priorityB.priority > (await api(`/api/session-jobs/${idC}`)).priority);
    await api(`/api/session-jobs/${before.id}`, 'DELETE');
    const firstAfterRecovered = await boundedPoll(async () => ({ b: await api(`/api/session-jobs/${idB}`), c: await api(`/api/session-jobs/${idC}`) }), pair => pair.b.state === 'running', 'prioritized queued job starts before older waiting work');
    assert.equal(firstAfterRecovered.c.state, 'queued');
    await boundedPoll(async () => page.locator('.session-job-status strong').innerText().catch(() => ''), value => value.includes('running'), 'selected matrix reflects real prioritized job');
    await rowB().getByRole('button', { name: 'Stop', exact: true }).click();
    await boundedPoll(() => api(`/api/session-jobs/${idB}`), value => value?.state === 'cancelled', 'prioritized running job stopped');
    await boundedPoll(() => api(`/api/session-jobs/${idC}`), value => value?.state === 'running', 'next real queued job starts after stop');
    await page.locator('.hand-item').filter({ hasText: listId(fixtureC.hand.id) }).click();
    const rowC = () => page.locator('.queue-item').filter({ hasText: fixtureC.hand.id });
    await rowC().getByRole('button', { name: 'Stop', exact: true }).click();
    await boundedPoll(() => api(`/api/session-jobs/${idC}`), value => value?.state === 'cancelled', 'selected third hand queue stop');
    await boundedPoll(async () => page.locator('.session-job-status strong').innerText().catch(() => ''), value => value.includes('cancelled'), 'selected third-hand matrix reflects queue stop');
    const selectedStatus = await page.locator('.session-job-status strong').innerText();
    assert(selectedStatus.includes('cancelled'));
    report.backend.realPriorityOrder = { firstStarted: idB, stillQueued: idC, actualSchedulerHonoredPriority: true };
    return { oldPid, newPid: backend.pid, sidecarBytes: (await stat(join(jobDir, `${before.id}.training`))).size, restoredEvent: true, attempt: recovered.attempt, prioritizedJobStartedFirst: firstAfterRecovered.b.id, otherJobRemainedQueued: firstAfterRecovered.c.state, selectedMatrixStopStatus: selectedStatus };
  });

  await check('chip-icm-identity-and-complete-actual-results', async () => {
    const chipId = (await api('/api/session-jobs', 'POST', { hand, settings: settingsFast, objective: chipObjective })).id;
    const icmId = (await api('/api/session-jobs', 'POST', { hand, settings: settingsFast, objective: icmObjective })).id;
    assert.notEqual(chipId, icmId, 'The same hand and budget must receive separate immutable identities for chip EV and ICM.');
    assert.equal(await browserJobId(hand, settingsFast, chipObjective), chipId);
    assert.equal(await browserJobId(hand, settingsFast, icmObjective), icmId);
    const chip = await boundedPoll(() => api(`/api/session-jobs/${chipId}`), value => value?.state === 'completed', 'completed chip-EV study');
    const icm = await boundedPoll(() => api(`/api/session-jobs/${icmId}`), value => value?.state === 'completed', 'completed exact-field ICM study');
    assert.equal(chip.handIdentity, icm.handIdentity);
    assert.equal(chip.handIdentity, handIdentity(hand));
    assert.equal(chip.objective.kind, 'chip-ev');
    assert.equal(icm.objective.kind, 'icm');
    assert.equal(icm.objective.currency, 'USD');
    assert.equal(icm.objective.field.length, 4, 'The exact ICM fixture must contain the two seated players plus two explicit outside players.');
    assert.equal(icm.objective.field.filter(player => hand.players.some(seated => seated.name === player.player)).length, hand.players.length);
    assert(Object.values(chip.results).every(result => result.utility?.unit === 'chips'));
    assert(Object.values(icm.results).every(result => result.utility?.unit === 'minor-currency' && result.utility.currency === 'USD' && result.utility.method === 'exact-icm'));
    for (const job of [chip, icm]) {
      assert.equal(job.state, 'completed');
      assert.equal(job.issues.length, 0);
      assert.equal(Object.keys(job.results).length, decisionCount);
      assert(Object.values(job.results).every(result => result.node.rows.length > 0 && result.node.rows.every(row => Math.abs(row.actions.reduce((sum, action) => sum + action.frequency, 0) - 1) < 1e-6)));
    }
    report.backend.completedStudies = { chipId, icmId, commonHandIdentity: chip.handIdentity, decisions: decisionCount, icmFieldPlayers: icm.objective.field.length, icmMethod: Object.values(icm.results)[0].utility.method };
    return { chipId, icmId, sameHandIdentity: chip.handIdentity, immutableIdsDistinct: true, chipDecisions: Object.keys(chip.results).length, icmDecisions: Object.keys(icm.results).length, icmFieldPlayers: icm.objective.field.length, icmMethod: Object.values(icm.results)[0].utility.method };
  });

  await check('saved-result-review-and-real-library-backup', async () => {
    await page.locator('.hand-item').filter({ hasText: listId(hand.id) }).click();
    await page.locator('.saved-studies summary').click();
    const savedRows = page.locator('.saved-study-list > div');
    await page.waitForFunction(id => [...document.querySelectorAll('.saved-study-list>div')].some(row => row.textContent.includes(id)), report.backend.completedStudies.icmId.slice(0, 8));
    const icmRow = savedRows.filter({ hasText: 'ICM' }).filter({ hasText: 'USD' });
    await icmRow.getByRole('button', { name: 'Open study', exact: true }).click();
    await page.waitForFunction(() => {
      const status = document.querySelector('.session-job-status strong')?.textContent ?? '';
      return /\d+\s*\/\s*\d+/.test(status) && status.includes('completed');
    }, undefined, { timeout: Math.max(1, Math.min(45000, backendDeadline - Date.now())) });
    const resultGrid = page.locator('.session-analysis .strategy-workspace .range-grid');
    await resultGrid.waitFor();
    await page.locator('.session-analysis .strategy-workspace .range-cell.has-mix').first().waitFor();
    assert((await page.locator('.tournament-setup strong').innerText()).includes('USD'));
    const completedStatus = await page.locator('.session-job-status strong').innerText();
    const solvedCells = await page.locator('.session-analysis .strategy-workspace .range-cell.has-mix').count();
    await page.getByRole('button', { name: 'Backup and restore', exact: true }).click();
    const downloadWait = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download backup', exact: true }).click();
    const download = await downloadWait;
    backupPath = join(evidence, 'fictional-library.zip');
    await download.saveAs(backupPath);
    const archiveEntries = unzipSync(new Uint8Array(await readFile(backupPath)));
    assert(archiveEntries['riverlab-library.json']);
    const archive = JSON.parse(strFromU8(archiveEntries['riverlab-library.json']));
    const parsed = await parseArchive(archive);
    assert.deepEqual(parsed.warnings, []);
    assert(parsed.library.hands.some(value => value.id === hand.id));
    assert(parsed.library.sources.some(value => value.text.includes(handText)));
    assert(parsed.library.snapshots.some(value => value.id === report.backend.completedStudies.chipId && value.objective.kind === 'chip-ev'));
    assert(parsed.library.snapshots.some(value => value.id === report.backend.completedStudies.icmId && value.objective.kind === 'icm'));
    assert.equal(parsed.library.snapshots.find(value => value.id === report.backend.completedStudies.icmId).state, 'completed');
    report.backup = { path: backupPath, bytes: (await stat(backupPath)).size, hands: parsed.library.hands.length, sourceArtifacts: parsed.library.sources.length, snapshots: parsed.library.snapshots.length, chipId: report.backend.completedStudies.chipId, icmId: report.backend.completedStudies.icmId };
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    return { reviewStatus: completedStatus, strategyMatrixCellsWithResults: solvedCells, backupBytes: report.backup.bytes, backupHands: report.backup.hands, backupSnapshots: report.backup.snapshots, originalSourcePreserved: true, completedChipAndIcmSnapshots: true };
  });

  await check('cached-restore-review-with-backend-offline-in-zh-cn', async () => {
    const liveJobs = await api('/api/session-jobs');
    for (const job of liveJobs) if (['queued', 'running'].includes(job.state)) await api(`/api/session-jobs/${job.id}`, 'DELETE');
    await stopBackend(backend, 'backend-offline-review');
    assert.equal(backend.exitCode, 0);
    backend = undefined;

    const offline = await browser.newContext({ acceptDownloads: true, viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' });
    contexts.add(offline);
    const offlineTimeout = Math.max(1, Math.min(report.limits.uiWaitMaxMs, backendDeadline - Date.now()));
    offline.setDefaultTimeout(offlineTimeout);
    offline.setDefaultNavigationTimeout(offlineTimeout);
    let apiRequests = 0;
    await offline.addInitScript(() => {
      try { window.localStorage.setItem('riverlab-locale', 'zh-CN'); }
      catch { /* about:blank has an opaque origin before the app navigation. */ }
      if (window.speechSynthesis) window.speechSynthesis.speak = () => {};
    });
    await offline.route('**/api/**', async route => {
      apiRequests++;
      if (!['GET', 'HEAD'].includes(route.request().method())) offlineWrites++;
      await route.abort('connectionrefused');
    });
    const offlinePage = await offline.newPage();
    offlinePage.on('pageerror', error => pageErrors.push(`${offlinePage.url()}: ${error.message}`));
    await offlinePage.goto(frontendOrigin);
    await offlinePage.getByRole('heading', { name: '牌局复盘', exact: true }).waitFor();
    await offlinePage.getByRole('button', { name: '备份与恢复', exact: true }).click();
    await offlinePage.getByLabel('备份文件', { exact: true }).setInputFiles(backupPath);
    await offlinePage.getByRole('heading', { name: '恢复预览', exact: true }).waitFor();
    await offlinePage.getByRole('button', { name: '恢复并重新打开牌局库', exact: true }).click();
    await offlinePage.locator('.hand-item').filter({ hasText: listId(hand.id) }).click();
    await offlinePage.locator('.saved-studies summary').click();
    const icmRow = offlinePage.locator('.saved-study-list > div').filter({ hasText: 'ICM' }).filter({ hasText: 'USD' });
    await icmRow.waitFor();
    const openStudy = icmRow.getByRole('button', { name: '打开分析', exact: true });
    if (await openStudy.count()) await openStudy.click();
    else await icmRow.getByRole('button', { name: '当前分析', exact: true }).waitFor();
    await offlinePage.waitForFunction(() => (document.querySelector('.session-job-status strong')?.textContent ?? '').includes('已保存结果') && (document.querySelector('.session-job-status strong')?.textContent ?? '').includes('本地求解器离线'));
    const offlineGrid = offlinePage.locator('.session-analysis .strategy-workspace .range-grid');
    await offlineGrid.waitFor();
    await offlinePage.locator('.session-analysis .strategy-workspace .range-cell.has-mix').first().waitFor();
    await offlinePage.getByRole('button', { name: '原始牌谱文本', exact: true }).click();
    assert.equal((await offlinePage.locator('.source-view pre').innerText()).trim(), hand.raw.trim());
    assert.equal(offlineWrites, 0, 'Offline review must not write or requeue solver jobs.');
    assert(apiRequests > 0, 'The offline probe must actually exercise server-unavailable API requests.');
    assert(await offlinePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(pageErrors, []);
    report.offline = { backendStopped: true, apiRequests, attemptedWrites: offlineWrites, viewport: { width: 375, height: 812 }, locale: 'zh-CN', cachedStudyId: report.backend.completedStudies.icmId, sourceTextPreserved: true };
    await offline.close();
    contexts.delete(offline);
    return { backendStopped: true, apiRequests, writes: offlineWrites, zhCn: true, mobileWidth: 375, savedStrategyMatrixLoaded: true, sourceTextPreserved: true, noOverflow: true };
  });

  await check('process-cleanup-and-identity-close', async () => {
    assert.equal(offlineWrites, 0);
    assert.deepEqual(pageErrors, []);
    assert.equal(report.processes.length, 2, 'The initial and recovered backend processes must each have been observed.');
    assert(report.processes.every(item => item.exit?.code === 0 && !item.exit.forced), 'Every owned backend process must exit through its graceful shutdown path.');
    assert.equal(await sourceManifest().then(value => value.sha256), sourceBefore.sha256, 'Production source changed during acceptance.');
    assert(await contexts.size <= 1, 'Only the online acceptance context may remain open.');
    return { sourceUnchanged: true, pageErrors: pageErrors.length, ownerDataUsed: false, processesClosedAtEnd: true, gracefulBackendExits: report.processes.map(item => item.exit) };
  });
} catch (error) {
  if (!report.failures.some(failure => failure.error === String(error))) report.failures.push({ status: 'failed', error: String(error) });
  report.failure = String(error);
  process.exitCode = 1;
} finally {
  for (const context of [...contexts]) {
    try { await context.close(); } catch {}
    contexts.delete(context);
  }
  if (browser) { try { await browser.close(); } catch {} }
  if (previewServer) { try { await new Promise(resolveClose => previewServer.httpServer.close(resolveClose)); } catch {} }
  if (backend && backend.exitCode === null && backend.signalCode === null) {
    try {
      try {
        const jobs = await api('/api/session-jobs');
        for (const job of jobs) if (['queued', 'running'].includes(job.state)) await api(`/api/session-jobs/${job.id}`, 'DELETE');
      } catch {}
      await stopBackend(backend, 'backend-final-cleanup');
    } catch (error) {
      report.cleanupFailure = String(error);
      process.exitCode = 1;
    }
  }
  report.backendLogs = backendLogs;
  report.sourceMatchesBuildAtEnd = report.build?.sourceSha256 === (await sourceManifest().then(value => value.sha256));
  report.finishedAt = new Date().toISOString();
  report.elapsedMs = Date.parse(report.finishedAt) - Date.parse(startedAt);
  for (const item of backendLogs) {
    const target = join(evidence, `${item.label}.log`);
    try {
      assert.equal(digest(await readFile(item.logPath)), item.logSha256, 'The temporary backend log changed before evidence copy.');
      await cp(item.logPath, target);
      assert.equal(digest(await readFile(target)), item.logSha256, 'The retained backend log hash does not match the temporary source.');
      item.copiedEvidencePath = target;
      item.copyHashVerified = true;
    } catch (error) { item.copyError = String(error); }
  }
  if (report.build) {
    const target = join(evidence, 'build');
    try {
      assert.deepEqual(JSON.parse(await readFile(join(evidence, 'build-manifest.json'), 'utf8')), report.build, 'The recorded build manifest must be readable and match the measured build.');
      await cp(buildDir, target, { recursive: true });
      const copiedBuild = await manifest(target);
      assert.equal(copiedBuild.sha256, report.build.assetsSha256, 'Retained production build assets do not match the measured build hash.');
      report.buildEvidence = { path: target, sha256: copiedBuild.sha256, assetCount: copiedBuild.files.length, hashVerified: true };
    } catch (error) { report.buildEvidence = { path: target, hashVerified: false, error: String(error) }; }
  }
  if (existsSync(jobDir)) {
    const target = join(evidence, 'session-jobs');
    try {
      const originalJobs = await manifest(jobDir);
      assert(originalJobs.files.some(file => file.path === `${report.backend.chipJobId}.training`), 'The retained job evidence must include the recovered chip-job checkpoint sidecar.');
      await cp(jobDir, target, { recursive: true });
      const copiedJobs = await manifest(target);
      assert.deepEqual(copiedJobs, originalJobs, 'Retained job/checkpoint files do not match their isolated originals.');
      report.evidenceJobDir = target;
      report.evidenceJobDirManifest = { sha256: copiedJobs.sha256, files: copiedJobs.files, hashVerified: true };
    } catch (error) { report.jobEvidenceCopyError = String(error); }
  }
  const retainedCopiesVerified = !!report.buildEvidence?.hashVerified
    && backendLogs.length >= 1 && backendLogs.every(item => item.copyHashVerified)
    && !!report.evidenceJobDirManifest?.hashVerified;
  report.evidenceRetentionVerified = retainedCopiesVerified;
  if (!retainedCopiesVerified) {
    report.evidenceRetentionFailure = 'Build, backend log, and isolated job/checkpoint evidence copies must all be present and hash-verified.';
    process.exitCode = 1;
  }
  report.isolatedWorkRoot = workRoot;
  try {
    const tempParent = resolve(tmpdir());
    assert(resolve(workRoot).startsWith(`${tempParent}${sep}`), `Refusing to remove work directory outside the OS temp folder: ${workRoot}`);
    assert(basename(workRoot).startsWith('riverlab-local-beta-backend-'), `Refusing to remove unexpected temporary work directory: ${workRoot}`);
    if (retainedCopiesVerified) { await rm(workRoot, { recursive: true, force: true }); report.temporaryWorkRootRemoved = true; }
    else report.temporaryWorkRootRemoved = false;
  }
  catch (error) { report.temporaryWorkRootRemoved = false; report.cleanupFailure = String(error); process.exitCode = 1; }
  report.passed = !report.failure && !report.cleanupFailure && report.temporaryWorkRootRemoved === true && report.evidenceRetentionVerified && report.checks.length === 9 && report.checks.every(item => item.status === 'passed') && report.sourceMatchesBuildAtEnd;
  await persist();
  await writeFile(join(evidence, 'latest.json'), JSON.stringify({ evidence, report: join(evidence, 'report.json'), passed: report.passed }, null, 2));
  console.log(`Evidence: ${evidence}`);
}

