// Zajedničko pokretanje preglednika za e2e testove. PREGLEDNIK=chromium (zadano) | webkit | firefox.
// Chromium zadržava dosadašnje ponašanje varijable CHROME (put do ugrađenog Chromea); WebKit i Firefox
// uvijek koriste inačicu koju je instalirao Playwright (npx playwright install --with-deps webkit).
export const PREGLEDNIK = process.env.PREGLEDNIK || 'chromium';

// Uz `profil` (mapa) vraća kontekst s trajnim profilom, kao običan prozor; inače je kontekst privremen, kao privatni prozor.
export async function launch(profil, options = {}) {
  const playwright = await import('playwright');
  if (!['chromium', 'webkit', 'firefox'].includes(PREGLEDNIK)) throw new Error(`Nepoznat PREGLEDNIK: ${PREGLEDNIK} (chromium, webkit ili firefox)`);
  const chrome = PREGLEDNIK === 'chromium' && process.env.CHROME;
  const base = chrome ? { executablePath: chrome, args: ['--no-sandbox'] } : {};
  return profil ? playwright[PREGLEDNIK].launchPersistentContext(profil, { ...base, ...options }) : playwright[PREGLEDNIK].launch({ ...base, ...options });
}

// Obavijesti motora koje nisu pogreška aplikacije. WebKit kao pogrešku konzole javlja da ne poznaje interactive-widget
// (ključ za Chrome na Androidu, P-032) i zanemaruje ga; sve ostalo i dalje ruši test.
export const obavijestMotora = (text) => PREGLEDNIK === 'webkit' && text === 'Viewport argument key "interactive-widget" not recognized and ignored.';
