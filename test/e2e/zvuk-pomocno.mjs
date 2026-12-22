// Lažno predavanje za e2e zvuka (P-089): svaka sekunda ima svoj ton (400 Hz + 50 Hz po sekundi), pa se iz onoga što svira čita sekunda.
import { writeFileSync } from 'node:fs';

export function predavanje(path, SECONDS) {
  const RATE = 16000, wav = Buffer.alloc(44 + RATE * SECONDS * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
  let phase = 0;
  for (let i = 0; i < RATE * SECONDS; i++) { phase += 2 * Math.PI * (400 + 50 * Math.floor(i / RATE)) / RATE; wav.writeInt16LE(Math.round(9000 * Math.sin(phase)), 44 + i * 2); }
  writeFileSync(path, wav);
}
export const pokreni = (chromium, profile, wav, options = {}) => chromium.launchPersistentContext(profile, {
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), viewport: { width: 1280, height: 800 }, acceptDownloads: true, ...options,
  args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', `--use-file-for-fake-audio-capture=${wav}%noloop`],
});
export const uhvatiZvuk = (page) => page.evaluate(() => { const N = window.Audio; window.Audio = function (...a) { return (window.__audio = new N(...a)); }; });
// Ton koji svira na mjestu na kojem je player: najjača frekvencija.
export const ton = (page) => page.evaluate(async () => {
  const audio = window.__audio, ac = window.__ac ??= new AudioContext();
  const node = ac.createMediaStreamSource(audio.captureStream()), an = ac.createAnalyser(); an.fftSize = 8192; node.connect(an);
  await new Promise((r) => setTimeout(r, 300));
  const d = new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(d);
  let k = 0; for (let i = 1; i < d.length; i++) if (d[i] > d[k]) k = i;
  node.disconnect();
  return { hz: k * ac.sampleRate / an.fftSize, at: audio.currentTime };
});
