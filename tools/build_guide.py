"""Compile the kanji structure and verb guides into public/data/guide.json, and add their voices to the audio job list.
Usage: python tools/build_guide.py <raw-dir>   then build_audio.py and build_fonts.sh
Sources: content/src/{radicals,verbs,forms,variants}.txt, KanjiVG (parts of each kanji), KANJIDIC2 (radical, readings), JMdict (checks)."""
import hashlib, json, re, subprocess, sys, xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path
from build_expressions import RUBY, KJ, plain
RAW=Path(sys.argv[1]); ROOT=Path(__file__).resolve().parent.parent; SRC=ROOT/'content/src'; DATA=ROOT/'public/data'
load=lambda p: json.loads(Path(p).read_text())
kanji=load(DATA/'kanji.json'); core=load(DATA/'core.json'); J=ROOT/'content/audio-jobs.json'; jobs=load(J)
def tts(text,voice='F',rate=-10,pitch=0):   # same key as build_content.py
    text=plain(text).replace(' ','').replace('*',''); k=hashlib.sha1(f'{voice}{rate}{pitch}{text}'.encode()).hexdigest()[:12]
    jobs['jobs'][k]={'t':text,'v':voice,'r':rate,'p':pitch}; return k
def lines(f): return [l for l in (SRC/f).read_text().strip().split('\n') if l]
def furigana(*xs):
    bare=[x for x in xs if KJ.search(RUBY.sub('',x))]; assert not bare,'kanji without furigana:\n'+'\n'.join(bare)
# ---------- radicals
rad={}; form={}; names={}
for l in lines('radicals.txt'):
    n,c,v,fr,jp,*own=l.split('|'); rad[int(n)]={'n':int(n),'c':c,'v':v,'fr':fr,'jp':jp}
    names[int(n)]=dict(x.split('=') for x in own[0].split()) if own else {}   # a shape can have a name of its own
    for x in c+v: form.setdefault(x,set()).add(int(n))
assert len(rad)==214
KD={c['literal']:c for c in load(next(RAW.glob('x_kanjidic2-all/*.json')))['characters']}
def on(c): return {r['value'] for g in (KD.get(c,{}).get('readingMeaning') or {}).get('groups',[]) for r in g['readings'] if r['type']=='ja_on'}
hira=lambda s: ''.join(chr(ord(c)-96) if 'ァ'<=c<='ヶ' else c for c in s)
# ---------- parts, from KanjiVG
K='{http://kanjivg.tagaini.net}'
def strokes(g): return [int(p.get('id').rsplit('-s',1)[1])-1 for p in g.iter('path')]
def span(xs):   # [0,1,2,7] -> "0-2,7"
    out=[]; xs=sorted(xs)
    for x in xs:
        if out and out[-1][1]==x-1: out[-1][1]=x
        else: out.append([x,x])
    return ','.join(f'{a}-{b}' if a<b else str(a) for a,b in out)
PLACE={'left','right','top','bottom','kamae','tare','nyo'}
def parts(root,c):
    g=root
    while len(list(g))==1 and g[0].tag=='g': g=g[0]
    out={}
    for i,x in enumerate(g):
        if x.tag!='g': out.setdefault(('','','rest'),[]).append(int(x.get('id').rsplit('-s',1)[1])-1); continue
        el=x.get(K+'element') or ''
        key=(el,x.get(K+'position') or '',x.get(K+'number') or '1' if x.get(K+'part') else f'#{i}')
        out.setdefault(key,[]).extend(strokes(x))
    return out
vg={}
for k in ET.parse(next(RAW.glob('kanjivg*.xml'))).getroot():
    cp=k.get('id').split('_')[-1]
    if '-' not in cp: vg[chr(int(cp,16))]=k[0]
info={}; odd=[]
for c,k in kanji.items():
    n=next(r['value'] for r in KD[c]['radicals'] if r['type']=='classical'); g=vg[c]
    # Strokes of the radical: the part KanjiVG marks, when it is a shape of the radical KANJIDIC gives.
    marked=[x for t in ('tradit','general') for x in g.iter('g') if x.get(K+'radical')==t]
    mine=[x for x in marked if n in form.get(x.get(K+'element'),()) or n in form.get(x.get(K+'original'),())]
    first=mine[:1]
    if first and first[0].get(K+'part'): first=[x for x in mine if x.get(K+'element')==first[0].get(K+'element')]
    rs=sorted({s for x in first for s in strokes(x)}); shape=first[0].get(K+'element') if first else ''
    if n not in form.get(shape,()): shape=''   # KanjiVG names another part: 巨 is not a shape of 工
    if not rs: odd.append(c)
    ps=[]
    for (el,pos,_),ss in parts(g,c).items():
        theirs={hira(r) for r in on(el)}; sound=[] if set(ss)==set(rs) else [r for r in k['on'] if r in theirs]
        ps.append([el,pos if pos in PLACE else 'in' if pos else '',span(ss),sound[0] if sound else ''])
    if not 2<=len(ps)<=4: ps=[]
    info[c]=[n,shape,span(rs),ps]
