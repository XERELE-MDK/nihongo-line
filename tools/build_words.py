"""Compile the example sentences of the N5 and N4 words, and the extra word themes, into public/data/core.json and the audio job list.
Usage: python tools/build_words.py   then build_audio.py for the new voices. build_content.py calls it too.

n5-examples.txt, n4-examples.txt: word=sentence|meaning, with word/reading when two words are written alike.
word-themes.txt: # title|reading|French name|seal kanji|JLPT level|id   then   word|reading|meaning|sentence|meaning
In a sentence, ~ is the word and ^ the word without its last kana; other forms go between asterisks.
Common kanji get their furigana from the word list; the others are written 漢字[かんじ], or listed on a line that starts with @."""
import hashlib, json, re, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent; SRC=ROOT/'content/src'; sys.path.insert(0,str(ROOT/'tools'))
KJ='一-龯々'; RUN=re.compile(f'[{KJ}]+'); RUBY=re.compile(f'([{KJ}]+)\\[([^\\]]+)\\]')
plain=lambda s: RUBY.sub(r'\1',s).replace('*','')
def ruby(jp,kana):
    """お母さん, おかあさん -> お母[かあ]さん"""
    parts=re.findall(f'[{KJ}]+|[^{KJ}]+',jp)
    m=re.fullmatch(''.join('(.+?)' if RUN.match(p) else re.escape(p) for p in parts),kana); assert m,(jp,kana)
    g=iter(m.groups()); return ''.join(f'{p}[{next(g)}]' if RUN.match(p) else p for p in parts)
# What can follow the kanji of a verb, by its last kana: 書 is か before these only, and 出 is で or だ.
ENDS={'う':'わいうえおっ','く':'かきくけこい','ぐ':'がぎぐげごい','す':'さしすせそ','つ':'たちつてとっ','ぬ':'なにぬねのん','ぶ':'ばびぶべぼん','む':'まみむめもん','い':'いくかけそさす'}
def lexicon(words):
    L={}; loose={}
    for w in words:
        jp,kana,l=w[1],w[2],w[5]
        if l<4 or len(RUN.findall(jp))!=1: continue
        m=re.fullmatch(f'([^{KJ}]*)([{KJ}]+)([^{KJ}]*)',jp); pre,run,oku=m.groups(); r=kana[len(pre):len(kana)-len(oku)]
        forms=['']; sure=True
        if oku and re.search('[うくぐすつぬぶむるい]$',oku) and not pre:
            s,e=oku[:-1],oku[-1]; sure=False
            if e=='る': sure=bool(s); forms=[s] if s else list('るてたまなによられろりっ')
            else: forms=[s+x for x in ENDS[e]]
            if jp=='行く': forms=list('かきくけこっ')
            if jp=='行う': forms=list('わいうえお')
        elif oku: forms=[oku]
        if jp=='来る': L.update({(run,f):{x} for f,x in zip('るてたまな','くきききこ')}); continue
        for f in forms: (L if sure else loose).setdefault((run,f),set()).add(r)
    return {**loose,**L}   # 入れ is い as in 入れる, before being はい as in 入る
