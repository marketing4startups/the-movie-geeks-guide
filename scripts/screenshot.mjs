import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const [url = 'http://localhost:4173/', output = 'screenshot.png', widthArg = '390', heightArg = '844', scrollArg = '0', action = ''] =
  process.argv.slice(2);
const width = Number(widthArg);
const height = Number(heightArg);
const scrollY = Number(scrollArg);
const port = 9339;
const profile = path.join(os.tmpdir(), `empire-edge-${Date.now()}`);

const edge = spawn(
  edgePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--hide-scrollbars',
    '--disable-extensions',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getJson(pathname) {
  const response = await fetch(`http://127.0.0.1:${port}${pathname}`);
  if (!response.ok) throw new Error(`CDP HTTP ${response.status}`);
  return response.json();
}

async function waitForTarget() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const targets = await getJson('/json/list');
      const page = targets.find((target) => target.type === 'page');
      if (page) return page;
    } catch {
      /* browser is still starting */
    }
    await sleep(200);
  }
  throw new Error('Timed out waiting for Edge');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      } else if (message.method && this.events.has(message.method)) {
        this.events.get(message.method).forEach((callback) => callback(message.params));
        this.events.delete(message.method);
      }
    });
  }

  ready() {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  once(method) {
    return new Promise((resolve) => {
      if (!this.events.has(method)) this.events.set(method, []);
      this.events.get(method).push(resolve);
    });
  }

  close() {
    this.ws.close();
  }
}

let cdp;
try {
  const target = await waitForTarget();
  cdp = new CDP(target.webSocketDebuggerUrl);
  await cdp.ready();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 800,
  });
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url });
  await loaded;
  if (action) {
    await cdp.send('Runtime.evaluate', {
      expression: action,
      awaitPromise: true,
    });
    await new Promise((resolve) => setTimeout(resolve, 450));
  }
  const isSelector = Number.isNaN(scrollY);
  await cdp.send('Runtime.evaluate', {
    expression: `(async () => { await document.fonts.ready; ${
      isSelector
        ? `document.querySelector(${JSON.stringify(scrollArg)})?.scrollIntoView({behavior: 'instant'});`
        : `if (${scrollY}) window.scrollTo({top: ${scrollY}, behavior: 'instant'});`
    } await new Promise(r => setTimeout(r, 350)); })()`,
    awaitPromise: true,
  });
  const info = await cdp.send('Runtime.evaluate', {
    expression:
      '({innerWidth, scrollY, scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight})',
    returnByValue: true,
  });
  const shot = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  const bytes = Buffer.from(shot.data, 'base64');
  const outputPath = path.resolve(output);
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, bytes);
  console.log(JSON.stringify({ outputPath, bytes: bytes.length, info: info.result.value }, null, 2));
} finally {
  if (cdp) cdp.close();
  edge.kill();
  await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
}
