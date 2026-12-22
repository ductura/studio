#!/usr/bin/env python3
"""Referentne vrijednosti za studio Tablica: svaku formulu iz slucajevi.json računa LibreOffice.

Radna knjiga nastaje programom openpyxl, LibreOffice je bez sučelja ponovno izračuna i spremi, a rezultati se
čitaju iz spremljene datoteke. Podaci u slucajevi.json su izmišljeni.
Pokretanje: python3 test/fixtures/tablica/referenca.py   (treba openpyxl i soffice)
"""
import datetime, json, pathlib, re, subprocess, tempfile
import openpyxl

here = pathlib.Path(__file__).parent
cases = json.loads((here / 'slucajevi.json').read_text(encoding='utf8'))
XLFN = re.compile(r'(?<![A-Z0-9_.])(' + '|'.join(re.escape(n) for n in sorted(cases['xlfn'], key=len, reverse=True)) + r')(?=\()')

book = openpyxl.Workbook()
book.remove(book.active)
for name, cells in cases['sheets'].items():
    sheet = book.create_sheet(name)
    for at, value in cells.items():
        sheet[at] = value
out = book.create_sheet('Rezultat')
for i, f in enumerate(cases['formulas'], 1):
    text = '=' + XLFN.sub(r'_xlfn.\1', f)
    # Element by element over a range: Excel and LibreOffice need an array formula.
    if f in cases['array']:
        out[f'A{i}'] = openpyxl.worksheet.formula.ArrayFormula(f'A{i}', text)
    else:
        out[f'A{i}'] = text
for i, (value, code) in enumerate(cases['formats'], 1):
    out[f'C{i}'] = value
    out[f'D{i}'] = '=TEXT(C%d,"%s")' % (i, code.replace('"', '""'))

with tempfile.TemporaryDirectory() as tmp:
    src = pathlib.Path(tmp) / 'u.xlsx'
    book.save(src)
    subprocess.run(['soffice', '-env:UserInstallation=file://' + tmp + '/profil', '--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', tmp + '/van', str(src)], check=True, capture_output=True)
    done = openpyxl.load_workbook(pathlib.Path(tmp) / 'van' / 'u.xlsx', data_only=True)['Rezultat']


def plain(v):
    if isinstance(v, (datetime.date, datetime.time)):
        return openpyxl.utils.datetime.to_excel(v)
    return '' if v is None else v


version = subprocess.run(['soffice', '--version'], capture_output=True, text=True).stdout.split(' ')[1]
result = {
    'program': 'LibreOffice ' + version,
    'formulas': [plain(done[f'A{i}'].value) for i in range(1, len(cases['formulas']) + 1)],
    'formats': [plain(done[f'D{i}'].value) for i in range(1, len(cases['formats']) + 1)],
}
(here / 'referenca.json').write_text(json.dumps(result, ensure_ascii=False, indent=0) + '\n', encoding='utf8')
print(len(result['formulas']), 'formula,', len(result['formats']), 'zapisa,', result['program'])
