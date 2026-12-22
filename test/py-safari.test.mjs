import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const izvor = readFileSync(new URL('../src/js/py-dodaci.js', import.meta.url), 'utf8');
const ucitaj = (prozor = {}) => new Function('globalThis', 'module', izvor + ';return PyDodaci;')(prozor, undefined);
const APPLE = 'Apple Computer, Inc.', GOOGLE = 'Google Inc.';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit';
const uredaji = {
  webkit: {
    'Safari on iPhone': [APPLE, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'],
    'Chrome on iPhone': [APPLE, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/141.0.7390.41 Mobile/15E148 Safari/604.1'],
    'Firefox on iPhone': [APPLE, 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/143.0 Mobile/15E148 Safari/605.1.15'],
    'Edge on iPad': [APPLE, 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 EdgiOS/141.0 Mobile/15E148 Safari/604.1'],
    'iPadOS reporting itself as a Mac': [APPLE, MAC + '/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'],
    'installed app on iPhone': [APPLE, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'],
  },
  ostali: {
    'Chrome on Mac': [GOOGLE, MAC + '/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36'],
    'Edge on Windows': [GOOGLE, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0'],
    'Chrome on Android': [GOOGLE, 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36'],
    'Firefox on Mac': ['', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:144.0) Gecko/20100101 Firefox/144.0'],
    'Firefox on Linux': ['', 'Mozilla/5.0 (X11; Linux x86_64; rv:144.0) Gecko/20100101 Firefox/144.0'],
  },
};

test('Python is offered everywhere except in WebKit, by real user agent strings', () => {
  const D = ucitaj();
  for (const [vrsta, popis] of Object.entries(uredaji)) {
    for (const [naziv, [vendor, userAgent]] of Object.entries(popis)) assert.equal(D.pythonOvdje({ vendor, userAgent }), vrsta === 'ostali', naziv);
  }
});

test('the switch for WebKit can be lifted by a test, and only by exactly true', () => {
  const [vendor, userAgent] = uredaji.webkit['Safari on iPhone'];
  assert.equal(ucitaj({ ducturaPythonUWebKitu: true }).pythonOvdje({ vendor, userAgent }), true);
  assert.equal(ucitaj({ ducturaPythonUWebKitu: 'ne' }).pythonOvdje({ vendor, userAgent }), false);
});
