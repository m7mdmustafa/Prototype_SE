#!/usr/bin/env node
/**
 * Capture the six prototype screens at a desktop and a phone width.
 *
 *   cd Prototype
 *   node scripts/capture-screenshots.mjs
 *   node scripts/capture-screenshots.mjs --build
 *
 * Run this in a normal desktop session: it starts the app on a scratch database,
 * seeds the demo week, and drives whichever of Chrome, Edge or Firefox is installed
 * in headless mode. The PNGs land in
 * ../Milestone_2_Prototyping_and_Final_Deliverables/Screenshots/ with the names the
 * Final Report build looks for (<key>-desktop.png, <key>-phone.png).
 *
 * Chrome and Edge are driven through the DevTools protocol rather than --screenshot:
 * on Windows their window cannot be narrower than about 500 px, so a command-line
 * phone capture lays the page out wider than 390 px and crops it. Emulation sets the
 * viewport exactly, and every capture is measured afterwards, so a cropped file is
 * reported instead of being written. Browsers are tried in turn, so a machine where
 * Chrome cannot start still gets its screenshots from Edge or Firefox.
 *
 * --build rebuilds the five DOCX documents and their PDFs after a clean capture, so
 * the new figures reach the Final Report in one run.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = join(HERE, '..');
const ROOT = join(APP, '..');
const OUT = join(APP, '..', 'Milestone_2_Prototyping_and_Final_Deliverables', 'Screenshots');
const DB = join(tmpdir(), `nutriquest-shots-${process.pid}.db`);
const PORT = 3410;
const BASE = `http://127.0.0.1:${PORT}`;

const VIEWPORTS = [
  ['desktop', 1280, 900],
  ['phone', 390, 844]
];

const SCREENS = [
  ['01-onboarding', '#/onboarding'],
  ['02-dashboard', '#/dashboard'],
  ['03-planner', '#/planner'],
  ['04-log', '#/log'],
  ['05-quests', '#/quests'],
  ['06-settings', '#/settings']
];

const BROWSERS = [
  ['chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'],
  ['chrome', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'],
  ['edge', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'],
  ['edge', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'],
  ['firefox', 'C:/Program Files/Mozilla Firefox/firefox.exe']
];

const PYTHON = 'C:/Users/moham/AppData/Local/Programs/Python/Python312/python.exe';

const PDF_JOBS = [
  'Milestone_1_Research_and_System_Design/Project_Proposal',
  'Milestone_1_Research_and_System_Design/Requirements_Document',
  'Milestone_1_Research_and_System_Design/User_Stories',
  'Milestone_2_Prototyping_and_Final_Deliverables/Design_Document',
  'Milestone_2_Prototyping_and_Final_Deliverables/Final_Report',
  'Milestone_2_Prototyping_and_Final_Deliverables/Milestone_1_Submissions/Project_Proposal',
  'Milestone_2_Prototyping_and_Final_Deliverables/Milestone_1_Submissions/Requirements_Document',
  'Milestone_2_Prototyping_and_Final_Deliverables/Milestone_1_Submissions/User_Stories'
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findBrowsers() {
  const found = [];
  for (const [kind, path] of BROWSERS) {
    if (existsSync(path) && !found.some((browser) => browser.path === path)) found.push({ kind, path });
  }
  return found;
}

async function waitForFile(file, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (existsSync(file)) return true;
    await sleep(50);
  }
  return false;
}

function cdpSession(ws) {
  let nextId = 0;
  const pending = new Map();
  const events = [];

  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    const entry = pending.get(message.id);
    if (entry) {
      pending.delete(message.id);
      clearTimeout(entry.timer);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message.result);
      return;
    }
    if (message.method) events.push(message);
  });

  return {
    send(method, params = {}, sessionId) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`${method} timed out`));
        }, 20000);
        pending.set(id, { resolve, reject, timer });
        ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      });
    },
    async waitFor(method, sessionId, timeoutMs = 20000) {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const index = events.findIndex((e) => e.method === method && (!sessionId || e.sessionId === sessionId));
        if (index >= 0) return events.splice(index, 1)[0];
        await sleep(50);
      }
      throw new Error(`${method} did not arrive`);
    }
  };
}

async function captureChromium(browser, url, width, height, file) {
  const profile = join(tmpdir(), `nutriquest-shots-profile-${process.pid}-${width}-${Date.now()}`);
  const portFile = join(profile, 'DevToolsActivePort');
  const child = spawn(browser.path, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'
  ], { stdio: 'ignore' });

  let ws;
  try {
    if (!await waitForFile(portFile, 20000)) throw new Error('the browser did not open a debugging port');
    const [port, path] = readFileSync(portFile, 'utf8').trim().split('\n');
    ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('could not talk to the browser')), { once: true });
    });

    const cdp = cdpSession(ws);
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    const scale = width < 600 ? 2 : 1;
    await cdp.send('Emulation.setDeviceMetricsOverride',
      { width, height, deviceScaleFactor: scale, mobile: width < 600 }, sessionId);

    const loaded = cdp.waitFor('Page.loadEventFired', sessionId);
    await cdp.send('Page.navigate', { url }, sessionId);
    await loaded;
    await cdp.send('Runtime.evaluate', {
      expression: 'document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 400))).then(() => true)',
      awaitPromise: true
    }, sessionId);

    const layout = await cdp.send('Runtime.evaluate', {
      expression: '({ content: document.documentElement.scrollWidth, viewport: window.innerWidth })',
      returnByValue: true
    }, sessionId);
    if (layout.result.value.content > layout.result.value.viewport + 1) {
      console.log(`  the page is ${layout.result.value.content}px wide inside a ${width}px viewport`);
    }

    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId);
    const buffer = Buffer.from(shot.data, 'base64');
    writeFileSync(file, buffer);
    const pngWidth = buffer.readUInt32BE(16);
    if (pngWidth !== width * scale) {
      console.log(`  captured ${pngWidth}px wide, expected ${width * scale}px`);
      return false;
    }
    return buffer.length > 1000;
  } catch (error) {
    console.log(`  ${error.message}`);
    return false;
  } finally {
    if (ws) ws.close();
    child.kill();
  }
}

async function captureWith(browser, url, width, height, file) {
  if (browser.kind === 'firefox') {
    const profile = join(tmpdir(), `nutriquest-shots-profile-${process.pid}`);
    spawnSync(browser.path, ['--headless', '--no-remote', '--profile', profile,
      '--window-size', `${width},${height}`, '--screenshot', file, url],
    { cwd: APP, timeout: 45000, stdio: 'ignore' });
    if (!existsSync(file) || statSync(file).size < 1000) return false;
    const pngWidth = readFileSync(file).readUInt32BE(16);
    if (pngWidth !== width) {
      console.log(`  firefox captured ${pngWidth}px wide, expected ${width}px`);
      rmSync(file, { force: true });
      return false;
    }
    return true;
  }
  return captureChromium(browser, url, width, height, file);
}

async function captureScreen(browsers, url, width, height, file) {
  for (const browser of browsers) {
    if (await captureWith(browser, url, width, height, file)) return true;
    console.log(`  ${browser.kind} produced no usable ${file.split(/[\\/]/).pop()}`);
  }
  return false;
}

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return true;
    } catch {
      // server not up yet
    }
    await sleep(250);
  }
  return false;
}

function startServer() {
  return spawn(process.execPath, [join(APP, 'server.js')], {
    cwd: APP,
    env: { ...process.env, DB_PATH: DB, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: 'ignore'
  });
}

function seed() {
  const out = spawnSync(process.execPath, [join(APP, 'scripts', 'seed.js')], {
    cwd: APP,
    env: { ...process.env, DB_PATH: DB },
    encoding: 'utf8'
  });
  if (out.status !== 0) {
    throw new Error(`seed failed: ${out.stderr || out.stdout}`);
  }
}

async function capture(browsers, keys) {
  const server = startServer();
  try {
    if (!await waitForServer()) throw new Error(`the app did not answer on ${BASE}`);
    let ok = 0;
    for (const [key, hash] of SCREENS) {
      if (keys && !keys.includes(key)) continue;
      for (const [suffix, width, height] of VIEWPORTS) {
        const file = join(OUT, `${key}-${suffix}.png`);
        if (await captureScreen(browsers, `${BASE}/${hash}`, width, height, file)) {
          ok += 1;
          console.log(`  wrote ${key}-${suffix}.png`);
        } else {
          console.log(`  FAILED ${key}-${suffix}.png`);
        }
      }
    }
    return ok;
  } finally {
    server.kill();
    await sleep(400);
  }
}

function buildDeliverables() {
  const docs = spawnSync(process.execPath, [join(ROOT, '.tools/docs/build-docs.mjs')], { cwd: ROOT, stdio: 'inherit' });
  if (docs.status !== 0) throw new Error('build-docs.mjs failed');
  if (!existsSync(PYTHON)) throw new Error(`Python 3.12 not found at ${PYTHON}`);
  for (const job of PDF_JOBS) {
    const result = spawnSync(PYTHON, [join(ROOT, '.tools/pdf/docx_to_pdf.py'), `${job}.docx`, `${job}.pdf`], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, PYTHONPATH: join(ROOT, '.tools/tmp/pylibs312') }
    });
    if (result.status !== 0) throw new Error(`PDF export failed for ${job}: ${result.stderr || result.stdout}`);
    const size = statSync(join(ROOT, `${job}.pdf`)).size / 1048576;
    console.log(`  ${job.split('/').pop()}.pdf  ${size.toFixed(1)} MB`);
  }
}

async function main() {
  const browsers = findBrowsers();
  if (!browsers.length) {
    console.error('No Chrome, Edge or Firefox found in the usual Windows locations.');
    process.exit(1);
  }
  console.log(`Browsers available: ${browsers.map((browser) => browser.kind).join(', ')}`);
  mkdirSync(OUT, { recursive: true });
  rmSync(DB, { force: true });

  console.log('First run: an empty profile, so the onboarding screen renders.');
  let ok = await capture(browsers, ['01-onboarding']);

  console.log('Seeding the demo week, then capturing the five app screens.');
  seed();
  ok += await capture(browsers, SCREENS.slice(1).map(([key]) => key));

  rmSync(DB, { force: true });
  console.log(`\n${ok} of 12 captures written to ${OUT}`);
  if (ok === 12) {
    if (process.argv.includes('--build')) {
      console.log('Rebuilding the documents, then the PDFs.');
      buildDeliverables();
      console.log('Documents and PDFs rebuilt with the new figures.');
    } else {
      console.log('Next: node scripts/capture-screenshots.mjs --build   (capture, rebuild and export in one run)');
    }
  } else {
    console.log('Some captures failed. Run the app with npm start and check it loads, then try again.');
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  rmSync(DB, { force: true });
  process.exit(1);
});
