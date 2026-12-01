import json,sys,collections
sys.stdout.reconfigure(encoding='utf-8')
d=json.load(open('_tools/xl.json',encoding='utf-8'))
s=d['Passport Attributes v2.0']
for rn in (1,2,3): print(rn,{k:v[:70] for k,v in s.get(str(rn),{}).items()})
rows=[(int(k),v) for k,v in s.items() if int(k)>=3 and v.get('A','').isdigit()]
print(len(rows), rows[0][0], rows[-1][0])
for col in 'EFHJNOPR':
    print(col, collections.Counter(v.get(col,'(blank)') for _,v in rows).most_common(12))
print('E x N',collections.Counter((v.get('E','-'),v.get('N','-')[:20]) for _,v in rows))
print('E x P',collections.Counter((v.get('E','-'),v.get('P','-')) for _,v in rows))
print('E x J',collections.Counter((v.get('E','-'),v.get('J','-')) for _,v in rows))
print('P x J',collections.Counter((v.get('P','-'),v.get('J','-')) for _,v in rows))
print('nonnumeric rows',[(k,v) for k,v in s.items() if int(k)>=3 and not v.get('A','').isdigit()])
print('hdr', {k:v for k,v in s.get('2',{}).items()})
for sh in ('Instructions','Disclaimer'):
    for k,v in sorted(d[sh].items(),key=lambda x:int(x[0])): print(sh,k,{a:b[:150] for a,b in v.items()})
