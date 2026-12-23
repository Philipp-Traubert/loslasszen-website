const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const source = readFileSync('public/consent.js', 'utf8');

function browser({ saved, path = '/', host = 'www.loslasszen.de', dnt = '0', search = '', failStorage = false, checkout, response } = {}) {
  const scripts = [];
  const savedValues = new Map(saved ? [['loslasszen.google-consent.v3', JSON.stringify(saved)]] : []);
  let reloaded = false;
  const doc = { cookie: '', referrer: '', head: { appendChild: node => scripts.push(node) }, body: { appendChild: node => { doc.root = node; } } };
  doc.createElement = tag => {
    const node = { tag, children: [], events: {}, dataset: {}, attributes: {},
      appendChild(child) { this.children.push(child); }, replaceChildren() { this.children = []; },
      addEventListener(type, cb) { this.events[type] = cb; }, setAttribute(k,v) { this.attributes[k] = v; },
      querySelector(selector) { return this.inputs[selector]; },
      inputs: { '[name="analytics"]': { checked: false }, '[name="ads"]': { checked: false }, '.consent-error': { hidden: true } },
    };
    return node;
  };
  const localStorage = { getItem: key => savedValues.get(key) || null,
    setItem(key, value) { if (failStorage) throw Error('unavailable'); savedValues.set(key, value); },
    removeItem: key => savedValues.delete(key) };
  const context = { document: doc, localStorage, navigator: { doNotTrack: dnt },
    location: { hostname: host, pathname: path, origin: 'https://' + host, search, reload() { reloaded = true; } },
    __voucherCheckout: checkout, fetch: async () => typeof response === 'function' ? response() : response, setTimeout() {},
    URL, URLSearchParams, Date, addEventListener() {} };
  context.window = context;
  vm.runInNewContext(source, context);
  return { context, scripts, doc, savedValues, get reloaded() { return reloaded; },
    click(action) { doc.root.children[0].events.click({ target: { closest() { return { dataset: { action } }; } } }); } };
}
const consent = (analytics, ads) => ({ analytics, ads, timestamp: Date.now() });
test('makes no Google request without consent, after denial or on protected pages', () => {
  for (const options of [{}, { saved: consent(false, false) }, { saved: consent(true, true), path: '/gutschein/secret' },
    { saved: consent(true, true), path: '/nachspueren' }, { saved: consent(true, true), dnt: '1' },
    { saved: { ...consent(true, true), timestamp: Date.now() - 181 * 86400000 } }]) {
    assert.equal(browser(options).scripts.length, 0);
  }
});
test('reports only a verified purchase when advertising consent exists', async () => {
  const b = browser({ saved: consent(false, true), path: '/kaufbestaetigung', checkout: 'cs_test_abcdefghijklmnop',
    response: { status: 200, ok: true, json: async () => ({ value: 60, currency: 'EUR', transactionId: 'a'.repeat(64) }) } });
  await new Promise(resolve => setImmediate(resolve));
  const commands = Array.from(b.context.dataLayer, item => Array.from(item));
  const event = commands.find(item => item[0] === 'event');
  assert.equal(event[1], 'conversion');
  assert.equal(event[2].value, 60);
  assert.equal(event[2].transaction_id, 'a'.repeat(64));
  assert.equal(commands.some(item => item[0] === 'config' && item[1] === 'G-TR5XTJZSQ5'), false);
});
test('does not send purchases without consent or when Stripe verification fails', async () => {
  for (const options of [{ saved: consent(true, false), status: 200 }, { saved: consent(true, true), status: 404 }]) {
    const b = browser({ saved: options.saved, path: '/kaufbestaetigung', checkout: 'cs_test_abcdefghijklmnop',
      response: { status: options.status, ok: options.status === 200, json: async () => ({ value: 60, currency: 'EUR', transactionId: 'a'.repeat(64) }) } });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(Array.from(b.context.dataLayer || [], item => Array.from(item)).some(item => item[0] === 'event'), false);
  }
});
test('does not report a purchase if consent is withdrawn during verification', async () => {
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const b = browser({ saved: consent(false, true), path: '/kaufbestaetigung', checkout: 'cs_test_abcdefghijklmnop',
    response: () => pending });
  b.savedValues.set('loslasszen.google-consent.v3', JSON.stringify(consent(false, false)));
  finish({ status: 200, ok: true, json: async () => ({ value: 60, currency: 'EUR', transactionId: 'a'.repeat(64) }) });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(Array.from(b.context.dataLayer, item => Array.from(item)).some(item => item[0] === 'event'), false);
});
test('allows analytics without advertising and strips private query parameters', () => {
  const b = browser({ saved: consent(true, false), search: '?email=private%40example.org&gclid=abc' });
  assert.equal(b.scripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-TR5XTJZSQ5');
  const commands = Array.from(b.context.dataLayer, item => Array.from(item));
  assert.equal(commands.find(item => item[0] === 'consent')[2].ad_storage, 'denied');
  assert.equal(commands.find(item => item[0] === 'event')[2].page_location, 'https://www.loslasszen.de/');
  assert.equal(commands.some(item => item[0] === 'config' && item[1].startsWith('AW-')), false);
});
test('allows advertising without analytics and retains only a valid ad click ID', () => {
  const b = browser({ saved: consent(false, true), search: '?gclid=abc123&email=private' });
  assert.equal(b.scripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=AW-18565652966');
  const commands = Array.from(b.context.dataLayer, item => Array.from(item));
  const signal = commands.find(item => item[0] === 'consent')[2];
  assert.equal(signal.analytics_storage, 'denied');
  assert.equal(signal.ad_user_data, 'granted');
  assert.equal(signal.ad_personalization, 'denied');
  assert.equal(commands.find(item => item[0] === 'config')[2].page_location, 'https://www.loslasszen.de/?gclid=abc123');
  assert.equal(commands.some(item => item[0] === 'event'), false);
});
test('saves explicit decisions and requires reload before tracking', () => {
  const b = browser();
  b.click('accept');
  assert.equal(b.reloaded, true);
  assert.equal(b.scripts.length, 0);
  assert.equal(JSON.parse(b.savedValues.get('loslasszen.google-consent.v3')).ads, true);
});
test('does not track when consent cannot be stored', () => {
  const b = browser({ failStorage: true });
  b.click('accept');
  assert.equal(b.reloaded, false);
  assert.equal(b.scripts.length, 0);
  assert.equal(b.doc.root.children[0].inputs['.consent-error'].hidden, false);
});
test('provides an accessible arrow tab to reopen the settings', () => {
  const b = browser({ saved: consent(false, false) });
  const tab = b.doc.root.children[0];
  assert.equal(tab.attributes['aria-label'], 'Cookie-Einstellungen öffnen');
  tab.events.click();
  assert.equal(b.doc.root.children[0].attributes['aria-labelledby'], 'consent-title');
});
test('removes the Stripe session from the address before loading other scripts', () => {
  const html = readFileSync('index.html', 'utf8');
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  const store = new Map();
  const context = { location: { pathname: '/kaufbestaetigung', search: '?session_id=cs_test_abcdefghijklmnop' },
    history: { replaceState(_a, _b, path) { context.location.search = ''; context.location.pathname = path; } },
    sessionStorage: { setItem(k, v) { store.set(k, v); }, getItem(k) { return store.get(k) || null; }, removeItem(k) { store.delete(k); } },
    URLSearchParams, Date };
  context.window = context;
  vm.runInNewContext(script, context);
  assert.equal(context.location.search, '');
  assert.equal(context.__voucherCheckout, 'cs_test_abcdefghijklmnop');
  delete context.__voucherCheckout;
  vm.runInNewContext(script, context);
  assert.equal(context.__voucherCheckout, 'cs_test_abcdefghijklmnop');
});
