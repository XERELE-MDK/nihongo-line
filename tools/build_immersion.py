"""Compile content/src/immersion.txt into public/data/immersion.json and add its voices to the audio job list.
Usage: python tools/build_immersion.py   then build_audio.py for the new voices.

# id|title|French title|seal kanji|JLPT level|speaker:voice F or M:name, with * on the part the learner plays|…
~scene in Japanese|its meaning
speaker|line|its meaning
?question|right answer|wrong|wrong
!words and expressions to keep, which must exist in core.json"""
import hashlib, json, re
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent; SRC=ROOT/'content/src/immersion.txt'
RUBY=re.compile(r'((?:[一-龯々〆ヶ])+)\[([^\]]+)\]'); KJ=re.compile(r'[一-龯々]')
plain=lambda s: RUBY.sub(r'\1',s)
def main():
    J=ROOT/'content/audio-jobs.json'; jobs=json.loads(J.read_text()); core=json.loads((ROOT/'public/data/core.json').read_text())
    def tts(text,voice='F',rate=-10,pitch=0):   # same key as build_content.py
        text=plain(text); k=hashlib.sha1(f'{voice}{rate}{pitch}{text}'.encode()).hexdigest()[:12]
        jobs['jobs'][k]={'t':text,'v':voice,'r':rate,'p':pitch}; return k
    keys={}   # what a scene keeps: an expression first, then a word of the lists
    for w in core['words']: keys.setdefault(w[1],'w:'+w[1]+'|'+w[2])
    for t in core['themes']:
        for p in t['p']: keys[plain(p['j'])]='e:'+plain(p['j'])
    S=[]; missing=[]
    for l in SRC.read_text().strip().split('\n'):
        if not l.strip(): continue
        if l[0]=='#':
            i,jp,fr,c,lv,*sp=l[2:].split('|'); rate={'5':-18,'4':-10,'3':-4}[lv]; who={}
            for n,x in enumerate(sp):
                a,v,name=x.split(':'); twin=any(w['v']==v for w in who.values())
                who[a]={'v':v,'n':name.rstrip('*'),'p':-14 if twin else 0}
                if name.endswith('*'): me=a
            S.append({'id':i,'jp':jp,'fr':fr,'c':c,'l':int(lv),'me':me,'who':{a:w['n'] for a,w in who.items()},'t':[],'q':[],'k':[]}); continue
        s=S[-1]
        if l[0]=='~': j,f=l[1:].split('|'); s['at']={'j':j,'f':f,'a':tts(j,'F',rate)}
        elif l[0]=='?':
            q,*o=l[1:].split('|'); assert len(o)==3 and len(set(o))==3,l
            s['q'].append({'j':q,'a':tts(q,'F',rate),'o':o})
        elif l[0]=='!':
            for x in l[1:].split('|'):
                k=keys.get(plain(x)); s['k'].append(k) if k else missing.append(s['id']+' '+x)
        else:
            a,j,f=l.split('|'); w=who[a]; s['t'].append({'w':a,'j':j,'f':f,'a':tts(j,w['v'],rate,w['p'])})
    bare=[x for s in S for x in (s['jp'],s['at']['j'],*s['who'].values(),*(t['j'] for t in s['t']),*(y for q in s['q'] for y in (q['j'],*q['o']))) if KJ.search(RUBY.sub('',x))]
    assert not bare,'kanji without furigana:\n'+'\n'.join(bare)
    assert not missing,'not in the lists:\n'+'\n'.join(missing)
    assert all(any(t['w']==s['me'] for t in s['t']) and len(s['q'])==3 for s in S)
    (ROOT/'public/data/immersion.json').write_text(json.dumps(S,ensure_ascii=False,separators=(',',':'))); J.write_text(json.dumps(jobs,ensure_ascii=False))
    print(len(S),'scenes',sum(len(s['t']) for s in S),'lines')
if __name__=='__main__': main()
