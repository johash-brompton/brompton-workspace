import json,sys,collections
sys.stdout.reconfigure(encoding='utf-8')
d=json.load(open('_tools/xl.json',encoding='utf-8'))
for sh in ('Instructions','Maximum permitted battery power','Technical references','Change log_v2.0'):
    r=d[sh]; ks=sorted(r,key=int)
    print('==',sh,len(ks),'rows; first rows:')
    for k in ks[:5]: print(k,{a:b[:110].replace('\n',' ') for a,b in r[k].items()})
r=d['Instructions']
for k in sorted(r,key=int):
    t=' '.join(r[k].values())
    if any(w in t for w in ('Stored','CSI','EDI','SharePoint','BDAM','Access')): print('INSTR',k,t[:300].replace('\n',' '))
