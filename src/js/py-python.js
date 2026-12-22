'use strict';
// Python za studio Programiranje: Pyodide iz dodatka, u istom zaštićenom radniku kao JavaScript (docs/IZVRSAVANJE.md).
const PyPython=(()=>{
 // Pomoćni Python u radniku: unos, prikaz tablica i grafikona, pogreška s retkom učenikove datoteke.
 const POMOC=`
import sys, ast, builtins, traceback, types
import _ductura_js as js

def isprazni():
    sys.stdout.flush()
    sys.stderr.flush()

def unos(poruka=''):
    isprazni()
    return js.unos(str(poruka))
builtins.input = unos
sys.stdout.reconfigure(line_buffering=True)
sys.stderr.reconfigure(line_buffering=True)

def broj(v):
    if isinstance(v, float) and v == v and 1e-4 <= abs(v) < 1e15:
        return repr(round(float(v), 6))
    return format(v, '.6g') if isinstance(v, float) else str(v)

def prikazi(x):
    if x is None:
        return
    isprazni()
    vrsta = type(x).__module__.split('.')[0]
    prvi = x[0] if isinstance(x, (list, tuple)) and x else None
    if vrsta == 'matplotlib' or type(prvi).__module__.startswith('matplotlib'):
        return
    if vrsta == 'pandas' and type(x).__name__ in ('DataFrame', 'Series'):
        t = x.to_frame() if type(x).__name__ == 'Series' else x
        redci = [[str(i)] + [broj(v) for v in r] for i, r in zip(t.index[:200], t.head(200).itertuples(index=False, name=None))]
        js.tablica([''] + [str(c) for c in t.columns], redci, len(t))
        return
    print(repr(x))

def slike():
    if 'matplotlib.pyplot' in sys.modules:
        isprazni()
        sys.modules['matplotlib.pyplot'].show()

def opisi(e, ime):
    if isinstance(e, SyntaxError) and e.filename == ime:
        return [type(e).__name__ + ': ' + str(e.msg), e.lineno or 0]
    redak, drugi = 0, ''
    for okvir, r in traceback.walk_tb(e.__traceback__):
        f = okvir.f_code.co_filename
        if f == ime:
            redak, drugi = r, ''
        elif f.startswith('/projekt/'):
            drugi = ' (datoteka ' + f[9:] + ', redak ' + str(r) + ')'
    return [traceback.format_exception_only(e)[-1].strip() + drugi, redak]

def pokreni(kod, ime):
    glavni = types.ModuleType('__main__')
    sys.modules['__main__'] = glavni
    glavni.__dict__.update(__file__=ime, __builtins__=builtins, display=prikazi, __prikazi__=prikazi)
    try:
        stablo = ast.parse(kod, ime)
        # Ćelije bilježnice (# %%): zadnji izraz ćelije se prikazuje, kao u bilježnici.
        granice = [i for i, r in enumerate(kod.split('\\n'), 1) if r.startswith('# %%')]
        for n, s in zip(stablo.body, stablo.body[1:] + [None]):
            if granice and isinstance(n, ast.Expr) and (s is None or any(n.end_lineno < g <= s.lineno for g in granice)):
                n.value = ast.copy_location(ast.Call(ast.Name('__prikazi__', ast.Load()), [n.value], []), n.value)
        exec(compile(ast.fix_missing_locations(stablo), ime, 'exec'), glavni.__dict__)
        slike()
    except SystemExit as e:
        if e.code not in (None, 0):
            print(e.code)
        slike()
    except BaseException as e:
        try:
            slike()
        except BaseException:
            pass
        isprazni()
        return opisi(e, ime)
    isprazni()
    return None
`;
 // Podloga za matplotlib: plt.show() šalje PNG stranici. Manja razlučivost ako bi slika bila prevelika za bilježnicu.
 const CRTANJE=`
import base64, io
from matplotlib._pylab_helpers import Gcf
from matplotlib.backend_bases import FigureManagerBase as FigureManager
from matplotlib.backends.backend_agg import FigureCanvasAgg as FigureCanvas
import _ductura_js as js

def slika(fig):
    for dpi in (110, 80, 60, 45, 30):
        b = io.BytesIO()
        fig.savefig(b, format='png', dpi=min(dpi, 1400 / max(fig.get_size_inches())))
        if len(b.getvalue()) <= 80000:
            break
    naslov = next((a.get_title() for a in fig.axes if a.get_title()), '')
    js.slika(base64.b64encode(b.getvalue()).decode(), naslov)

def show(*args, **kwargs):
    for m in Gcf.get_all_fig_managers():
        slika(m.canvas.figure)
    Gcf.destroy_all()
`;
 // Šalje se radniku kao tekst: ne smije koristiti ništa izvan sebe. Iza nje u istoj skripti stoji Pyodide (skripta).
 function okolina(p,zastiti,mjera){
  'use strict';
  const g=globalThis,salji=g.postMessage.bind(g),slusaj=g.addEventListener.bind(g),Adresa=g.URL,odgovor=g.WebAssembly;
  const ostalo=zastiti(p.dopusteno);
  if(ostalo.length){salji({t:'izolacija',s:ostalo.slice(0,20).join(', ')});throw Error('izolacija');}
  // Pyodide očekuje ova imena. fetch čita samo datoteke dodatka iz memorije; mreže u radniku više nema.
  delete Adresa.createObjectURL;delete Adresa.revokeObjectURL;
  let paket={};
  const uzmi=u=>{const n=String(u).split('/').pop(),b=paket[n];if(!b)throw Error('Nema datoteke '+n);return b;};
  g.URL=Adresa;g.location='https://ductura.invalid/';
  g.WorkerGlobalScope=class{static[Symbol.hasInstance](){return true;}};
  g.fetch=async u=>{const b=uzmi(u);return {ok:true,status:200,headers:{get:()=>null},arrayBuffer:async()=>b.slice(0)};};
  odgovor.instantiateStreaming=async(r,uvoz)=>odgovor.instantiate(await(await r).arrayBuffer(),uvoz);
  // Isti slučajni brojevi pri ponavljanju nakon unosa: Python svoje sjeme uzima odavde.
  let z=p.sjeme>>>0;
  const slucajno=()=>{z=z+0x6D2B79F5|0;let t=Math.imul(z^z>>>15,1|z);t=t+Math.imul(t^t>>>7,61|t)^t;return (t^t>>>14)>>>0;};
  Math.random=()=>slucajno()/4294967296;
  Object.defineProperty(g,'crypto',{value:{getRandomValues:a=>{const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(let i=0;i<b.length;i++)b[i]=slucajno()>>>24;return a;}},configurable:true});
  const pokazi=mjera(p.max,salji),pisi=(v,s)=>pokazi({t:'ispis',v,s});let u=0,unosi=[];
  // Python šalje bajtove; redak ide stranici kad je cijeli, a ostatak prije unosa, slike i kraja.
  const tok=v=>{
   const cita=new TextDecoder();let ostatak='';
   return {pisi:b=>{const a=(ostatak+cita.decode(b,{stream:true})).split('\n');ostatak=a.pop();for(const s of a)pisi(v,s);return b.length;},
    isprazni:()=>{if(ostatak){pisi(v,ostatak);ostatak='';}}};
  };
  const izlaz=tok('o'),pogreske=tok('e'),isprazni=()=>{izlaz.isprazni();pogreske.isprazni();};
  function unos(s){
   isprazni();
   if(u<unosi.length){const v=unosi[u++];pisi('u',(s&&!/\s$/.test(s)?s+' ':s)+v);return v;}
   salji({t:'unos',s:s.slice(0,300)});
   for(;;);// stranica gasi radnik i ponavlja program s novim unosom
  }
  const most={unos,
   tablica:(s,r,n)=>{isprazni();pokazi({t:'tablica',s:s.toJs(),r:r.toJs(),n});},
   slika:(b,s)=>{isprazni();pokazi({t:'slika',u:'data:image/png;base64,'+b,s});}};
  let spremno=null;
  async function pripremi(){
   const py=await g.pokreniPyodide({indexURL:'https://ductura.invalid/',lockFileContents:p.brava,packageBaseUrl:'https://ductura.invalid/'});
   for(const ime of Object.keys(paket))if(ime.endsWith('.whl'))py.unpackArchive(new Uint8Array(paket[ime]),'whl',{extractDir:'/lib/python3.14/site-packages'});
   paket={};
   py.setStdout({write:izlaz.pisi});py.setStderr({write:pogreske.pisi});py.setStdin({stdin:()=>unos('')});
   py.registerJsModule('_ductura_js',most);
   for(const m of ['/projekt','/ductura'])py.FS.mkdirTree(m);
   py.FS.writeFile('/ductura/_ductura_crtanje.py',p.crtanje);
   py.runPython("import sys,os,importlib\nsys.path.append('/ductura')\nimportlib.invalidate_caches()\nos.environ['MPLBACKEND']='module://_ductura_crtanje'\nos.environ['MPLCONFIGDIR']='/ductura'");
   const prostor=py.toPy({});py.runPython(p.pomoc,{globals:prostor});
   salji({t:'spremno'});
   return [py,prostor.get('pokreni')];
  }
  slusaj('message',async e=>{
   try{
    if(e.data.paket){paket=e.data.paket;spremno=pripremi();await spremno;return;}
    const [py,pokreni]=await spremno,{kod,ime,datoteke}=e.data;unosi=e.data.unosi;
    for(const [n,t] of datoteke)py.FS.writeFile('/projekt/'+n.replace(/[/\\\0]/g,'_').replace(/^\.+$/,'_'),t);
    py.runPython("import os,sys,importlib\nos.chdir('/projekt')\nsys.path.insert(0,'/projekt')\nimportlib.invalidate_caches()");
    const r=pokreni(kod,ime);
    isprazni();
    if(r){const [s,l]=r.toJs();salji({t:'greska',s:'Python: '+s,l});}else salji({t:'gotovo'});
   }catch(x){isprazni();salji({t:'greska',s:'Python je stao: '+String(x?.message||x).slice(-600),l:0});}
  });
 }
 // Pyodide dolazi kao dva ES modula, a zaštićeni radnik je obična skripta u kojoj import ne smije postojati. Datoteke zato
 // ostaju nepromijenjene na poslužitelju i na uređaju, a tek u tekstu radnika svaki import (grane za Node) postaje pogreška.
 function skripta(ucitaj,jezgra){
  const obicna=(t,izvoz)=>{
   const s=t.replace(/(?<![.\w$])import\s*\(/g,'uvoz(').replace(/\bimport\.meta\.url\b/g,'"https://ductura.invalid/"');
   if(!izvoz.test(s)||/(?<![.\w$])import\s*[(.]/.test(s))throw Error('Dodatak nema očekivani oblik.');
   return '(()=>{"use strict";'+s.replace(izvoz,'return $1;')+'\n})()';
  };
  return '{const uvoz=()=>Promise.reject(Error("import"));const stvori='+obicna(jezgra,/export default (\w+);\s*$/)+
   ';const ucitaj='+obicna(ucitaj,/export\s*\{\s*([\w$]+) as loadPyodide\b[^}]*\};/)+
   ';globalThis.pokreniPyodide=o=>ucitaj({...o,createPyodideModule:stvori});}';
 }
 const BRAVA=JSON.stringify({info:{abi_version:'2026_0',arch:'wasm32',platform:'emscripten_5_0_3',version:'314.0.8',python:'3.14.2'},packages:{}});

 // Paketi se u memoriju stavljaju samo ako ih kod uvozi (mobitel nema viška memorije). Popis su početci imena datoteka dodatka.
 const CRTA=['numpy','matplotlib','contourpy','cycler','fonttools','kiwisolver','packaging','pillow','pyparsing','python_dateutil','pytz','six'];
 const TREBA={numpy:['numpy'],pandas:['pandas','numpy','python_dateutil','pytz','six'],matplotlib:CRTA,PIL:['pillow']};
 function paketi(tekst){
  const imena=new Set();
  for(const [,r] of tekst.matchAll(/(?:^|[\n;:])[ \t]*(?:import|from)[ \t]+([^\n;#]*)/g))for(const k in TREBA)if(RegExp('\\b'+k+'\\b').test(r))for(const x of TREBA[k])imena.add(x);
  if(imena.has('pandas')&&/\.(?:plot|hist|boxplot)\b/.test(tekst))for(const x of CRTA)imena.add(x);
  return [...imena];
 }

 // Jupyter bilježnica u jednu datoteku: ćelije dijeli "# %%", tekst postaje komentar, a naredbe okruženja (% i !) se isključe.
 // Spremljeni ispisi iz datoteke se ne preuzimaju: ispis nastaje tek pokretanjem.
 const NAJVISE=50000;
 function izBiljeznice(tekst,ime){
  let b;try{b=JSON.parse(tekst);}catch{throw Error('Datoteka nije Jupyter bilježnica.');}
  if(!b||b.nbformat!==4||!Array.isArray(b.cells))throw Error('Podržane su Jupyter bilježnice formata 4.');
  const jezik=String(b.metadata?.language_info?.name||b.metadata?.kernelspec?.language||'python').toLowerCase();
  const nastavak=new Map([['javascript','.js'],['sql','.sql'],['r','.r'],['c','.c']]).get(jezik)||'.py',znak={'.js':'//','.c':'//','.sql':'--'}[nastavak]||'#';
  const dijelovi=[];let duljina=0;
  for(const c of b.cells){
   let t=(Array.isArray(c?.source)?c.source.join(''):String(c?.source??'')).replace(/\r\n?/g,'\n');
   // Petlja, a ne /\n+$/: taj izraz u WebKitu i Firefoxu za mnogo praznih redaka traje kvadratno i zaustavi karticu.
   let kraj=t.length;while(kraj&&t[kraj-1]==='\n')kraj--;
   t=t.slice(0,kraj);duljina+=kraj;
   if(duljina>NAJVISE)throw Error('Kod bilježnice ima više od 50 000 znakova.');
   if(!t.trim())continue;
   const komentar=s=>s.split('\n').map(r=>(znak+' '+r).trimEnd()).join('\n');
   if(c.cell_type!=='code')dijelovi.push(znak+' %% [markdown]\n'+komentar(t));
   else if(nastavak==='.py')dijelovi.push('# %%\n'+(/^\s*%%/.test(t)?komentar(t):t.replace(/^([ \t]*)([%!].*)$/gm,'$1# $2')));
   else dijelovi.push(znak+' %%\n'+t);
  }
  return {name:ime.replace(/\.ipynb$/i,'').slice(0,55-nastavak.length)+nastavak,body:dijelovi.join('\n\n')+'\n'};
 }

 const OBJASNJENJA=[
  [/^Python je stao: .*null reference/,()=>'Preglednik je prekinuo Python. To nije pogreška u tvom kodu. Pokreni ponovno.'],
  [/^Python: ModuleNotFoundError: No module named '(numpy|pandas|matplotlib|PIL)/,m=>'Paket '+m[1]+' je u dodatku numpy, pandas i matplotlib. Preuzmi dodatak pa pokreni ponovno.'],
  [/^Python: ModuleNotFoundError: No module named '(?:_?tkinter|turtle)/,()=>'Prozori nisu dostupni. Za crtanje upotrijebi matplotlib.'],
  [/^Python: ModuleNotFoundError: No module named '([^']+)/,m=>'Modul '+m[1]+' nije dostupan. Dostupni su standardna biblioteka, datoteke ovog projekta te numpy, pandas i matplotlib.'],
  [/^Python: ImportError/,()=>'U modulu nema tog imena. Provjeri naziv iza riječi import.'],
  [/^Python: (?:NameError|UnboundLocalError).*'([^']+)' (?:is not defined|where it is not)/,m=>'Ime "'+m[1]+'" nije definirano na tom mjestu. Provjeri je li napisano jednako kao pri dodjeli vrijednosti.'],
  [/^Python: IndentationError: expected an indented block/,()=>'Iza retka s dvotočkom sljedeći redak mora biti uvučen.'],
  [/^Python: (?:IndentationError|TabError)/,()=>'Uvlake se ne podudaraju. Svaki blok uvuci jednako, s četiri razmaka.'],
  [/^Python: SyntaxError: '.' was never closed/,()=>'Otvorena zagrada nije zatvorena.'],
  [/^Python: SyntaxError: expected ':'/,()=>'Na kraju retka s if, for, while, def ili class nedostaje dvotočka.'],
  [/^Python: SyntaxError: .*'='/,()=>'Za usporedbu se piše ==, a jedan znak = dodjeljuje vrijednost.'],
  [/^Python: SyntaxError: Missing parentheses/,()=>'Funkcija print traži zagrade: print(...).'],
  [/^Python: SyntaxError: unterminated/,()=>'Navodnici nisu zatvoreni.'],
  [/^Python: SyntaxError/,()=>'Python ne razumije ovaj redak. Provjeri zagrade, dvotočku i navodnike u njemu i u retku iznad.'],
  [/^Python: ZeroDivisionError/,()=>'Dijeli se s nulom. Provjeri vrijednost djelitelja.'],
  [/^Python: IndexError/,()=>'Indeks je izvan popisa. Prvi element ima indeks 0, a zadnji duljinu umanjenu za 1.'],
  [/^Python: KeyError/,()=>'Tog ključa ili stupca nema. Provjeri naziv, uključujući velika slova.'],
  [/^Python: AttributeError/,()=>'Ta vrijednost nema to svojstvo ili metodu. Provjeri naziv i vrstu vrijednosti.'],
  [/^Python: ValueError: (?:invalid literal|could not convert)/,()=>'Tekst se ne može pretvoriti u broj. Decimalni broj piše se s točkom.'],
  [/^Python: TypeError: .*(?:concatenate|unsupported operand|not supported between)/,()=>'Spajaju se vrijednosti različitih vrsta, npr. tekst i broj. Pretvori ih s int(), float() ili str().'],
  [/^Python: TypeError: .*(?:positional argument|keyword argument|missing \d)/,()=>'Funkcija je pozvana s krivim brojem ili nazivom argumenata.'],
  [/^Python: TypeError/,()=>'Vrijednost je krive vrste za ovu radnju.'],
  [/^Python: ValueError/,()=>'Vrijednost je prave vrste, ali nije dopuštena u ovoj funkciji.'],
  [/^Python: RuntimeError: (?:can't start new thread|Cannot stack switch)/,()=>'Niti i asyncio.run() nisu dostupni u pregledniku. Program piši kao niz naredbi.'],
  [/^Python: RecursionError/,()=>'Funkcija poziva samu sebe bez kraja. Provjeri uvjet zaustavljanja.'],
  [/^Python: FileNotFoundError.*sample_data/,()=>'Ogledni podaci matplotliba nisu u dodatku. Dodaj svoju datoteku s Uvezi kod.'],
  [/^Python: FileNotFoundError/,()=>'Program vidi samo datoteke ovog projekta. Dodaj datoteku s Uvezi kod i provjeri naziv.'],
  [/^Python: MemoryError|^Python je stao.*(?:memory|allocation)/i,()=>'Program traži više memorije nego što je preglednik daje.'],
  [/^Python: AssertionError/,()=>'Uvjet u naredbi assert nije ispunjen.'],
  [/^Python/,()=>''],
 ];
 return {POMOC,CRTANJE,BRAVA,skripta,okolina,paketi,izBiljeznice,OBJASNJENJA};
})();
if(typeof module!=='undefined')module.exports=PyPython;
