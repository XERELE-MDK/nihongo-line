"""Read content/src/kana-rules.txt: the reading rules of kana, with words, pairs to tell apart and spelling questions.
Called by build_content.py and build_expressions.py, which store the result in public/data/core.json.

# id|seal kanji|title|subtitle
> introduction
= sign|explanation, followed by its words
- word|romaji|meaning
~ word|romaji|meaning|other word|romaji|meaning
! thing to watch for
? romaji, meaning|right spelling|wrong|wrong"""
import re
from pathlib import Path
SRC=Path(__file__).resolve().parent.parent/'content/src/kana-rules.txt'
def rules(tts):
    word=lambda j,ro,fr: [j,ro,fr,tts(j,'F',-14)]
    R=[]
    text=re.sub(r' (?=[!?:»])|(?<=«) ','\u00a0',SRC.read_text()).replace("'",'’')   # French typography
    for l in text.strip().split('\n'):
        k,f=l[0],l[2:].split('|')
        if k=='#': i,c,t,s=f; R.append({'id':i,'c':c,'t':t,'s':s,'x':[],'r':[],'p':[],'n':[],'q':[]}); continue
        r=R[-1]
        if k=='>': r['x'].append(l[2:])
        elif k=='=': r['r'].append({'k':f[0],'x':f[1],'w':[]})
        elif k=='-': r['r'][-1]['w'].append(word(*f))
        elif k=='~': r['p'].append([word(*f[:3]),word(*f[3:])])
        elif k=='!': r['n'].append(l[2:])
        elif k=='?': assert len(set(f[1:]))==3,l; r['q'].append([f[0],tts(f[1],'F',-14),*f[1:]])
        else: raise SystemExit('unknown line: '+l)
    return R
