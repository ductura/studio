// Paket js/pdfjs.js (P-081): čitanje PDF-a bibliotekom pdf.js (Mozilla, Apache 2.0). Učitava se tek kad korisnik odabere PDF.
// PDF je nepouzdan ulaz: obrada ide u Workeru iz Blob URL-a, koji nasljeđuje CSP stranice (bez evala, bez wasma, bez mreže),
// a stranici se vraća samo slika. Skripte, privici, poveznice i XFA obrasci se ne čitaju; tekst iz datoteke ne ulazi u DOM.
// PDF_RADNIK (tekst Workera) i licence umeće scripts/build.mjs.
import { getDocument, PDFWorker, AnnotationMode, PasswordResponses } from 'pdfjs-dist/legacy/build/pdf.mjs';
import symbol from 'pdfjs-dist/standard_fonts/FoxitSymbol.pfb';
import dingbats from 'pdfjs-dist/standard_fonts/FoxitDingbats.pfb';

const FONTOVI = { 'FoxitSymbol.pfb': symbol, 'FoxitDingbats.pfb': dingbats };
const bajtovi = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
// Simboli i ukrasni znakovi bez ugrađenog fonta dolaze iz paketa; ostali standardni fontovi su fontovi uređaja.
// Ime metode (fetch) zadaje pdf.js; ovdje nema mrežnog poziva.
class Podaci {
  fetch = async ({ kind, filename }) => {
    if (kind === 'standardFontDataUrl' && FONTOVI[filename]) return bajtovi(FONTOVI[filename]);
    throw Error('nema: ' + filename);
  };
}

// Otvara PDF. lozinka(ponovno) vraća Promise s lozinkom; odbijen Promise prekida otvaranje.
// Pogreške: 'lozinka' (odustao), 'ostecen' (nečitljiv ili bez stranica).
async function otvori(data, { lozinka } = {}) {
  const url = URL.createObjectURL(new Blob([PDF_RADNIK], { type: 'text/javascript' }));
  const radnik = new Worker(url);
  let odustao = false;
  const pao = new Promise((_, reject) => { radnik.onerror = () => reject(Error('ostecen')); });
  pao.catch(() => {});
  const task = getDocument({
    data, worker: new PDFWorker({ port: radnik }), verbosity: 0, BinaryDataFactory: Podaci,
    // Bez adrese fontova biblioteka ne pokušava dohvatiti font s mreže kad ga uređaj nema: ostaje sličan font uređaja.
    standardFontDataUrl: null, wasmUrl: 'w/', useWasm: false, useWorkerFetch: false, useSystemFonts: true,
    enableXfa: false, maxImageSize: 64e6, disableWorkerRendering: true, isImageDecoderSupported: false, enableHWA: false,
  });
  const zatvori = () => { task.destroy().catch(() => {}); radnik.terminate(); URL.revokeObjectURL(url); };
  task.onPassword = (nastavi, razlog) => {
    lozinka(razlog === PasswordResponses.INCORRECT_PASSWORD).then(nastavi, () => { odustao = true; nastavi(Error('lozinka')); });
  };
  let pdf;
  try {
    pdf = await Promise.race([task.promise, pao]);
    if (!pdf.numPages) throw Error('ostecen');
  } catch { zatvori(); throw Error(odustao ? 'lozinka' : 'ostecen'); }
  // Slika stranice: dulja strana ima `dulja` piksela; w i h su veličina stranice u točkama (1/72 inča).
  async function stranica(n, dulja, rok = 30000) {
    let crtanje, sat;
    const canvas = document.createElement('canvas');
    const kraj = new Promise((_, reject) => { sat = setTimeout(() => { crtanje?.cancel(); reject(Error('sporo')); }, rok); });
    try {
      return await Promise.race([kraj, pao, (async () => {
        const list = await pdf.getPage(n), osnovno = list.getViewport({ scale: 1 });
        const { width: w, height: h } = osnovno;
        if (!(w >= 1 && h >= 1 && w <= 20000 && h <= 20000)) throw Error('velicina');
        const viewport = list.getViewport({ scale: dulja / Math.max(w, h) });
        canvas.width = Math.max(1, Math.round(viewport.width)); canvas.height = Math.max(1, Math.round(viewport.height));
        crtanje = list.render({ canvas, viewport, annotationMode: AnnotationMode.ENABLE, background: '#ffffff' });
        await crtanje.promise;
        list.cleanup();
        return { canvas, w, h };
      })()]);
    } catch (e) { canvas.width = canvas.height = 0; throw e; } finally { clearTimeout(sat); }
  }
  return { stranica, zatvori, broj: pdf.numPages };
}
globalThis.PdfJs17 = { otvori };
