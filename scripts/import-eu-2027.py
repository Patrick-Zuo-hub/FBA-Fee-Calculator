"""Import Amazon's public 2027 workbooks. Usage: python import-eu-2027.py SOURCE_DIR.

Requires openpyxl for regeneration only; the calculator has no Python dependency.
Column headers are checked separately for every table because Amazon changes order.
Published two-decimal prices are used, not hidden Excel floating-point precision.
"""
import hashlib
import json
import re
import sys
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

from openpyxl import load_workbook

source_dir = Path(sys.argv[1])
sources = []


def sheet(name):
    path = source_dir / (name + '_en_gb.xlsx')
    sources.append({'file': path.name, 'url': 'https://m.media-amazon.com/images/G/02/marketplace-creative/spec/asuri/' + path.name,
                    'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
    return load_workbook(path, data_only=True).active


def amount(value):
    if value is None or str(value).strip() in ('', '-', '—'):
        return None
    if not isinstance(value, (int, float)):
        match = re.search(r'\d+(?:\.\d+)?', str(value))
        if not match:
            raise ValueError('Not an amount: ' + str(value))
        value = match.group()
    return float(Decimal(str(value)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))


def columns(s, header_row, spec, first, last, pairs=False):
    result = {}
    for key, (col, expected) in spec.items():
        header = str(s[f'{col}{header_row}'].value)
        assert header == expected, (s.title, col, header, expected)
        values = [amount(s[f'{col}{r}'].value) for r in range(first, last + 1)]
        result[key] = [values[i:i+2] for i in range(0, len(values), 2)] if pairs else values
    return result


local_columns = {k: (c, h) for k, c, h in [
    ('UK','E','UK 2027'),('CEP','F','CEE 2027'),('DE','G','DE Only 2027'),
    ('FR','H','FR 2027'),('IT','I','IT 2027'),('ES','J','ES 2027'),('NL','K','NL 2027'),
    ('SE','L','SE 2027'),('PL','M','PL 2027'),('BE','N','BE 2027')]}
selected_columns = {k: (c,h) for k,c,h in [
    ('UK','E','UK (£)'),('CEP','F','CEP (DE/PL/CZ) (€)'),('DE','G','DE (non CEE) (€)'),
    ('FR','H','FR (€)'),('IT','I','IT (€)'),('ES','J','ES (€)'),('NL','K','NL (€)'),
    ('PL','L','PL (PLN)'),('BE','M','BE (€)'),('SE','N','SE (SEK)'),
    ('IE','O','IE Standard (€)'),('IE_PROMO','P','IE Promotional (€)')]}
s = sheet('Local_and_PanEU_fulfilment')
result = {'version':'2027-nonpeak', 'effectiveDate':'2027-01-15', 'verifiedAt':'2026-12-04',
          'local':columns(s,4,local_columns,5,52),
          'selectedLocal':columns(s,63,selected_columns,64,77,True)}
result['lowPrice'] = columns(sheet('Low_price_FBA'),4,local_columns,5,15)
s = sheet('European_fulfilment')
cross = {k:(c,h) for k,c,h in [
    ('EU4','E','DE/IT/ES/FR 2027'),('DE','F','DE Only 2027'),('NL_BE','G','NL/BE 2027'),
    ('SE','H','SE 2027'),('PL','I','PL 2027'),('UK_EU4','J','UK to DE/FR/IT/ES 2027'),
    ('UK_NL_BE','K','UK to NL/BE 2027'),('UK_SE','L','UK to SE 2027'),('EU4_UK','M','DE/FR/IT/ES to UK 2027')]}
result['crossBorder'] = columns(s,5,cross,6,48)
selected_cross = {k:v for k,v in selected_columns.items() if k != 'UK'}
selected_cross.update({'UK_NL_BE':('S','UK to NL/BE (€)'), 'UK_SE':('T','UK to SE (SEK)'), 'UK_IE':('U','UK and IE (€)')})
result['selectedCross'] = columns(s,57,selected_cross,58,71,True)
# Preserve the source ambiguity as evidence; neither column is used for automatic pricing.
result['unverifiedRemoteColumns'] = columns(s,57,{'Q':('Q','DE/FR/IT/ES to DE/FR/IT/ES (€)'), 'R':('R','UK to DE/FR/IT/ES (£)')},58,71,True)
s = sheet('Ireland_Fulfilment')
result['ireland'] = {}
for key,col in [('local','E'),('localPromo','F'),('efn','G'),('efnPromo','H'),('remote','I'),('lowLocal','J'),('lowLocalPromo','K'),('lowEfn','L'),('lowEfnPromo','M'),('lowRemote','N')]:
    result['ireland'][key] = [amount(s[f'{col}{r}'].value) for r in range(6,47 if not key.startswith('low') else 17)]
s = sheet('SIPP')
sipp_cols = {key:(col,key+' 2027') for key,col in zip(['UK','DE','FR','IT','ES','NL','PL','BE','SE','IE'],'EFGHIJKLMN')}
result['sipp'] = {'standard':columns(s,4,sipp_cols,8,24), 'lowPrice':columns(s,4,sipp_cols,5,7), 'packaging':columns(s,30,sipp_cols,31,46)}
s = sheet('Multi-Unit_fees')
assert s['E4'].value == 'UK (£)' and s['I4'].value == 'DE, FR, IT, ES, NL, BE, IE (€)'
assert s['E44'].value == 'PL (zł)' and s['I44'].value == 'SE (kr)'
result['multiUnit'] = {}
for name,first,last in [('standard',17,41),('lowPrice',6,16)]:
    result['multiUnit'][name] = {currency:[[amount(s.cell(r+offset,c).value) for c in range(start,start+4)] for r in range(first,last+1)]
                               for currency,offset,start in [('GBP',0,5),('EUR',0,9),('PLN',40,5),('SEK',40,9)]}
s = sheet('PanEU_oversize_Surcharge')
result['panEu'] = columns(s,4,{k:(c,k+' 2027') for k,c in zip(['DE','FR','IT','ES'],'EFGH')},5,22)
sheet('Referral_Fees')
sheet('Sizetier_structure_changes')
result['sources'] = sources
target = Path(__file__).resolve().parents[1] / 'History/fba-eu-2027-data.js'
target.write_text('// Generated by scripts/import-eu-2027.py from public Amazon workbooks.\n'
                  '(function (root) {\n  const data = ' + json.dumps(result,ensure_ascii=False,indent=2) + ';\n'
                  '  if (typeof module !== "undefined" && module.exports) module.exports = data;\n'
                  '  root.FBA_EU_2027_DATA = data;\n})(typeof globalThis !== "undefined" ? globalThis : window);\n')
print('Imported',len(sources),'workbooks into',target.name)
