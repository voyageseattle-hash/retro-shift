// Renders a scripted 30 s race scene through the whole game mix (music, engines, effects, announcer) at the game's
// default volumes, plus each part on its own, so the master bus can be checked by ear and metered.
//   node tools/render-mix.mjs [outDir] [--course core] [--seconds 30]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const course = flag('--course') || 'core';
const secs = Number(flag('--seconds') || 30);
const outDir = args[0] || join(root, 'audio-previews');
mkdirSync(outDir, { recursive: true });
const port = 8000 + Math.floor(Math.random() * 1000);
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto(`http://127.0.0.1:${port}/tools/mix-render.html`);
await page.waitForFunction(() => window.ready === true);
const sets = { full: ['music', 'engine', 'sfx', 'voice'], music: ['music'], engine: ['engine'], sfx: ['sfx'], voice: ['voice'] };
for (const [name, parts] of Object.entries(sets)) {
  const res = await page.evaluate(([c, s, p]) => window.renderScene(c, s, p), [course, secs, parts]);
  writeFileSync(join(outDir, `mix-${course}-${name}.wav`), Buffer.from(res.wav, 'base64'));
  console.log(`mix-${course}-${name}.wav  samples over full scale: ${res.over}`);
}
await browser.close();
server.kill();
