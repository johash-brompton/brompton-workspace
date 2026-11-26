import json,sys,collections
sys.stdout.reconfigure(encoding='utf-8')
d=json.load(open('_tools/xl.json',encoding='utf-8'))
for n,r in d.items():
    print('==',n, sorted(r)[:3], sorted(r)[-1])
    if len(r)<5: print(r); continue
    for rn in sorted(r)[:4]:
        print(rn,{k:v[:60] for k,v in r[rn].items()})