def french(s): return re.sub(r' ([?!:;»])','\u00a0\\1',s.replace("'",'’')).replace('« ','«\u00a0')
def build(words,tts):
    """Returns the examples by word id and the themes; adds the words of the themes that the list lacks."""
    L=lexicon(words); given={}; used={}; bad=[]
    def furigana(s,where):
        def one(m):
            run=m.group(); after=s[m.end():]
            if after.startswith('['): return run
            if run in given: used[run]=given[run]; return f'{run}[{given[run]}]'
            hits=sorted(((len(o),r) for (k,o),rs in L.items() if k==run and after.startswith(o) for r in rs),reverse=True)
            best={r for n,r in hits if n==hits[0][0]}
            if len(best)!=1: bad.append((where,run,sorted(best) or 'inconnu')); return run
            r=best.pop(); used[run+after[:hits[0][0]]]=r; return f'{run}[{r}]'
        out='';i=0
        for m in RUN.finditer(s): out+=s[i:m.start()]+one(m); i=m.end()
        return out+s[i:]
    n=[0]
    def sentence(s,jp,kana,where):
        full=ruby(jp,kana); assert sum(s.count(c) for c in '~^')==1 or s.count('*')==2,(where,'mot non marqué')
        s=furigana(s,where).replace('~',f'*{full}*'); n[0]+=1
        return re.sub(r'\^([ぁ-んー]*)',lambda m:f'*{full[:-1]}{m.group(1)}*',s)   # the mark covers the ending too
    voice=lambda s:tts(s,'FM'[n[0]%2],-15)
    ex={}; by={}
    for w in words: by.setdefault(w[1],[]).append(w)
    for l in (5,4):
        for line in (SRC/f'n{l}-examples.txt').read_text().strip().split('\n'):
            if line[0]=='@': given.update(x.split('=') for x in line[2:].split()); continue
            head,rest=line.split('=',1); jp,_,kana=head.partition('/')
            ws=[w for w in by.get(jp,[]) if w[5]==l and (not kana or w[2]==kana)]
            if not ws or len({w[2] for w in ws})>1: bad.append((line,'mot introuvable ou ambigu')); continue
            j,f=rest.split('|'); j=sentence(j,ws[0][1],ws[0][2],line); a=voice(j)
            for w in ws: assert w[0] not in ex,line; ex[w[0]]=[j,french(f),a]
    themes=[]; from romaji import romaji_of
    for line in (SRC/'word-themes.txt').read_text().strip().split('\n'):
        if line[0]=='#':
            jp,kana,fr,c,l,i=line[2:].split('|'); themes.append({'id':i,'jp':jp,'kana':kana,'fr':french(fr),'c':c,'l':int(l),'w':[]}); continue
        jp,kana,fr,j,f=line.split('|'); kana=kana or jp; t=themes[-1]
        w=next((w for w in by.get(jp,[]) if w[2]==kana),None)
        if not w:
            w=[len(words),jp,kana,romaji_of(jp,kana),french(fr),t['l'],tts(jp if RUN.search(jp) else kana),0,1]; words.append(w); by.setdefault(jp,[]).append(w)
        assert w[0] not in t['w'],line
        t['w'].append(w[0]); j=sentence(j,jp,kana,line)
        if w[0] not in ex: ex[w[0]]=[j,french(f),voice(j)]
    assert not bad,'\n'.join(map(str,bad))
    return ex,themes,used
def reuse(ex,words,sentences):
    """Words without a sentence of their own take one of the grammar points or of the expressions, the shortest first."""
    left=[]
    for w in words:
        if w[5]<4 or w[0] in ex: continue
        full=ruby(w[1],w[2]); inf=RUN.search(w[1]) and re.search('[うくぐすつぬぶむるい]$',w[1])
        p=full[:-1] if inf else full; found=[]
        for j,f,a in sentences:
            s=j.replace('*','')
            if RUN.search(p): i=s.find(p); ok=i>=0 and (i==0 or not RUN.match(s[i-1]))
            else: m=re.search(r'(?:^|(?<=[ 。、]))'+re.escape(p)+r'(?=[ 。、？！]|[はがをにでもの]|$)',s); ok=bool(m); i=m.start() if m else 0
            if ok: found.append((abs(len(plain(s))-9),s[:i]+'*'+p+'*'+s[i+len(p):],f,a))
        if found: _,j,f,a=min(found); ex[w[0]]=[j,french(f),a]
        else: left.append(w)
    return left
def sentences_of(core): return [(e['j'],e['f'],e['a']) for g in core['grammar'] for e in g['e']]+[(p['j'],p['f'],p['a']) for t in core['themes'] for p in t['p']]
def apply(core,tts):
    core['words']=[w for w in core['words'] if len(w)<9]   # without the words this script added before
    ex,themes,used=build(core['words'],tts); left=reuse(ex,core['words'],sentences_of(core))
    core['ex']={str(k):ex[k] for k in sorted(ex)}; core['decks']=themes
    print('phrases',len(ex),'thèmes de mots',len(themes),'mots ajoutés',sum(len(w)>8 for w in core['words']),'sans phrase',[w[1] for w in left]); return used
if __name__=='__main__':
    J=ROOT/'content/audio-jobs.json'; C=ROOT/'public/data/core.json'; jobs=json.loads(J.read_text()); core=json.loads(C.read_text())
    def tts(text,voice='F',rate=-10,pitch=0):   # same key as build_content.py
        text=plain(text).replace(' ',''); k=hashlib.sha1(f'{voice}{rate}{pitch}{text}'.encode()).hexdigest()[:12]
        jobs['jobs'][k]={'t':text,'v':voice,'r':rate,'p':pitch}; return k
    used=apply(core,tts)
    if '-v' in sys.argv: print(' '.join(f'{k}={v}' for k,v in sorted(used.items())))
    C.write_text(json.dumps(core,ensure_ascii=False,separators=(',',':'))); J.write_text(json.dumps(jobs,ensure_ascii=False))
