import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';
import { preview } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = new URL('../artifacts/film/', import.meta.url);
await mkdir(output, { recursive: true });
const server = await preview({ root, base: '/christmas/', preview: { host: '127.0.0.1', port: 0 } });
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const url = `${origin}/christmas/`;
const native = process.env.VERIFY_NATIVE_GPU === '1';
const errors = [];
let browser;
let safariEngine;

function observe(page, expectAudioFailure = false) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    if (expectAudioFailure && message.text().includes('net::ERR_FAILED')) return;
    errors.push(message.text());
  });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  return page;
}

const mode = (page, value) => page.locator(`#installation[data-mode="${value}"]`);
const soundState = (page, value) => page.locator(`#installation[data-sound="${value}"]`);
const graphics = (page, value) => page.locator(`#stage[data-state="${value}"]`);
const capture = (page, name) => page.screenshot({
  path: name ? fileURLToPath(new URL(`${name}.png`, output)) : undefined,
  scale: 'css',
});

async function ready(page, preset, renderer = 'live') {
  await page.goto(`${url}?quality=${preset}&debug=1`);
  await graphics(page, renderer).waitFor({ timeout: 15000 });
  await page.locator('#begin:enabled').waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  assert.equal(await page.locator('.film-inspector').count(), 0, 'Production should hide the inspector');
  if (renderer === 'live') assert.equal(await graphics(page, renderer).getAttribute('data-quality'), preset);
  await verifyBounds(page);
  return Number(await page.locator('#stage').getAttribute('data-particles'));
}

async function verifyBounds(page) {
  const layout = await page.evaluate(() => {
    const footer = document.querySelector('#viewer-tools');
    const signature = document.querySelector('#signature');
    const name = document.querySelector('#recipient-name');
    const viewing = document.querySelector('#installation').dataset.mode === 'viewing';
    return {
      width: innerWidth, height: innerHeight, contentWidth: document.documentElement.scrollWidth,
      contentHeight: document.documentElement.scrollHeight,
      recipientWidth: viewing ? name.clientWidth : 0, recipientScroll: viewing ? name.scrollWidth : 0,
      signatureBottom: viewing ? signature.getBoundingClientRect().bottom : 0,
      toolsTop: viewing ? footer.getBoundingClientRect().top : innerHeight,
    };
  });
  assert.equal(layout.contentWidth, layout.width);
  assert.equal(layout.contentHeight, layout.height);
  assert.ok(layout.recipientScroll <= layout.recipientWidth + 1, 'The recipient name must wrap within its panel');
  assert.ok(layout.signatureBottom <= layout.toolsTop + 1,
    `The signature must clear the viewer controls in ${layout.width}×${layout.height}: ${layout.signatureBottom} / ${layout.toolsTop}`);
}

async function enter(page, name) {
  await page.locator('#your-name').fill(name);
  await page.locator('#begin').click();
}

async function verifyGreeting(page, name) {
  await mode(page, 'viewing').waitFor({ timeout: 48500 });
  assert.equal(await page.locator('#recipient-name').textContent(), name);
  assert.equal(await page.locator('#signature').textContent(), 'from Wen Zitong');
  assert.equal(await page.locator('#wish').textContent(), 'Merry Christmas');
  await verifyBounds(page);
}

async function inspect(page, first, second) {
  return page.evaluate(async ([before, after]) => {
    async function pixels(data) {
      const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const surface = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = surface.getContext('2d');
      context.drawImage(bitmap, 0, 0);
      return context.getImageData(0, 0, surface.width, surface.height).data;
    }
    const reference = await pixels(before);
    const changed = after ? await pixels(after) : reference;
    let dark = 0;
    let teal = 0;
    let different = 0;
    for (let at = 0; at < reference.length; at += 4) {
      const red = reference[at];
      const green = reference[at + 1];
      const blue = reference[at + 2];
      if (Math.max(red, green, blue) < 12) dark++;
      if (green > red + 16 && blue > red + 13) teal++;
      if (Math.abs(green - changed[at + 1]) > 21) different++;
    }
    const area = reference.length / 4;
    return { dark: dark / area, teal: teal / area, difference: different / area };
  }, [first.toString('base64'), second?.toString('base64')]);
}

async function checkChange(page, before, label) {
  const after = await capture(page);
  assert.ok((await inspect(page, before, after)).difference > 0.0025, `${label} should change the rendered tree`);
  return after;
}

