# Independent references for test/kemija.test.mjs. Not part of the app or of CI; run by hand in a virtual environment:
#   pip install rdkit chempy periodictable mpmath && python reference.py
# RDKit: formulas, implicit hydrogens, molfiles. periodictable: molar masses. chempy: coefficients. mpmath: exact pH.
import json,random
import mpmath as mp, periodictable as pt, rdkit, chempy
from rdkit import Chem
from rdkit.Chem import AllChem
from rdkit.Chem.rdMolDescriptors import CalcMolFormula
from chempy import balance_stoichiometry
mp.mp.dps=60
o={'versions':{'rdkit':rdkit.__version__,'chempy':chempy.__version__,'periodictable':pt.__version__,'mpmath':mp.__version__}}
S='CCO|CC(=O)Oc1ccccc1C(=O)O|CN1C=NC2=C1C(=O)N(C(=O)N2C)C|C[C@H](N)C(=O)O|C([NH3+])C(=O)[O-]|c1ccc2ccccc2c1|C[N+](C)(C)CCO|O=[N+]([O-])c1ccccc1|CS(=O)(=O)O|OP(=O)(O)O|C#N|[CH3]|[NH4+].[Cl-]|C/C=C/C|OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O|BrC(F)(Cl)I|c1ccncc1|c1cc[nH]c1'.split('|')
o['mols']=[]
for s in S:
    m=Chem.MolFromSmiles(s);AllChem.Compute2DCoords(m);k=Chem.Mol(m);Chem.Kekulize(k,clearAromaticFlags=True)
    h=Chem.AddHs(m);c={}
    for a in h.GetAtoms(): c[a.GetSymbol()]=c.get(a.GetSymbol(),0)+1
    M=sum(getattr(pt,e).mass*n for e,n in c.items())
    o['mols'].append(dict(smiles=s,formula=CalcMolFormula(m),counts=c,h=[a.GetTotalNumHs() for a in m.GetAtoms()],M=round(M,4),mol=Chem.MolToMolBlock(k)))
R=[('C3H8 O2','CO2 H2O'),('Al HCl','AlCl3 H2'),('KMnO4 HCl','KCl MnCl2 H2O Cl2'),('K2Cr2O7 FeSO4 H2SO4','Cr2(SO4)3 Fe2(SO4)3 K2SO4 H2O'),('Cu HNO3','Cu(NO3)2 NO H2O'),('Ca3(PO4)2 SiO2 C','CaSiO3 P4 CO'),('MnO4- Fe+2 H+','Mn+2 Fe+3 H2O'),('Cr2O7-2 I- H+','Cr+3 I2 H2O'),('NH3 O2','NO H2O'),('FeS2 O2','Fe2O3 SO2'),('C6H12O6 O2','CO2 H2O'),('P4O10 H2O','H3PO4'),('Zn HNO3','Zn(NO3)2 NH4NO3 H2O'),('KClO3','KCl O2'),('MnO4- C2O4-2 H+','Mn+2 CO2 H2O'),('Al Fe3O4','Al2O3 Fe'),('S2O3-2 I2','S4O6-2 I-'),('Cr(OH)3 OH- ClO-','CrO4-2 Cl- H2O'),('C2H5OH O2','CO2 H2O'),('NaHCO3','Na2CO3 CO2 H2O')]
o['eqs']=[]
for a,b in R:
    x,y=balance_stoichiometry(set(a.split()),set(b.split()))
    o['eqs'].append(dict(left=a.split(),right=b.split(),coef=[int(x[k]) for k in a.split()]+[int(y[k]) for k in b.split()]))
