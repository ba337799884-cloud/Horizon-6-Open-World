import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(new URL('..', import.meta.url).pathname);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    const file = resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    const info = await stat(file);
    const target = info.isDirectory() ? resolve(file, 'index.html') : file;
    const body = await readFile(target);
    res.writeHead(200, { 'content-type': mime[extname(target)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

await new Promise((resolveListen, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolveListen);
});

let browser;
try {
  browser = await chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--disable-dev-shm-usage'
    ]
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const pageErrors = [];
  const consoleErrors = [];
  const requestFailures = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('requestfailed', request => requestFailures.push({ url: request.url(), error: request.failure()?.errorText }));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  const address = server.address();
  await page.goto(`http://127.0.0.1:${address.port}/?test=1`, { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForFunction(() => {
      const loader = document.getElementById('loader');
      return loader?.classList.contains('done') || document.getElementById('load-error')?.classList.contains('visible');
    }, null, { timeout: 90000 });
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      readyState: document.readyState,
      loaderClass: document.getElementById('loader')?.className,
      loadText: document.getElementById('load-text')?.textContent,
      loadError: document.getElementById('load-error')?.textContent,
      testApiAvailable: !!window.__HORIZON_TEST__,
      scriptCount: document.querySelectorAll('script[type="module"]').length
    }));
    console.error('Browser boot diagnostics:', JSON.stringify({ diagnostics, pageErrors, consoleErrors, requestFailures }, null, 2));
    throw error;
  }
  const bootError = await page.locator('#load-error').textContent();
  assert.equal(await page.locator('#load-error').evaluate(el => el.classList.contains('visible')), false, `world boot failed: ${bootError}`);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'horizon-browser-smoke.png', fullPage: true });

  const boot = await page.evaluate(() => ({
    title: document.title,
    testApi: !!window.__HORIZON_TEST__,
    canvas: !!document.querySelector('#world'),
    hudVisible: !document.querySelector('#hud').hidden,
    damageHud: document.querySelector('#damage-status')?.textContent,
    state: window.__HORIZON_TEST__?.snapshot(),
    gl: (() => {
      const c = document.querySelector('#world');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      return gl ? { version: gl.getParameter(gl.VERSION), vendor: gl.getParameter(gl.VENDOR) } : null;
    })()
  }));
  assert.ok(boot.testApi, 'test diagnostics API is available');
  assert.ok(boot.canvas, '3D canvas exists');
  assert.ok(boot.gl, 'WebGL context initialized');
  assert.ok(boot.hudVisible, 'driving HUD is visible after loading');
  assert.match(boot.damageHud, /100%/, 'vehicle health HUD starts at 100%');
  assert.equal(boot.state.roadCount, 10, 'all ten island roads were generated');
  assert.equal(boot.state.surface, 'ASPHALT', 'spawn point is classified as asphalt');
  assert.ok(boot.state.trafficCount >= 30, 'traffic is populated across the road network');
  console.log('Browser boot snapshot:', JSON.stringify(boot.state));
  assert.ok(boot.state.colliderCount >= 250, 'city and landmark collision boundaries were generated');
  assert.ok(boot.state.renderCalls > 0, 'Three.js rendered the world');

  await page.locator('#world').click({ position: { x: 720, y: 450 } });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'world', 'driving canvas receives keyboard focus');
  await page.keyboard.down('w');
  await page.waitForTimeout(1800);
  await page.keyboard.up('w');
  const driving = await page.evaluate(() => window.__HORIZON_TEST__.snapshot());
  console.log('Driving input snapshot:', JSON.stringify(driving));
  assert.equal(driving.controls.gas, false, 'W keyup releases the accelerator');
  assert.ok(driving.speed > 0 || driving.x !== boot.state.x || driving.z !== boot.state.z, 'accelerator input moves the car');
  const yawBeforeSteer = driving.yaw;
  await page.locator('#world').click({ position: { x: 720, y: 450 } });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'world', 'canvas remains focused before steering');
  await page.keyboard.down('d');
  await page.waitForTimeout(150);
  const steeringInput = await page.evaluate(() => window.__HORIZON_TEST__.snapshot());
  await page.keyboard.up('d');
  assert.equal(steeringInput.controls.right, true, 'D keydown reaches the steering controls');
  await page.evaluate(() => {
    const test = window.__HORIZON_TEST__;
    test.setControl('gas', true);
    test.setControl('right', true);
    for (let i = 0; i < 12; i++) test.step(0.05);
    test.setControl('gas', false);
    test.setControl('right', false);
  });
  const steering = await page.evaluate(() => window.__HORIZON_TEST__.snapshot());
  console.log('Steering input snapshot:', JSON.stringify({ steeringInput, steering }));
  assert.ok(Math.abs(steering.yaw - yawBeforeSteer) > 0.01, 'steering input changes vehicle heading');

  await page.keyboard.press('c');
  assert.match(await page.locator('#btn-cam').textContent(), /Far Chase/, 'camera hotkey changes the view');
  await page.keyboard.press('r');
  const reset = await page.evaluate(() => window.__HORIZON_TEST__.snapshot());
  assert.equal(reset.speed, 0, 'reset stops the car');

  await page.keyboard.press('m');
  await page.waitForFunction(() => !document.querySelector('#map-overlay').hidden);
  assert.equal(await page.locator('#hud').evaluate(el => el.hidden), true, 'HUD hides while map is open');
  assert.ok(await page.locator('#ft-list .ft-item').count() >= 5, 'fast-travel destinations are populated');
  await page.keyboard.press('m');
  await page.waitForFunction(() => document.querySelector('#map-overlay').hidden);
  assert.equal(await page.locator('#hud').evaluate(el => el.hidden), false, 'HUD returns after closing map');

  await page.locator('#btn-garage').click();
  assert.equal(await page.locator('#garage-modal').evaluate(el => el.hidden), false, 'garage opens');
  await page.locator('#btn-garage-close').click();
  assert.equal(await page.locator('#garage-modal').evaluate(el => el.hidden), true, 'garage closes');
  await page.locator('#btn-weather').click();
  assert.match(await page.locator('#btn-weather').textContent(), /Rain/, 'weather toggle enables rain');
  await page.locator('#btn-graphics').click();
  assert.equal(await page.locator('#graphics-panel').evaluate(el => el.hidden), false, 'graphics panel opens');
  await page.locator('[data-quality="performance"]').click();
  const performanceGraphics = await page.evaluate(() => window.__HORIZON_TEST__.snapshot());
  assert.equal(performanceGraphics.graphicsQuality, 'performance', 'performance graphics profile applies');
  assert.ok(performanceGraphics.pixelRatio <= 1.0, 'performance profile lowers output resolution scale');
  assert.equal(performanceGraphics.shadowMapSize, 1024, 'performance profile lowers shadow map resolution');
  await page.locator('[data-quality="ultra"]').click();
  const ultraGraphics = await page.evaluate(() => window.__HORIZON_TEST__.snapshot());
  assert.equal(ultraGraphics.graphicsQuality, 'ultra', 'ultra graphics profile restores high detail');
  assert.equal(ultraGraphics.shadowMapSize, 2048, 'ultra profile restores high-resolution shadows');
  await page.locator('#btn-graphics-close').click();
  assert.equal(await page.locator('#graphics-panel').evaluate(el => el.hidden), true, 'graphics panel closes');
  await page.locator('#btn-tod').click();
  assert.match(await page.locator('#btn-tod').textContent(), /Sunset/, 'time-of-day control changes environment');
  await page.keyboard.press('t');
  assert.equal(await page.locator('#telemetry').evaluate(el => el.hidden), false, 'telemetry hotkey works');

  await page.evaluate(() => window.__HORIZON_TEST__.triggerBuildingCrash());
  const damaged = await page.evaluate(() => window.__HORIZON_TEST__.snapshot());
  assert.ok(damaged.damage > 0, 'building impact applies vehicle damage');
  assert.equal(damaged.carVisible, false, 'high-speed building impact triggers wreck recovery');
  await page.evaluate(() => window.__HORIZON_TEST__.step(2.5));
  const recovered = await page.evaluate(() => window.__HORIZON_TEST__.snapshot());
  assert.equal(recovered.carVisible, true, 'automatic recovery restores the car');
  assert.equal(recovered.damage, 0, 'automatic recovery repairs the car');

  assert.deepEqual(pageErrors, [], 'browser has no uncaught JavaScript errors');
  assert.deepEqual(consoleErrors, [], 'browser has no console errors');
  console.log('Browser smoke test passed: WebGL boot, 10 roads, 30+ traffic cars, city colliders, driving input, map, garage, weather, time of day, telemetry, vehicle damage and recovery.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
