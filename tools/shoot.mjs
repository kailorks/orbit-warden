// Takes Orbit Warden's screenshots: serves game/, opens each scene listed in shots.json in headless
// Chrome at 1280x720 over the DevTools protocol, waits for the scene to say it is ready, and saves
// the frame as a JPEG in screenshots/, lowering the quality until it fits the gate's 256 KiB cap.
//   node tools/shoot.mjs ["path to chrome"]
// SHOTS_FILE and SHOTS_OUT override shots.json and screenshots/ (for trying out candidate scenes).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const game = join(root, 'game');
const outDir = process.env.SHOTS_OUT ?? join(root, 'screenshots');
const scenes = JSON.parse(readFileSync(process.env.SHOTS_FILE ?? join(root, 'shots.json'), 'utf8'));
const chrome = process.argv[2] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const CAP = 256 * 1024;
const DEBUG_PORT = 9341;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  const file = resolve(join(game, path === '/' ? 'index.html' : path));
  if (!file.startsWith(game + sep) || !existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}).listen(0);
const port = server.address().port;

const profile = join(root, '.shoot-profile');
const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, '--window-size=1280,720', '--hide-scrollbars', '--force-device-scale-factor=1', '--mute-audio', 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function pageSocket() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json();
      const page = targets.find((target) => target.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(200);
  }
  throw new Error('Chrome did not start');
}

const socket = new WebSocket(await pageSocket());
await new Promise((done) => socket.addEventListener('open', done));
let nextId = 1;
const waiting = new Map();
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) {
    waiting.get(message.id)(message);
    waiting.delete(message.id);
  }
});
const send = (method, params = {}) => new Promise((done) => {
  const id = nextId++;
  waiting.set(id, done);
  socket.send(JSON.stringify({ id, method, params }));
});

try {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  mkdirSync(outDir, { recursive: true });
  for (const scene of scenes) {
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/${scene.query}` });
    let ready = false;
    for (let attempt = 0; attempt < 300 && !ready; attempt += 1) {
      const answer = await send('Runtime.evaluate', { expression: `location.search === ${JSON.stringify(scene.query)} && document.body?.dataset.ready === '1'`, returnByValue: true });
      ready = answer.result?.result?.value === true;
      if (!ready) await sleep(100);
    }
    if (!ready) throw new Error(`${scene.name}: the scene never became ready`);
    // Let the compositor paint the finished frame before it is captured.
    await send('Runtime.evaluate', { expression: 'new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))', awaitPromise: true });
    await sleep(400);
    let quality = 92;
    let bytes = null;
    while (quality >= 40) {
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 } });
      bytes = Buffer.from(shot.result.data, 'base64');
      if (bytes.length <= CAP) break;
      quality -= 6;
    }
    writeFileSync(join(outDir, scene.name), bytes);
    console.log(`${scene.name}: ${bytes.length} bytes at quality ${quality}`);
  }
} finally {
  socket.close();
  browser.kill();
  server.close();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
