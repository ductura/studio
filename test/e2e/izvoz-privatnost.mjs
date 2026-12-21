// Poslije npm run build pokreni node test/e2e/izvoz-privatnost.mjs
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { file, launch, out, serve, waitStorage } from './podaci-pomocno.mjs';

const browser = await launch();
const server = await serve();
mkdirSync(out, { recursive: true });
try {
  const app = server.url + 'index.html';
  for (const [url, width, height] of [[file,320,640],[file,390,844],[app,768,1024],[app,1440,900]]) {
    const ctx = await browser.newContext({viewport:{width,height},acceptDownloads:true});
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto(url+'?prikaz=plan');
    await waitStorage(page);
    const secretHash = await page.evaluate(async () => {
      const d = newDoc(false);
      d.name = 'Kuća na obali';
      const first = '<h2>Opis projekta</h2><p>Prozor gleda prema moru.</p>';
      d.body = first + '<h2>Radna bilješka</h2><p>Samo za mene</p>';
      d.edits = [Draft.delta('', first, 100), Draft.delta(first, d.body, 200)];
      await izvoz12(d);
      return DucturaPaket.sha256(JSON.stringify(d.edits[1]));
    });
    const blocks = page.locator('.izList12 input');
    assert.equal(await blocks.count(),2);
    await blocks.first().check();
    const history = page.locator('.izHistory12 input');
    assert.equal(await history.isChecked(),false);
    await history.check();
    await page.getByRole('button',{name:'Pregledaj paket'}).click();
    await page.locator('.izPreview12:not([hidden])').waitFor();
    assert.match(await page.locator('.izPreview12').innerText(),/Opis projekta · 1 događaj/);
    assert.ok(await page.locator('#dialog').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    await page.screenshot({path:join(out,'izvoz-privatnost-'+width+'.png')});
    for (const on of [true,false]) {
      if (!on) await history.uncheck();
      const saved = page.waitForEvent('download');
      await page.getByRole('button',{name:'Spremi paket'}).click();
      const download = await saved;
      assert.match(download.suggestedFilename(),/^studio-[a-f0-9]{8}\.ductura$/);
      const bytes = readFileSync(await download.path());
      assert.ok(!bytes.includes('Samo za mene'));
      assert.ok(!bytes.includes(secretHash));
      const result = await page.evaluate(async data=>{
        const parsed = await DucturaPaket.readPackage(new Uint8Array(data));
        return [parsed.ok,parsed.blocks.length,parsed.blocks[0].history?.map(e=>Date.parse(e.at))??null];
      },Array.from(bytes));
      assert.deepEqual(result,[true,1,on?[100]:null]);
    }
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log('Izvoz privatnosti OK',width,height);
  }
  for (const [width, height, side] of [[390,844,900],[1440,900,600]]) {
    const ctx = await browser.newContext({viewport:{width,height},acceptDownloads:true});
    const page = await ctx.newPage();
    try {
      await page.goto(app+'?prikaz=plan');
      await waitStorage(page);
      await page.evaluate(async size=>{
        const d=newDoc(false), canvas=document.createElement('canvas');
        canvas.width=canvas.height=size;
        const g=canvas.getContext('2d'),im=g.createImageData(size,size);
        let seed=12345;
        for(let i=0;i<im.data.length;i+=4){
          for(let j=0;j<3;j++){
            seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
            im.data[i+j]=seed&255;
          }
          im.data[i+3]=255;
        }
        g.putImageData(im,0,0);
        d.board=[{id:'pilot-photo',op:'add',at:100,item:{kind:'image',src:canvas.toDataURL('image/png'),x:0,y:0,k:1,r:0,w:size,h:size}}];
        await izvoz12(d);
      },side);
      await page.locator('.izList12 label').filter({hasText:'Fotografija s platna'}).locator('input').check();
      await page.getByRole('button',{name:'Pregledaj paket'}).click();
      await page.locator('.izPreview12:not([hidden])').waitFor();
      const warns=async()=> (await page.locator('.izStatus12').innerText()).includes('Paket je veći od 2 MiB.');
      assert.equal(await warns(),side===900,'upozorenje u pregledu');
      const saved=page.waitForEvent('download');
      await page.getByRole('button',{name:'Spremi paket'}).click();
      const bytes=readFileSync(await (await saved).path());
      assert.equal(bytes.length>2*1024*1024,side===900);
      assert.equal(await warns(),side===900,'upozorenje nakon spremanja');
    } finally { await ctx.close(); }
    console.log('Veličina uvoza OK',width,height);
  }
} finally {
  server.stop();
  await browser.close();
}