async function loseContext(page) {
  const enabled = await page.evaluate(() => {
    const canvas = document.querySelector('#scene');
    const extension = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    if (!extension) return false;
    canvas.addEventListener('webglcontextlost', () => setTimeout(() => extension.restoreContext(), 950), { once: true });
    extension.loseContext();
    return true;
  });
  assert.ok(enabled, 'Context loss simulation should be supported');
  await graphics(page, 'restoring').waitFor({ timeout: 5500 });
  assert.ok(await page.locator('#still').isHidden(), 'The full tree should stay hidden during an early shot');
  await graphics(page, 'live').waitFor({ timeout: 10000 });
}

try {
  browser = await chromium.launch({
    channel: process.env.VERIFY_CHROME_CHANNEL || 'chrome',
    args: native ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const desktop = observe(await browser.newPage({ viewport: { width: 1440, height: 900 } }));
  const requests = [];
  desktop.on('request', request => requests.push([request.url(), request.postData()]));
  await desktop.addInitScript(() => {
    window.__scoreStarts = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.__scoreStarts.push({ offset: args[1] ?? 0, length: this.buffer?.duration });
      return start.apply(this, args);
    };
  });
  const high = await ready(desktop, 'high');
  const rendererInfo = await desktop.evaluate(() => {
    const gl = document.querySelector('#scene').getContext('webgl2');
    const adapter = gl.getExtension('WEBGL_debug_renderer_info');
    return adapter ? gl.getParameter(adapter.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  await desktop.waitForTimeout(1380);
  await capture(desktop, 'opening');
  assert.ok(await desktop.locator('#greeting').isHidden());
  await desktop.locator('#your-name').fill('   ');
  await desktop.locator('#begin').click();
  assert.equal(await desktop.locator('#your-name').getAttribute('aria-invalid'), 'true');
  await desktop.evaluate(() => {
    const node = document.querySelector('#installation');
    window.__seen = [];
    new MutationObserver(() => {
      if (node.dataset.mode === 'film' && !window.__begin) window.__begin = performance.now();
      const shot = Number(node.dataset.shot);
      if (shot && window.__seen.at(-1) !== shot) window.__seen.push(shot);
    }).observe(node, { attributes: true, attributeFilter: ['data-mode', 'data-shot'] });
  });
  const automatic = performance.now();
  await enter(desktop, 'Eleanor');
  await soundState(desktop, 'playing').waitFor({ timeout: 12000 });
  await desktop.locator('#sound').click();
  await soundState(desktop, 'muted').waitFor();
  await desktop.locator('#sound').click();
  await soundState(desktop, 'playing').waitFor();
  for (const [moment, name] of [
    [3.08, '01-awakening'], [7.2, '02-journey'], [12.8, '03-convergence'], [19.75, '04-creation'],
    [25.48, '05-the-star'], [32.1, '06-revelation'], [38.9, '07-for-you'],
  ]) {
    await desktop.waitForFunction(at => performance.now() - window.__begin >= at * 1000, moment, { timeout: 13500 });
    await capture(desktop, name);
  }
  await verifyGreeting(desktop, 'Eleanor');
  const seconds = (performance.now() - automatic) / 1000;
  assert.ok(seconds >= 39.5 && seconds < 47, `The film should run for 40 seconds, got ${seconds.toFixed(2)}s`);
  assert.deepEqual(await desktop.evaluate(() => window.__seen), [1, 2, 3, 4, 5, 6, 7]);
  assert.ok((await desktop.evaluate(() => window.__scoreStarts)).some(track => track.offset < 2 && track.length >= 56));
  assert.ok(requests.every(([address, data]) => address.startsWith(origin) && !/Eleanor/.test(address + data)));
  assert.ok(await desktop.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0));
  const viewingFps = await desktop.evaluate(() => new Promise(resolve => {
    const start = performance.now();
    let frames = 0;
    function sample(now) {
      frames++;
      if (now - start >= 1800) resolve(Math.round(frames / (now - start) * 1000));
      else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }));
  await desktop.emulateMedia({ reducedMotion: 'reduce' });
  const front = await capture(desktop, 'desktop');
  const contrast = await inspect(desktop, front);
  assert.ok(contrast.dark > 0.70 && contrast.teal > 0.025, 'Teal stardust should be visible in black space');
  await desktop.mouse.move(954, 431);
  await desktop.mouse.down();
  await desktop.mouse.move(1239, 463, { steps: 10 });
  await desktop.mouse.up();
  await desktop.waitForTimeout(750);
  const orbit = await capture(desktop, 'orbit');
  assert.ok((await inspect(desktop, front, orbit)).difference > 0.012, 'Mouse drag should reveal the other side');
  await desktop.mouse.wheel(0, -450);
  await desktop.waitForTimeout(440);
  await checkChange(desktop, orbit, 'Mouse wheel');
  await desktop.locator('#reset-view').click();
  const home = await capture(desktop);
  await desktop.locator('#stage').focus();
  await desktop.keyboard.press('ArrowRight');
  await checkChange(desktop, home, 'Keyboard orbit');

  await desktop.locator('#replay').click();
  await desktop.locator('#installation[data-mode="film"][data-shot="1"]').waitFor();
  assert.ok(await desktop.locator('#greeting').isHidden());
  await desktop.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await soundState(desktop, 'paused').waitFor();
  await desktop.waitForTimeout(4200);
  assert.equal(await mode(desktop, 'film').getAttribute('data-shot'), '1');
  await desktop.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await soundState(desktop, 'playing').waitFor();
  await loseContext(desktop);
  assert.ok(await mode(desktop, 'film').count());
  await desktop.locator('#skip').click();
  await verifyGreeting(desktop, 'Eleanor');
  await desktop.waitForFunction(() => window.__scoreStarts.some(track => track.offset >= 42));
  await desktop.close();

  const phone = observe(await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  }));
  const medium = await ready(phone, 'medium');
  await capture(phone, 'portrait-opening');
  await enter(phone, '林星遥');
  await phone.locator('#skip').click();
  await verifyGreeting(phone, '林星遥');
  const portrait = await capture(phone, 'portrait');
  const touch = await phone.context().newCDPSession(phone);
  const contact = (type, touches) => touch.send('Input.dispatchTouchEvent', {
    type, touchPoints: touches.map(([x, y], id) => ({ x, y, id })),
  });
  await contact('touchStart', [[174, 350]]);
  await contact('touchMove', [[224, 353]]);
  await contact('touchMove', [[261, 364]]);
  await contact('touchEnd', []);
  await phone.waitForTimeout(650);
  const dragged = await checkChange(phone, portrait, 'One-finger drag');
  await contact('touchStart', [[135, 364], [251, 364]]);
  await contact('touchMove', [[112, 364], [274, 364]]);
  await contact('touchMove', [[87, 364], [297, 364]]);
  await contact('touchEnd', []);
  await phone.waitForTimeout(550);
  await checkChange(phone, dragged, 'Pinch');
  await phone.close();

  const compact = observe(await browser.newPage({
    viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
  }), true);
  await compact.route('**/audio/aquamarine-starlight.*', route => route.abort('failed'));
  const low = await ready(compact, 'low');
  assert.ok(high > medium && medium > low, 'The quality tiers should lower the particle budget');
  const longName = '欧阳明月照海上风过山间点亮长夜中的每一个温柔梦境';
  await enter(compact, longName);
  await soundState(compact, 'unavailable').waitFor();
  await compact.locator('#skip').click();
  await verifyGreeting(compact, longName);
  await capture(compact, 'compact-name');
  await compact.setViewportSize({ width: 667, height: 375 });
  await compact.waitForTimeout(260);
  await verifyBounds(compact);
  await compact.close();

  const fallback = observe(await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true }));
  await fallback.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args);
    };
  });
  await ready(fallback, 'low', 'still');
  await enter(fallback, '星 🌙 <b>Light</b>');
  await verifyGreeting(fallback, '星 🌙 <b>Light</b>');
  await fallback.waitForFunction(() => document.querySelector('#still').naturalWidth > 0);
  assert.equal(await fallback.locator('#recipient-name b').count(), 0);
  assert.ok(await fallback.locator('#reset-view').isHidden());
  await fallback.close();

  if (process.env.VERIFY_WEBKIT === '1') {
    safariEngine = await webkit.launch();
    const page = observe(await safariEngine.newPage({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    }));
    await ready(page, 'medium');
    await enter(page, '星光');
    await mode(page, 'film').waitFor();
    await soundState(page, 'playing').waitFor({ timeout: 12000 });
    await page.locator('#skip').click();
    await verifyGreeting(page, '星光');
    console.log('Playwright WebKit: WebGL 2, mobile layout, begin and personalized skip passed.');
    await page.close();
  }

  assert.deepEqual(errors, [], 'Browser errors');
  console.log(`Chromium (${native ? 'native renderer' : 'SwiftShader'}): seven-shot film played in ${seconds.toFixed(2)} s.`);
  console.log(`WebGL adapter: ${rendererInfo}`);
  console.log(`Desktop finale sampling: ${viewingFps} animation frames/s at 1440×900.`);
  console.log(`Particle budgets: high ${high}, medium ${medium}, low ${low}.`);
  console.log('Passed: original audio, mute, Unicode/long names, privacy, skip, replay, orbit/zoom, context recovery, audio failure and still fallback.');
  console.log(`Screenshots: ${fileURLToPath(output)}`);
} finally {
  await safariEngine?.close();
  await browser?.close();
  await server.close();
}
