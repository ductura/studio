'use strict';
// Privatnost, brisanje svih podataka i "O aplikaciji" (P-074, P-084, P-085).
// Tekst o prijenosu, pohrani i izvozu dijele aplikacija i docs/PRIVATNOST.md.
// test/sigurnost.test.mjs provjerava usklađenost.
const Privatnost12=(()=>{
 const VERSION='12.0.0-dev';
 const dataFlow=[
   'Studio nema korisničkih računa, praćenja ni telemetrije. Rad i njegova povijest ostaju na uređaju dok ih sam ne odlučiš prenijeti.',
   'Kad Studio otvoriš preko weba, preglednik može preuzeti datoteke aplikacije, uključujući fontove, s iste web-adrese. To nije prijenos sadržaja rada.',
   'Mikrofon se uključuje samo kad u prozoru Zvuk uz bilješku pokreneš snimanje. Traka snimanja vidi se cijelo vrijeme, stanka i zaustavljanje isključuju mikrofon. Zvuk ostaje na uređaju i ne pretvara se u tekst.',
   'Rad možeš prenijeti izvezenom datotekom ili izravno između uređaja nakon ručnog uparivanja (WebRTC). U Ducturu uvoziš paket koji sam odabereš. Nema automatskog slanja ni pozadinske sinkronizacije. Upit za crtež uz AI alat kopiraš sam: ono što zalijepiš u drugi alat dobiva pružatelj tog alata i za to vrijede njegovi uvjeti.'
 ];
 const stores=[
   ['IndexedDB ductura.skice.v1','Bilješke, skice, platna, povijest izmjena, obrisani dijelovi, komentari mentora i uvezene datoteke (u bazi radova).'],
   ['IndexedDB ductura.skice.v1.recovery.v11','Kontrolne kopije radova za Oporavak (najviše osam, do 128 MB).'],
   ['IndexedDB ductura.skice.v1.zvuk','Zvuk snimljen uz bilješke, s vremenom početka i kraja. Nalazi se samo ovdje: nije dio rada, kontrolnih kopija ni izvoza rada.'],
   ['localStorage','Postavke prikaza, zadnji otvoreni rad, zadnji prikaz i stranica pojedinog rada, popis mapa te otvoreni zahtjevi za pristup nastavnika i postavke pojedinih alata, npr. kašnjenje zvuka, geste i nedovršeni opis i zalijepljeni odgovor za crtež uz AI alat (ključevi koji počinju s ductura.skice.v1, req7. i studio13.).'],
   ['Predmemorija service workera (ductura-studio-…)','Samo datoteke same aplikacije, da radi bez mreže. Nema sadržaja korisnika.'],
   ['Dodaci za izvršavanje koda (ductura-dodatak-…)','Izvršna okolina koju preuzmeš klikom u studiju Programiranje, npr. SQLite ili Python. Nema sadržaja korisnika i možeš je ukloniti.']
 ];
 const exports=[
   ['Nešifrirana kopija (.json)','Cijeli rad: tekst, skice, obrisani dijelovi, nacrti, privatni komentari, mentorstvo, podaci iz Statistike i Tablice te otisci. Nije šifrirana.'],
   ['Šifrirana kopija (.dkopija)','Isto kao privatna kopija, ali šifrirano AES-GCM-om uz kod od 20 znakova. Kod se ne sprema nigdje.'],
   ['Paket za Ducturu (.ductura)','Samo blokovi koje odabereš, s otiscima i, ako uključiš, povijesti izmjena. Uz crtež iz AI alata ide i naziv alata, vrijeme i upit. Uz sliku dijagrama (studio Dijagrami) ide cijeli zapis dijagrama, i nazivi koji se na odabranom dijelu ne vide; dijalog izvoza to kaže prije spremanja. Bez privatnih komentara i obrisanih dijelova koje ne odabereš. Statistika ide kao slika i nalaz, a točke na slici mogu pokazati pojedine odgovore; Tablica ide kao slika. Tablica s odgovorima i podaci iz Tablice ulaze samo ako ih sam uključiš. Uz stručni obrazac ide ono što je u njega upisano, i iz ranijih koraka; izbor „Izostavi ono što se ne vidi na slikama” uklanja polja kojih nema na slici, i stranke, a ostaju odabrane mogućnosti i tekst stavki na slici, i s imenima u njemu. Dokument koji u istom paketu zasebno odabereš zadržava sav svoj tekst.'],
   ['Završni rezultat, Odabrane faze, Obrana, Portfelj','Samostalni HTML s odabranim tekstom i slikama. Bez privatnog naziva projekta, vremena rada i komentara. Šalješ ga sam.'],
   ['Word, slika, OBJ, MIDI, CSV, IPYNB, SVG','Samo sadržaj tog rada u tom obliku, bez povijesti.'],
   ['Potpuna reprodukcija (.json)','Cijeli rad s poviješću, tek nakon zahtjeva i prihvata primatelja. Statistika ide kao slika i nalaz, a točke na slici mogu pokazati pojedine odgovore; Tablica ide kao slika. Tablica s odgovorima i podaci iz Tablice ulaze samo ako ih sam uključiš. Uz stručni obrazac ide ono što je u njega upisano, i iz ranijih koraka; izbor „Izostavi ono što se ne vidi na slikama” uklanja polja kojih nema na slici, i stranke, a ostaju odabrane mogućnosti i tekst stavki na slici, i s imenima u njemu.'],
   ['Zvuk uz bilješku (.m4a, .webm)','Samo zvuk jedne snimke, na tvoj zahtjev. Nijedan drugi izvoz ni prijenos ne sadrži zvuk.'],
   ['Zahtjev i prihvat suglasnosti (.json)','Otisak sadržaja, rok i jednokratni broj. Ne sadrže sadržaj rada.']
 ];
 const fonts=[
   ['DM Sans','Copyright 2014 The DM Sans Project Authors','https://github.com/googlefonts/dm-fonts'],
   ['Literata','Copyright 2017 The Literata Project Authors','https://github.com/googlefonts/literata']
 ];
 // Biblioteke trećih strana (P-081). Licence su u THIRD-PARTY-NOTICES.md i na početku datoteke js/pdfjs.js.
 const libraries=[
   ['pdf.js','Copyright Mozilla Foundation · Apache 2.0 · čitanje PDF-a','https://github.com/mozilla/pdf.js'],
   ['OpenJPEG','Autori OpenJPEG-a · BSD 2-Clause · dio pdf.js-a','https://github.com/uclouvain/openjpeg'],
   ['PDFium','The PDFium Authors · BSD 3-Clause · JBIG2 i fontovi Foxit, dio pdf.js-a','https://pdfium.googlesource.com/pdfium']
 ];
 const ownLicence='Licenca same aplikacije još nije određena (odluka vlasnika). Do tada su sva prava pridržana.';
 // Briše sve lokalne podatke ovog ishodišta: baze, localStorage, predmemoriju service workera.
 async function wipe(){
   const result={databases:0,keys:0,caches:0};
   try{if(typeof db!=='undefined'&&db){db.close();Platno.db=null;}}catch{}
   try{if(localStorage.getItem(session+'.zvuk'))await zvukOcisti13();}catch{}
   const names=new Set([session,session+'.recovery.v11',session+'.zvuk']);
   try{for(const x of await indexedDB.databases())if(x.name)names.add(x.name);}catch{}
   for(const name of names){
     await new Promise(resolve=>{
       const r=indexedDB.deleteDatabase(name);
       r.onsuccess=r.onerror=r.onblocked=()=>resolve();
       setTimeout(resolve,3000);
     });
     result.databases++;
   }
   try{result.keys=localStorage.length;localStorage.clear();}catch{}
   try{sessionStorage.clear();}catch{}
   try{if(self.caches){for(const k of await caches.keys()){await caches.delete(k);result.caches++;}}}catch{}
   try{const regs=await navigator.serviceWorker?.getRegistrations?.();for(const r of regs||[])await r.unregister();}catch{}
   return result;
 }
 return {VERSION,dataFlow,stores,exports,fonts,libraries,ownLicence,wipe};
})();
if(typeof module!=='undefined')module.exports=Privatnost12;

