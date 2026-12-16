import json,sys,re
from collections import Counter
O=json.load(open('alertes.json',encoding='utf8'));S=re.compile(r'majusc|_maj_|jour_min|virg|doublon|pleo|_tu_')
mode=sys.argv[1]
def fam(r): return re.sub(r'(__b\d+)?(_a\d+)?(_\d+)?$','',r)
G=[x for x in O if not x['d'] and x['c'] not in('variante','typographie') and not S.search(x['r'])]
if mode=='c': print(len(G)); print(Counter(fam(x['r']) for x in G).most_common(90)); sys.exit()
a,b=int(sys.argv[2]),int(sys.argv[3])
Z=sorted([x for x in G if (x['m'] is not None and x['m']<-3) if mode=='f'] or [x for x in G if x['m'] is None or x['m']>=-3],key=lambda x:fam(x['r']))
print(len(Z))
for x in Z[a:b]:
    t=x['t'];k=t.index('[',0) if '[' in t else 0;i=t.rfind('[');print(fam(x['r'])[:17]+'|'+t[max(0,i-52):i+48]+'|→'+'/'.join(x['f'][:2]))
