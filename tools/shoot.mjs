// Takes the site's screenshots: serves app/ on a local port, drives headless Chrome over the DevTools protocol
// (Node 22's own WebSocket and fetch, nothing to install) and saves a JPEG per entry of shots.json, lowering the
// quality until each file is under the gate's 256 KiB. Also reports console errors seen while the pages ran.
//
// usage: node tools/shoot.mjs [--only <file>] [--out <dir>]
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };
const outDir = resolve(flag('--out') || 'screenshots');
const only = flag('--only');
const shots = JSON.parse(readFileSync('shots.json', 'utf8')).filter(s => !only || s.file === only);
const MAX_BYTES = 256 * 1024 - 2048;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
export function serveApp(root = resolve('app')) {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = join(root, path === '/' ? 'index.html' : path);
    if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok(server)));
}

const BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];

export async function launchBrowser() {
  const exe = BROWSERS.find(p => existsSync(p));
  if (!exe) throw new Error('no Chrome or Edge found');
  const profile = mkdtempSync(join(tmpdir(), 'dealproof-chrome-'));
  const port = 9300 + Math.floor(Math.random() * 500);
  const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const page = list.find(t => t.type === 'page'); if (page) return { proc, page }; } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('browser did not start');
}

// A small DevTools client: send(method, params) resolves with the result; events go to listeners.
export function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const waiting = new Map();
  const listeners = [];
  ws.onmessage = e => {
    const msg = JSON.parse(e.data);
    if (msg.id && waiting.has(msg.id)) { const { ok, fail } = waiting.get(msg.id); waiting.delete(msg.id); msg.error ? fail(new Error(msg.error.message)) : ok(msg.result); }
    else listeners.forEach(fn => fn(msg));
  };
  return new Promise(ready => ws.onopen = () => ready({
    send: (method, params = {}) => new Promise((ok, fail) => { waiting.set(++id, { ok, fail }); ws.send(JSON.stringify({ id, method, params })); }),
    on: fn => listeners.push(fn),
    close: () => ws.close(),
  }));
}

export async function waitFor(cdp, expression, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const { result } = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.value) return result.value;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('timed out waiting for ' + expression);
}

function jpegSize(buf) {
  for (let i = 2; i < buf.length;) {
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

async function main() {
  const server = await serveApp();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const { proc, page } = await launchBrowser();
  const cdp = await connect(page.webSocketDebuggerUrl);
  const errors = [];
  cdp.on(msg => {
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map(a => a.value ?? a.description).join(' '));
  });
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  mkdirSync(outDir, { recursive: true });
  try {
    for (const shot of shots) {
      const { width, height } = shot.viewport;
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
      await cdp.send('Page.navigate', { url: base + 'index.html' + shot.path });
      await waitFor(cdp, 'document.documentElement.dataset.ready === "true"');
      if (shot.search) await cdp.send('Runtime.evaluate', { expression: `document.getElementById('q').value = ${JSON.stringify(shot.search)}` });
      if (shot.scroll) await cdp.send('Runtime.evaluate', { expression: `window.scrollTo(0, ${shot.scroll})` });
      await new Promise(r => setTimeout(r, 400));
      let quality = 90, buf;
      do {
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: shot.scroll || 0, width, height, scale: 1 } });
        buf = Buffer.from(data, 'base64');
        quality -= 5;
      } while (buf.length > MAX_BYTES && quality > 30);
      writeFileSync(join(outDir, shot.file), buf);
      const size = jpegSize(buf);
      console.log(`${shot.file}: ${size?.width}x${size?.height}, ${(buf.length / 1024).toFixed(0)} KiB, quality ${quality + 5}`);
    }
  } finally {
    cdp.close();
    proc.kill();
    server.close();
  }
  if (errors.length) { console.log('console errors:\n' + errors.join('\n')); process.exitCode = 1; }
}

if (import.meta.url === `file:///${resolve(process.argv[1]).replace(/\\/g, '/')}`) main();
