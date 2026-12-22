// Minimal Chrome DevTools Protocol client using only Node.js built-ins.
// Used by the acceptance runner to drive real Edge / Chrome offline on file:// pages.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

class CdpConnection {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.handlers = new Map();
  }
  async open() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CDP WebSocket open timeout')), 15000);
      this.ws.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
      this.ws.addEventListener('error', (event) => { clearTimeout(timer); reject(new Error('CDP WebSocket error: ' + (event.message || 'unknown'))); }, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      let message;
      try { message = JSON.parse(String(event.data)); } catch { return; }
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message + ' ' + (message.error.data || '')));
        else pending.resolve(message.result);
        return;
      }
      if (message.method) {
        const list = this.handlers.get(message.method);
        if (list) for (const item of list.slice()) item.callback(message.params || {});
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('CDP command timeout: ' + method));
      }, 30000);
      this.pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, callback) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    const holder = { callback };
    this.handlers.get(method).push(holder);
    return () => {
      const list = this.handlers.get(method);
      if (!list) return;
      const index = list.indexOf(holder);
      if (index >= 0) list.splice(index, 1);
    };
  }
  once(method, predicate = () => true, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      let off;
      const timer = setTimeout(() => { if (off) off(); reject(new Error('Timed out waiting for ' + method)); }, timeoutMs);
      off = this.on(method, (params) => {
        if (!predicate(params)) return;
        clearTimeout(timer);
        off();
        resolve(params);
      });
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

export class BrowserSession {
  constructor({ name, executable, width = 1440, height = 960, extraArgs = [], headless = true }) {
    this.name = name;
    this.executable = executable;
    this.width = width;
    this.height = height;
    this.extraArgs = extraArgs;
    this.headless = headless;
    this.requests = [];
    this.failures = [];
    this.exceptions = [];
    this.consoleErrors = [];
    this.initScripts = [];
  }

  async launch() {
    this.port = await getFreePort();
    this.userDataDir = mkdtempSync(join(tmpdir(), 'triview-browser-'));
    const args = [
      ...(this.headless ? ['--headless=new'] : ['--window-position=24,24']),
      `--remote-debugging-port=${this.port}`,
      `--user-data-dir=${this.userDataDir}`,
      `--window-size=${this.width},${this.height}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--disable-extensions',
      '--disable-component-update',
      '--disable-sync',
      '--disable-background-networking',
      '--metrics-recording-only',
      '--no-pings',
      '--disable-features=Translate,OptimizationHints,MediaRouter',
      ...this.extraArgs,
      'about:blank'
    ];
    this.child = spawn(this.executable, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    this.stderr = '';
    this.child.stderr.on('data', (chunk) => { this.stderr += String(chunk); });
    let version = null;
    for (let i = 0; i < 80; i++) {
      try {
        const response = await fetch(`http://127.0.0.1:${this.port}/json/version`);
        if (response.ok) { version = await response.json(); break; }
      } catch {}
      await sleep(150);
    }
    if (!version) throw new Error(`${this.name} did not expose CDP: ${this.stderr.slice(-800)}`);
    this.version = version.Browser;
    const created = await fetch(`http://127.0.0.1:${this.port}/json/new?${encodeURIComponent('about:blank')}`, { method: 'PUT' });
    const target = await created.json();
    this.conn = new CdpConnection(target.webSocketDebuggerUrl);
    await this.conn.open();
    this.conn.on('Network.requestWillBeSent', (p) => { this.requests.push({ url: p.request.url, type: p.type, method: p.request.method, documentURL: p.documentURL }); });
    this.conn.on('Network.loadingFailed', (p) => { this.failures.push({ errorText: p.errorText, canceled: p.canceled, type: p.type }); });
    this.conn.on('Runtime.exceptionThrown', (p) => { this.exceptions.push(p.exceptionDetails); });
    this.conn.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') this.consoleErrors.push(p.args.map((a) => a.value || a.description || '').join(' ')); });
    this.conn.on('Log.entryAdded', (p) => { if (p.entry && p.entry.level === 'error') this.consoleErrors.push(p.entry.text); });
    await this.conn.send('Page.enable');
    await this.conn.send('Runtime.enable');
    await this.conn.send('Network.enable');
    await this.conn.send('Log.enable');
    await this.conn.send('Emulation.setDeviceMetricsOverride', { width: this.width, height: this.height, deviceScaleFactor: 1, mobile: false });
    await this.conn.send('Page.bringToFront');
    await this.conn.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    return this;
  }

  async addInitScript(source) {
    this.initScripts.push(source);
    const result = await this.conn.send('Page.addScriptToEvaluateOnNewDocument', { source });
    return result;
  }

  async setViewport(width, height) {
    this.width = width;
    this.height = height;
    await this.conn.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(120);
  }

  async setOffline(offline) {
    await this.conn.send('Network.emulateNetworkConditions', {
      offline: Boolean(offline),
      latency: 0,
      downloadThroughput: offline ? 0 : -1,
      uploadThroughput: offline ? 0 : -1,
      connectionType: offline ? 'none' : 'wifi'
    });
  }

  async goto(url, { waitMs = 900 } = {}) {
    const loaded = this.conn.once('Page.loadEventFired', () => true, 20000).catch(() => null);
    const result = await this.conn.send('Page.navigate', { url });
    if (result.errorText) throw new Error('Navigation failed: ' + result.errorText);
    await loaded;
    await sleep(waitMs);
  }

  async reload({ waitMs = 800 } = {}) {
    const loaded = this.conn.once('Page.loadEventFired', () => true, 20000).catch(() => null);
    await this.conn.send('Page.reload', { ignoreCache: false });
    await loaded;
    await sleep(waitMs);
  }

  async evaluate(expression, { awaitPromise = true, returnByValue = true } = {}) {
    const result = await this.conn.send('Runtime.evaluate', {
      expression,
      awaitPromise,
      returnByValue,
      userGesture: true,
      includeCommandLineAPI: false
    });
    if (result.exceptionDetails) {
      const details = result.exceptionDetails;
      throw new Error('Page evaluation failed: ' + (details.exception?.description || details.text || 'unknown'));
    }
    return result.result ? result.result.value : undefined;
  }

  async evaluateFunction(fn, ...args) {
    const expression = '(' + fn.toString() + ')(' + args.map((arg) => JSON.stringify(arg)).join(',') + ')';
    return this.evaluate(expression);
  }

  async waitFor(predicate, { timeout = 8000, interval = 80, label = 'condition' } = {}) {
    const started = Date.now();
    let lastError = null;
    while (Date.now() - started < timeout) {
      try {
        if (await this.evaluate(`Boolean((${predicate.toString()})())`)) return true;
      } catch (err) { lastError = err; }
      await sleep(interval);
    }
    throw new Error(`Timed out waiting for ${label}` + (lastError ? ': ' + lastError.message : ''));
  }

  async screenshot(filePath) {
    const result = await this.conn.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(filePath, Buffer.from(result.data, 'base64'));
  }

  async click(selector) {
    const ok = await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
    if (!ok) throw new Error('Element not found for click: ' + selector);
  }

  async pressKey(key, modifiers = 0) {
    const keyInfo = keyDefinition(key);
    const params = { key: keyInfo.key, code: keyInfo.code, windowsVirtualKeyCode: keyInfo.vk, nativeVirtualKeyCode: keyInfo.vk, modifiers };
    if (key === 'Enter') {
      params.text = '\r';
      params.unmodifiedText = '\r';
    }
    await this.conn.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
    await this.conn.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
    await sleep(100);
  }

  async pressEnter() { return this.pressKey('Enter'); }
  async pressEscape() { return this.pressKey('Escape'); }
  async pressTab() { return this.pressKey('Tab'); }

  async typeText(text) {
    await this.conn.send('Input.insertText', { text });
    await sleep(120);
  }

  async setInputValue(selector, value) {
    const ok = await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.focus(); if ('value' in el) el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    if (!ok) throw new Error('Input not found: ' + selector);
    await sleep(100);
  }

  async focus(selector) {
    const ok = await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.focus(); return true; })()`);
    if (!ok) throw new Error('Element not found for focus: ' + selector);
    await sleep(80);
  }

  async setFileInput(selector, filePath) {
    const doc = await this.conn.send('DOM.getDocument', { depth: 1 });
    const node = await this.conn.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector });
    if (!node.nodeId) throw new Error('File input not found: ' + selector);
    await this.conn.send('DOM.setFileInputFiles', { nodeId: node.nodeId, files: [filePath] });
    await sleep(300);
  }

  externalRequests() {
    return this.requests.filter((r) => !/^(file:|data:|blob:|about:|chrome:|devtools:)/i.test(r.url));
  }

  resetRequests() { this.requests.length = 0; this.failures.length = 0; }

  async close() {
    try { await Promise.race([this.conn.send('Browser.close'), sleep(1500)]); } catch {}
    this.conn.close();
    try {
      if (this.child && !this.child.killed) {
        this.child.kill();
        await sleep(300);
      }
    } catch {}
    try { rmSync(this.userDataDir, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 }); } catch {}
  }
}

function keyDefinition(key) {
  const map = {
    Enter: { key: 'Enter', code: 'Enter', vk: 13 },
    Escape: { key: 'Escape', code: 'Escape', vk: 27 },
    Tab: { key: 'Tab', code: 'Tab', vk: 9 },
    ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37 },
    ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
    ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', vk: 38 },
    ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
    Backspace: { key: 'Backspace', code: 'Backspace', vk: 8 },
    Delete: { key: 'Delete', code: 'Delete', vk: 46 },
    Home: { key: 'Home', code: 'Home', vk: 36 },
    End: { key: 'End', code: 'End', vk: 35 }
  };
  return map[key] || { key, code: key, vk: 0 };
}
