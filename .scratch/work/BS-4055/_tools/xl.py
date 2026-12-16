import zipfile, re, sys, json
import xml.etree.ElementTree as ET
ns={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
z=zipfile.ZipFile(sys.argv[1])
ss=[]
if 'xl/sharedStrings.xml' in z.namelist():
    for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si',ns):
        ss.append(''.join(t.text or '' for t in si.iter('{%s}t'%ns['m'])))
wb=ET.fromstring(z.read('xl/workbook.xml'))
rels={r.get('Id'):r.get('Target') for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
out={}
for s in wb.find('m:sheets',ns):
    rid=s.get('{%s}id'%ns['r']); t=rels[rid]; t=t.lstrip('/'); t=t if t.startswith('xl/') else 'xl/'+t
    rows={}
    for row in ET.fromstring(z.read(t)).iter('{%s}row'%ns['m']):
        for c in row.findall('m:c',ns):
            ref=c.get('r'); col=re.match(r'[A-Z]+',ref).group(); rn=int(ref[len(col):])
            v=c.find('m:v',ns); typ=c.get('t')
            if typ=='s' and v is not None: val=ss[int(v.text)]
            elif typ=='inlineStr': val=''.join(x.text or '' for x in c.iter('{%s}t'%ns['m']))
            elif v is not None: val=v.text
            else: continue
            rows.setdefault(rn,{})[col]=val
    out[s.get('name')]=rows
json.dump(out,open(sys.argv[2],'w',encoding='utf-8'),ensure_ascii=False)
for n,r in out.items(): print(n,len(r),'rows, max row',max(r) if r else 0)
