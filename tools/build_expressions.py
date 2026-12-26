"""Compile content/src/expressions.txt and kana-rules.txt into public/data/core.json and the audio job list, without the raw dictionaries.
Usage: python tools/build_expressions.py   then build_audio.py for the new voices.

# title|French name|id|seal kanji|JLPT level
Japanese|romaji|meaning|register: F casual, P polite, T very polite, N any|situation|note|usual reply=meaning"""
import hashlib, json, re
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent; SRC=ROOT/'content/src/expressions.txt'
RUBY=re.compile(r'((?:[一-龯々〆ヶ])+)\[([^\]]+)\]'); KJ=re.compile(r'[一-龯々]')
plain=lambda s: RUBY.sub(r'\1',s)
def themes(tts):
    T=[]
    for l in SRC.read_text().strip().split('\n'):
        if l[0]=='#':
            jp,fr,i,c,n=l[2:].split('|'); T.append({'id':i,'jp':jp,'fr':fr,'c':c,'l':int(n),'p':[]}); continue
        jp,ro,fr,pol,sit,note,rep=l.split('|'); P=T[-1]['p']; assert pol in 'FPTN',l
        x={'j':jp,'r':ro,'f':fr,'pol':pol,'sit':sit,'a':tts(jp,'FM'[len(P)%2],-8)}
        if note: x['n']=note
        if rep: x['rep']=rep.split('=')
        P.append(x)
    # Expressions quoted in a situation or a note get the furigana of their own card.
    known=sorted({(plain(p['j']).strip('。？！'),p['j'].strip('。？！')) for t in T for p in t['p'] if KJ.search(p['j'])},key=lambda x:-len(x[0]))
    for t in T:
        for p in t['p']:
            for k in ('sit','n'):
                s=p.get(k)
                for a,b in known:
                    if s and a in s: s=s.replace(a,b); break
                if s: p[k]=s
    bare=[s for t in T for p in t['p'] for s in (p['j'],p['sit'],p.get('n',''),*p.get('rep',[])) if KJ.search(RUBY.sub('',s))]
    assert not bare,'kanji without furigana:\n'+'\n'.join(bare)
    return T
def main():
    J=ROOT/'content/audio-jobs.json'; C=ROOT/'public/data/core.json'; jobs=json.loads(J.read_text()); core=json.loads(C.read_text())
    def tts(text,voice='F',rate=-10,pitch=0):   # same key as build_content.py
        text=plain(text).replace(' ','').replace('*',''); k=hashlib.sha1(f'{voice}{rate}{pitch}{text}'.encode()).hexdigest()[:12]
        jobs['jobs'][k]={'t':text,'v':voice,'r':rate,'p':pitch}; return k
    from build_kana_rules import rules
    core['themes']=themes(tts); core['rules']=rules(tts)
    C.write_text(json.dumps(core,ensure_ascii=False,separators=(',',':'))); J.write_text(json.dumps(jobs,ensure_ascii=False))
    print(len(core['themes']),'themes',sum(len(t['p']) for t in core['themes']),'expressions')
if __name__=='__main__': main()
