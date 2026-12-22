#!/usr/bin/env python3
"""Radna knjiga za provjeru čitanja (knjiga.xlsx) i provjera datoteke koju zapiše studio Tablica.

  python3 test/fixtures/tablica/knjiga.py              napravi knjiga.xlsx: openpyxl je složi, LibreOffice izračuna i spremi
  python3 test/fixtures/tablica/knjiga.py zapis.xlsx   LibreOffice ponovno izračuna datoteku iz studija; ispis su vrijednosti po ćelijama (JSON)

Svi podaci su izmišljeni. Treba openpyxl i soffice.
"""
import datetime, json, pathlib, shutil, subprocess, sys, tempfile
import openpyxl
from openpyxl.chart import BarChart, Reference
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.workbook.defined_name import DefinedName

here = pathlib.Path(__file__).parent


def recalculated(src, target):
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copy(src, tmp + '/u.xlsx')
        subprocess.run(['soffice', '-env:UserInstallation=file://' + tmp + '/profil', '--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', tmp + '/van', tmp + '/u.xlsx'], check=True, capture_output=True)
        shutil.copy(tmp + '/van/u.xlsx', target)


def make():
    wb = openpyxl.Workbook()
    s = wb.active
    s.title = 'Prodaja 2026'
    s.append(['Izmišljena prodaja papirnice'])
    s.merge_cells('A1:E1')
    s.append(['Datum', 'Artikl', 'Količina', 'Cijena', 'Iznos'])
    for i, (d, a, n, p) in enumerate([(5, 'Bilježnica', 12, 1.35), (6, 'Olovka & gumica', 40, 0.8), (9, 'Šestar', 3, 7.9), (12, 'Bilježnica', 25, 1.35), (13, 'Fascikl <A4>', 18, 0.45)], 3):
        s.append([datetime.date(2026, 1, d), a, n, p, f'=C{i}*D{i}'])
        s[f'A{i}'].number_format = 'dd.mm.yyyy.'
        s[f'D{i}'].number_format = s[f'E{i}'].number_format = '#,##0.00 "€"'
    s['D8'] = 'Ukupno'
    s['E8'] = '=SUM(E3:E7)'
    s['E9'] = '=E8*PDV'
    s['E10'] = '=IF(E9>10,"više od 10","do 10")'
    s['E11'] = '=VLOOKUP("Šestar",B3:E7,4,FALSE)'
    s['E12'] = '=E8/(C3-12)'
    s['E13'] = True
    for c in s[2]:
        c.font = Font(bold=True, color='FFFFFF')
        c.fill = PatternFill('solid', fgColor='1F4E78')
        c.alignment = Alignment(horizontal='center', wrap_text=True)
    s['A1'].font = Font(italic=True, size=16)
    s['E8'].border = Border(top=Side('thin'), bottom=Side('double'))
    s.column_dimensions['B'].width = 24
    s.row_dimensions[1].height = 30
    s.row_dimensions[6].hidden = True
    s.freeze_panes = 'A3'
    s['B4'].comment = Comment('Izmišljena napomena', 'Primjer')
    t = wb.create_sheet('Pregled')
    t['A1'] = 'Bilježnice'
    t['B1'] = "=SUMIF('Prodaja 2026'!B3:B7,\"Bilježnica\",'Prodaja 2026'!E3:E7)"
    t['A2'] = '00123'
    t['A3'] = '=HYPERLINK("https://example.org","veza")'
    c = BarChart()
    c.add_data(Reference(s, min_col=5, min_row=2, max_row=7), titles_from_data=True)
    t.add_chart(c, 'D2')
    wb.defined_names['PDV'] = DefinedName('PDV', attr_text='0.25')
    with tempfile.TemporaryDirectory() as tmp:
        wb.save(tmp + '/k.xlsx')
        recalculated(tmp + '/k.xlsx', here / 'knjiga.xlsx')


def read(path):
    with tempfile.TemporaryDirectory() as tmp:
        recalculated(path, tmp + '/v.xlsx')
        wb = openpyxl.load_workbook(tmp + '/v.xlsx', data_only=True)
        saved = openpyxl.load_workbook(path, data_only=True)
        out = {}
        for s in wb:
            for row in s.iter_rows():
                for c in row:
                    v, w = c.value, saved[s.title][c.coordinate].value
                    if isinstance(v, (datetime.date, datetime.time)):
                        v = openpyxl.utils.datetime.to_excel(v)
                    if isinstance(w, (datetime.date, datetime.time)):
                        w = openpyxl.utils.datetime.to_excel(w)
                    if v is not None or w is not None:
                        out[s.title + '!' + c.coordinate] = [v, w]
        print(json.dumps(out, ensure_ascii=False))


if len(sys.argv) > 1:
    read(sys.argv[1])
else:
    make()
