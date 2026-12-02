# 90-strings.md と 70 の ending.* の表から ui-strings/v1 の JSON を作る。使い方: python3 -I docs/ux/tools/strings_from_doc.py <出力.json>
import re,json,sys
import os
HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
files=[os.path.join(HERE,'90-strings.md'),os.path.join(HERE,'70-scope-decisions.md')]
out={}; problems=[]
def keys_of(cell):
    cell=cell.strip()
    parts=[p.strip() for p in re.split(r'\s*/\s*(?=`)',cell)]
    ks=[]; base=None
    for p in parts:
        m=re.fullmatch(r'`([^`]+)`(?:（[^）]*）)?(?:〜`([^`]+)`)?',p)
        if not m: return None
        k=m.group(1)
        if k.startswith('.'):
            k=base+k
        else:
            base=k.rsplit('.',1)[0]
        if m.group(2):  # range a.1〜.6
            end=m.group(2); a=int(k.rsplit('.',1)[1]); b=int(end.lstrip('.').split('.')[-1])
            pre=k.rsplit('.',1)[0]
            ks += [f'{pre}.{i}' for i in range(a,b+1)]
        else: ks.append(k)
    # first key with sub suffix keys: e.g. onboarding.look / .lookHow => base of first key is 'onboarding'
    return ks
for f in files:
    for line in open(f,encoding='utf-8'):
        if not line.startswith('| `'): continue
        cells=[c for c in line.rstrip('\n').split(' | ')]
        cells[0]=cells[0][2:]; cells[-1]=cells[-1].rstrip(' |')
        if len(cells)!=3: continue
        ks=keys_of(cells[0])
        if ks and not all(re.fullmatch(r"[a-z][A-Za-z0-9]*(\.[A-Za-z0-9]+)+",k) for k in ks): continue
        if ks is None: continue
        ja=cells[1]; en=cells[2]
        if len(ks)==1:
            vals=[(ja,en)]
        else:
            jas=[x.strip() for x in ja.split(' / ')]; ens=[x.strip() for x in en.split(' / ')]
            if not(len(jas)==len(ens)==len(ks)):
                problems.append((f,cells[0],len(ks),len(jas),len(ens))); continue
            vals=list(zip(jas,ens))
        for k,(j,e) in zip(ks,vals):
            if k in out and out[k]!={'ja':j,'en':e}: problems.append(('dup',k,out[k],j))
            out[k]={'ja':j,'en':e}
# placeholder check
for k,v in out.items():
    pj=set(re.findall(r'\{(\w+)\}',v['ja'])); pe=set(re.findall(r'\{(\w+)\}',v['en']))
    if pj!=pe: problems.append(('ph',k,pj,pe))
print(len(out),'keys'); 
for p in problems: print(p)
json.dump({'schema':'ui-strings/v1','source':'docs/ux/90-strings.md + docs/ux/70-scope-decisions.md','strings':dict(sorted(out.items()))},open(sys.argv[1],'w',encoding='utf-8'),ensure_ascii=False,indent=1)