count=Counter(v[0] for v in info.values())
print('kanji',len(info),'| avec morceaux',sum(bool(v[3]) for v in info.values()),'| radical non localisé',len(odd),''.join(odd[:80]))
print('avec indice de lecture',sum(any(p[3] for p in v[3]) for v in info.values()),'| radicaux utilisés',len(count))
print([(rad[n]['v'][:1] or rad[n]['c'],m) for n,m in count.most_common(40)])
# ---------- verbs
JM={}
for w in load(next(RAW.glob('x_jmdict-examples-eng/*.json')))['words']:
    for f in [x['text'] for x in w['kanji']+w['kana']]: JM.setdefault(f,[]).append(w)
READ=lambda e: {r['text'] for w in JM.get(e,[]) for r in w['kana'] if '*' in r['appliesToKanji'] or e in r['appliesToKanji']}
kana=lambda s: RUBY.sub(r'\2',s)
forms=[]
for l in lines('forms.txt'):
    if l[0]=='#': i,fr,jp,n,g=l[2:].split('|'); forms.append({'id':i,'fr':fr,'jp':jp,'l':int(n),'r':{},'e':[],**({'g':g} if g else {})}); continue
    k,v=l.split(': ',1); furigana(v); F=forms[-1]
    if k in '510': F['r'][k]=v
    elif k=='e': j,f=v.split('|'); F['e'].append({'j':j,'f':f,'a':tts(j,'FM'[len(F['e'])%2])})
    else: F[k]=v
verbs=[]
for l in lines('verbs.txt'):
    if l[0]=='#': continue
    j,g,fr,c,cf,no,n=l.split('|'); furigana(j,c,n); b=j[:-2] if len(j)>2 and j.endswith('する') else j   # 勉強する is listed under 勉強
    pos={p for w in JM[plain(b)] if any(r['text']==kana(b) for r in w['kana']) for s in w['sense'] for p in s['partOfSpeech']}
    want={'5':'v5','1':'v1','0':'vs' if j.endswith('する') else 'vk'}[g]; assert any(p.startswith(want) for p in pos),(j,pos)
    v={'j':j,'g':int(g),'fr':fr,'c':c,'cf':cf,'ca':tts(c)}
    if no: v['no']=no.split(); assert set(v['no'])<={f['id'] for f in forms}
    if n: v['n']=n
    verbs.append(v)
js="import{conjugate as c}from'./src/lib/verbs.ts';let s='';for await(const x of process.stdin)s+=x;const{v,f}=JSON.parse(s);console.log(JSON.stringify(v.map(x=>f.map(i=>c(x,i).join('')))))"
out=json.loads(subprocess.run(['node','--input-type=module','-e',js],cwd=ROOT,input=json.dumps({'v':verbs,'f':[f['id'] for f in forms]}),capture_output=True,text=True,check=True).stdout)
seen=0; clash=[]
for v,row in zip(verbs,out):
    b=v['j'][:-2] if len(v['j'])>2 and v['j'].endswith('する') else v['j']; one=len(READ(plain(b)))==1; v['a']=[]
    for f,x in zip(forms,row): v['a'].append('' if f['id'] in v.get('no',[]) else tts(plain(x) if one else kana(x)))
    # JMdict quotes each verb as it is written in real sentences: what looks like one of our forms must be one of them.
    base=plain(b); mine={plain(x) for x in row}|{kana(x) for x in row}
    for w in JM[base]:
        if not any(r['text']==kana(b) for r in w['kana']): continue
        for s in w['sense']:
            for e in s.get('examples',[]):
                if e['text'] in mine: seen+=1
                else: clash.append(e['text'])
print(len(verbs),'verbes,',len(forms),'formes |',seen,'formes confirmées par JMdict, autres :',Counter(clash).most_common(60))
# ---------- variants
pairs=[]; polite=[]; oral=[]; box=None
for l in lines('variants.txt'):
    if l[0]=='#': box={'pa':pairs,'re':polite,'or':oral}[l[2:4]]; continue
    x=l.split('|'); furigana(*x)
    box.append(x+[tts(x[0]),tts(x[2])] if box is pairs else x+[tts(x[2])] if box is oral else x)
used={r for r in count}
for n in used:   # each shape in use, the most frequent first, with its name and a voice
    rad[n]['s']=[[x,nm:=names[n].get(x,rad[n]['jp']).replace(', ',',').replace(',','、'),tts(nm)] for x,_ in Counter(v[1] for v in info.values() if v[0]==n and v[1]).most_common()]
guide={'rad':[rad[n] for n in sorted(used)],'kanji':info,'forms':forms,'verbs':verbs,'pairs':pairs,'polite':polite,'oral':oral}
(DATA/'guide.json').write_text(json.dumps(guide,ensure_ascii=False,separators=(',',':'))); J.write_text(json.dumps(jobs,ensure_ascii=False))
print('guide.json',(DATA/'guide.json').stat().st_size//1000,'ko, voix à créer',sum(not (ROOT/f'public/audio/{k}.mp3').exists() and k not in {a for _,s in jobs['mix'] for a,_ in s} for k in jobs['jobs']))