function privatnost12(){
 const box=modal('Privatnost','privatnost12');
 for(const text of Privatnost12.dataFlow)el('p',text,box);
 el('strong','Što se sprema i gdje',box);
 for(const [name,text] of Privatnost12.stores){const row=el('div','',box,'priv12');el('strong',name,row);el('small',text,row);}
 el('strong','Što ide u koji izvoz',box);
 for(const [name,text] of Privatnost12.exports){const row=el('div','',box,'priv12');el('strong',name,row);el('small',text,row);}
 el('small','Izvoz može sadržavati imena (u komentarima i mentorstvu) i nazive vanjskih datoteka. Prije slanja pregledaj što šalješ.',box);
 el('strong','Brisanje',box);
 el('small','Prije brisanja zatvori ostale kartice Studija. Nakon ponovnog učitavanja provjeri jesu li podaci uklonjeni. Ranije izvezene kopije i sadržaj koji si prenio na drugi uređaj ili u Ducturu brišu se odvojeno.',box);
 const actions=el('div','',box,'priv12Actions');
 btn('Obriši sve podatke na ovom uređaju',obrisi12,'minor',actions);
 btn('O aplikaciji',onama12,'minor',actions);
}
function obrisi12(){
 const box=modal('Obriši sve podatke','privatnost12');
 el('p','Briše se sve što je Studio spremio na ovom uređaju: svi radovi i njihova povijest, snimljeni zvuk, kontrolne kopije Oporavka, postavke i predmemorija aplikacije. To se ne može poništiti.',box);
 el('p','Prije brisanja spremi ono što želiš zadržati.',box);
 const keep=el('div','',box,'priv12Actions');
 btn('Izvezi trenutnu bilješku',()=>{try{exportNote();}catch{}},'minor',keep);
 btn('Šifrirana kopija',()=>lockedCopy8(doc),'minor',keep);
 const sure=el('label','',box);const check=el('input','',sure);check.type='checkbox';
 el('span','Razumijem da se podaci brišu trajno.',sure);
 const wordLabel=el('label','',box);el('span','Za potvrdu upiši OBRIŠI',wordLabel);
 const word=el('input','',wordLabel);word.type='text';word.autocomplete='off';word.autocapitalize='characters';word.setAttribute('aria-label','Potvrda brisanja');
 const status=el('small','',box);status.setAttribute('role','status');
 const go=btn('Obriši sve',async()=>{
   go.disabled=true;status.textContent='Brišem…';
   try{
     await Privatnost12.wipe();
     await new Promise(r=>setTimeout(r,300));
     await Privatnost12.wipe();
     status.textContent='Obrisano. Ponovno učitavam aplikaciju…';
     setTimeout(()=>location.replace(location.pathname),400);
   }catch{status.textContent='Brisanje nije uspjelo. Zatvori ostale kartice Studija i pokušaj ponovno.';go.disabled=false;}
 },'primary',box);
 go.disabled=true;
 const sync=()=>{go.disabled=!(check.checked&&word.value.trim().toLocaleUpperCase('hr')==='OBRIŠI');};
 check.onchange=word.oninput=sync;
 btn('Odustani',privatnost12,'minor',box);
}
function onama12(){
 const box=modal('O aplikaciji','privatnost12');
 el('strong','Ductura Studio '+Privatnost12.VERSION,box);
 el('small','Lokalna aplikacija za skice i bilješke. Radi bez poslužitelja.',box);
 el('strong','Licenca aplikacije',box);el('small',Privatnost12.ownLicence,box);
 el('strong','Fontovi (SIL Open Font License 1.1)',box);
 for(const [name,copy,url] of Privatnost12.fonts){const row=el('div','',box,'priv12');el('strong',name,row);el('small',copy+' · '+url,row);}
 el('small','Fontovi su ugrađeni u aplikaciju. Puni tekst licence OFL 1.1 priložen je u datoteci THIRD-PARTY-NOTICES.md i u zaglavlju samostalnog HTML-a.',box);
 el('strong','Biblioteke',box);
 for(const [name,copy,url] of Privatnost12.libraries){const row=el('div','',box,'priv12');el('strong',name,row);el('small',copy+' · '+url,row);}
 el('small','Biblioteka pdf.js učitava se tek kad otvoriš PDF. Neobavezni dodaci SQL i Python preuzimaju se na klik i koriste sql.js (MIT), SQLite (javno dobro), Pyodide (MPL 2.0), Python (PSF) te numpy, pandas, matplotlib i njihove ovisnosti. Puni tekst licenci je u datoteci THIRD-PARTY-NOTICES.md (uz dodatke: dodaci/LICENCE.md) i na početku datoteke js/pdfjs.js.',box);
 const actions=el('div','',box,'priv12Actions');
 btn('Privatnost',privatnost12,'minor',actions);
 if(typeof Pogreske13!=='undefined')btn('Zapis pogrešaka',()=>Pogreske13.show(),'minor',actions);
 if(typeof Ux13!=='undefined'&&Ux13.aboutExtras)Ux13.aboutExtras(box);
}
