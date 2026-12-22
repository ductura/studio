// Lažno predavanje za e2e zvuka (P-089): svaka sekunda ima svoj ton (400 Hz + 50 Hz po sekundi), pa se iz onoga što svira čita sekunda.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { launch, PREGLEDNIK } from './preglednik.mjs';

export function predavanje(path, SECONDS) {
  const RATE = 16000, wav = Buffer.alloc(44 + RATE * SECONDS * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
  let phase = 0;
  for (let i = 0; i < RATE * SECONDS; i++) { phase += 2 * Math.PI * (400 + 50 * Math.floor(i / RATE)) / RATE; wav.writeInt16LE(Math.round(9000 * Math.sin(phase)), 44 + i * 2); }
  writeFileSync(path, wav);
}
// Chromium lažni mikrofon hrani zadanom datotekom. Firefox ima vlastiti lažni mikrofon sa stalnim tonom, a WebKit nema mikrofona.
const MIKROFON = {
  chromium: (wav) => ({ args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', `--use-file-for-fake-audio-capture=${wav}%noloop`] }),
  firefox: () => ({ firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true, 'media.autoplay.default': 0 } }),
  webkit: () => ({}),
};
export const pokreni = (profile, wav, options = {}) => launch(profile, { viewport: { width: 1280, height: 800 }, acceptDownloads: true, ...MIKROFON[PREGLEDNIK](wav), ...options });
// Pad cijelog preglednika: gase se samo procesi koji u naredbi imaju privremeni profil ovog testa.
export async function srusi(profile) {
  const ours = () => readdirSync('/proc').filter((pid) => { try { return /^\d+$/.test(pid) && +pid !== process.pid && readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(profile); } catch { return false; } });
  if (!ours().length) throw new Error('Nema procesa s profilom ' + profile);
  for (let i = 0; i < 50 && ours().length; i++) { for (const pid of ours()) try { process.kill(+pid, 'SIGKILL'); } catch { /* već ugašen */ } await new Promise((r) => setTimeout(r, 100)); }
}
export const uhvatiZvuk = (page) => page.evaluate(() => { const N = window.Audio; window.Audio = function (...a) { return (window.__audio = new N(...a)); }; });
// Ton koji svira na mjestu na kojem je player: najjača frekvencija.
export const ton = (page) => page.evaluate(async () => {
  const audio = window.__audio, ac = window.__ac ??= new AudioContext();
  const node = ac.createMediaStreamSource((audio.captureStream || audio.mozCaptureStream).call(audio)), an = ac.createAnalyser(); an.fftSize = 8192; node.connect(an);
  await new Promise((r) => setTimeout(r, 300));
  const d = new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(d);
  let k = 0; for (let i = 1; i < d.length; i++) if (d[i] > d[k]) k = i;
  node.disconnect();
  return { hz: k * ac.sampleRate / an.fftSize, at: audio.currentTime };
});
