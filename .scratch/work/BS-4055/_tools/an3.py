import json,sys,collections
sys.stdout.reconfigure(encoding='utf-8')
d=json.load(open('_tools/xl.json',encoding='utf-8'))
s=d['Passport Attributes v2.0']
print('row keys 3..94 missing:',[i for i in range(3,95) if str(i) not in s])
for k,v in s.items():
    if int(k)>=3 and not v.get('A','').isdigit(): print('NONNUM',k,{a:b[:60] for a,b in v.items()})
nums=[(int(k),int(v['A'])) for k,v in s.items() if v.get('A','').isdigit()]
print('attr numbers', min(n for _,n in nums), max(n for _,n in nums), len(nums), 'dups',[n for n,c in collections.Counter(n for _,n in nums).items() if c>1])
print('row-n offsets',collections.Counter(r-n for r,n in nums))
for k,v in sorted(s.items(),key=lambda x:int(x[0])):
    if int(k)>=3 and (v.get('E') not in('CSI','EDI') or v.get('N') not in ('Public','Persons with a legitimate interest','Notified bodies, market surveillance authorities and the Commission') or v.get('H') in ('Duplicate',None) or v.get('P') is None):
        print('ODD',k,v.get('A'),v.get('C','')[:50],'E=',v.get('E'),'H=',v.get('H'),'N=',v.get('N','')[:25],'P=',v.get('P'))
for sh in ('Disclaimer','Instructions','Cover'):
    for k,v in sorted(d[sh].items(),key=lambda x:int(x[0])): print(sh,k,{a:b[:200] for a,b in v.items()})