# exact roots of the charge balance polynomial: h - Kw/h + Na - C*sum(i*alpha_i) = 0
def ph(pks,C,Na,z0=0):
    K=[mp.mpf(1)];
    for p in pks: K.append(K[-1]*mp.power(10,-mp.mpf(str(p))))
    n=len(pks);C=mp.mpf(str(C));Na=mp.mpf(str(Na)) if not isinstance(Na,mp.mpf) else Na;Kw=mp.mpf(10)**-14
    # D(h)=sum K_i h^(n-i); multiply by h*D ; charge of species i is z0-i
    D=[K[i] for i in range(n+1)]                       # descending powers of h
    N=[(z0-i)*K[i] for i in range(n+1)]
    P=[mp.mpf(0)]*(n+3)
    for i,d in enumerate(D):
        P[i]+=d; P[i+1]+=Na*d; P[i+2]-=Kw*d
    for i,d in enumerate(N): P[i+1]+=C*d
    r=[x.real for x in mp.polyroots(P,maxsteps=500,extraprec=400) if abs(x.imag)<mp.mpf(10)**-30 and x.real>0]
    assert len(r)==1,(pks,C,Na,r)
    return round(float(-mp.log10(r[0])),6)
random.seed(94)
A=[[4.756],[3.75],[2.16,7.21,12.32],[3.13,4.76,6.40],[6.35,10.33],[1.25,3.81],[9.25]]
o['titr']=[]
for t in (1,3):
    for pks in A:
        for _ in range(4):
            c=round(10**random.uniform(-3,0),5);ct=round(c*random.uniform(.5,2),5);V=random.choice([10,20,25,50])
            v=round(V*c/ct*len(pks)*random.uniform(0,1.4),3);T=mp.mpf(V)+mp.mpf(str(v))
            Cs=mp.mpf(str(c))*V/T;X=mp.mpf(str(ct))*mp.mpf(str(v))/T
            # weak acid + NaOH: neutral H_nA start; weak base B + HCl: fully protonated form carries +n
            o['titr'].append(dict(t=t,pk=pks,c=c,V=V,ct=ct,v=v,pH=ph(pks,Cs,X if t==1 else -X,0 if t==1 else len(pks))))
# solutions of a weak acid or a fully deprotonated weak base (cation of the strong base = n*C)
o['weak']=[]
for pks in A:
    for t in (0,1):
        for c in (0.5,0.01,0.0002): o['weak'].append(dict(t=t,pk=pks,c=c,pH=ph(pks,c,mp.mpf(str(c))*len(pks) if t else 0)))
# buffers: ca, Va, cb, Vb in mol/L and mL; m mmol of strong acid (t=1) or base (t=2)
o['buffer']=[]
for _ in range(24):
    p=random.choice([4.756,7.21,9.25,3.75]);t=random.choice([0,1,2]);ca,cb=[round(10**random.uniform(-3,0),4) for _ in 'ab'];Va,Vb=random.choice([10,50,100]),random.choice([10,50,100])
    m=round(random.uniform(0,1.3)*(cb*Vb if t==1 else ca*Va),3) if t else 0
    X=lambda v:mp.mpf(str(v))
    o['buffer'].append(dict(p=p,ca=ca,Va=Va,cb=cb,Vb=Vb,t=t,m=m,pH=ph([p],(X(ca)*Va+X(cb)*Vb)/(Va+Vb),(X(cb)*Vb+(0 if t==0 else -X(m) if t==1 else X(m)))/(Va+Vb))))
# full standard atomic weights as shipped by periodictable, for every element with a stable value
o['masses']={e.symbol:round(e.mass,5) for e in pt.elements if e.number>0 and e.number<=92}
o['strong']=[dict(c=c,pH=round(float(-mp.log10((mp.mpf(c)+mp.sqrt(mp.mpf(c)**2+4*mp.mpf(10)**-14))/2)),6)) for c in ('0.5','0.01','1e-6','1e-8')]
import pathlib
json.dump(o,open(pathlib.Path(__file__).with_name('reference.json'),'w'),separators=(',',':'))
print(o['versions'],len(o['mols']),[e['coef'] for e in o['eqs']],o['titr'][:2])
