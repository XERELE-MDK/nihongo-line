"""Compile content/src + open dictionaries into public/data/*.json and an audio job list.
Usage: python tools/build_content.py <raw-dir>   (raw-dir: see README, "Rebuilding the content")"""
import csv, json, re, sys, hashlib, random, xml.etree.ElementTree as ET
from pathlib import Path
RAW=Path(sys.argv[1]); ROOT=Path(__file__).resolve().parent.parent
SRC=ROOT/'content/src'; OUT=ROOT/'public/data'; random.seed(7)
KJ=re.compile(r'[一-龯々]'); RUBY=re.compile(r'((?:[一-龯々〆ヶ]|か(?=月\[))+)\[([^\]]+)\]')
warn=[]
# ---------- romaji
B=dict(zip('あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゔぁぃぅぇぉ',
 'a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa o n ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po vu a i u e o'.split()))
def hira(s): return ''.join(chr(ord(c)-96) if 'ァ'<=c<='ヶ' else c for c in s)
def romaji(s, verb=False):
    s=hira(s); o=''; i=0
    while i<len(s):
        c=s[i]; n=s[i+1:i+2]
        if c=='っ':
            t=romaji(s[i+1:i+3])[:1]; o+= 't' if s[i+1:i+2]=='ち' else t; i+=1; continue
        if c=='ー': o+= '\u0304' if o and o[-1] in 'aiueo' else ''; i+=1; continue
        if n and n in 'ゃゅょ' and c in B:
            b=B[c]; v={'ゃ':'a','ゅ':'u','ょ':'o'}[n]
            o+= (b[:-1]+v) if b in('shi','chi','ji') else b[:-1]+'y'+v; i+=2; continue
        if n and n in 'ぁぃぅぇぉ' and c in B:
            o+= B[c][:-1]+('w' if c=='う' else '')+B[n]; i+=2; continue
        if c=='ん' and n and n in 'あいうえおやゆよ': o+="n'"; i+=1; continue
        o+=B.get(c,c); i+=1
    tail=''
    if verb and s.endswith('う'): o,tail=o[:-1],'u'
    o=o.replace('ou','ō').replace('oo','ō').replace('uu','ū')+tail
    import unicodedata; return unicodedata.normalize('NFC',o)
def rom(e,r): return romaji(r, bool(KJ.search(e)) and e.endswith('う'))
def plain(s): return RUBY.sub(r'\1',s)
def kana_of(s): return RUBY.sub(r'\2',s)
# ---------- audio
jobs={}
def tts(text,voice='F',rate=-10,pitch=0):
    text=plain(text).replace(' ','').replace('*','')
    k=hashlib.sha1(f'{voice}{rate}{pitch}{text}'.encode()).hexdigest()[:12]
    jobs[k]={'t':text,'v':voice,'r':rate,'p':pitch}; return k
# ---------- dictionaries
FR={}
for w in json.load(open(next(RAW.glob('x_jmdict-fre/*.json'))))['words']:
    g=[', '.join(x['text'] for x in s['gloss'][:2]) for s in w['sense'] if s['gloss']][:2]
    for r in w['kana']:
        for k in [k['text'] for k in w['kanji']]+[r['text']]: FR.setdefault((k,r['text']),' ; '.join(g))
READ={}
for w in json.load(open(next(RAW.glob('x_jmdict-examples-eng/*.json'))))['words']:
    for k in w['kanji']:
        for r in w['kana']:
            if '*' in r['appliesToKanji'] or k['text'] in r['appliesToKanji']: READ.setdefault(k['text'],set()).add(r['text'])
KD=json.load(open(RAW/'kanji.json'))
FIX={'楽む':'楽しむ','終る':'終わる','曲る':'曲がる','真中':'真ん中','御飯':'ご飯','朝御飯':'朝ご飯','昼御飯':'昼ご飯','晩御飯':'晩ご飯','落す':'落とす','ラジオカセ':'ラジカセ'}
def clean(e,r):
    e=re.sub(r'[(（].*?[)）]','',e); r=re.sub(r'[(（].*?[)）]','',r)
    e=re.split(r'[;；、/]',e)[0].strip().strip('～'); r=re.split(r'[;；、/]',r)[0].strip().strip('～')
    if r.endswith('する') and not e.endswith('する') and len(r)>2: r=r[:-2]
    e=FIX.get(e,e)
    if e=='お金持ち': r='おかねもち'
    if e=='ラジカセ': r=e
    if e=='いただく': r=e
    return e,(r or e)
rows={}; seen=set()
for n in (5,4,3,2,1):
    rows[n]=[]
    for x in csv.DictReader(open(RAW/f'n{n}.csv')):
        k=(x['expression'],x['reading'])
        if k in seen: continue
        seen.add(k); rows[n].append((*k,x['meaning']))
words=[]; lines={}
def add(n,e,r,fr,en=0):
    a=None
    if n>=3: a=tts(e if KJ.search(e) and len(READ.get(e,()))==1 else r)
    words.append([len(words),e,r,rom(e,r),fr,n,a or '',en]); return len(words)-1
for n in (5,4):
    st=[]
    for l in open(SRC/f'n{n}-words.txt').read().strip().split('\n'):
        jp,kana,fr,items=l.split('|'); ids=[]
        for it in items.split(';'):
            k,v=it.split('=',1)
            if v=='NON': continue
            e,r=clean(*rows[n][int(k)][:2]); 
            if any(words[i][1]==e and words[i][2]==r for i in ids): continue
            ids.append(add(n,e,r,v))
        st.append({'jp':jp,'kana':kana,'ro':romaji(kana).capitalize(),'fr':fr,'w':ids})
    lines[n]=st
known={(w[1],w[2]) for w in words}
def fq(e):
    f=[KD[c]['freq'] or 3000 for c in e if c in KD]; return max(f) if f else 1200
for n in (3,2,1):
    L=[]
    for e,r,m in rows[n]:
        if '～' in e: continue
        e,r=clean(e,r)
        if (e,r) in known or not e: continue
        known.add((e,r)); f=FR.get((e,r)); L.append((fq(e),e,r,f or m,0 if f else 1))
    L.sort(key=lambda x:x[0]); st=[]
    for i in range(0,len(L),20):
        ch=L[i:i+20]
        if len(ch)<8 and st: st[-1]['w']+=[add(n,*c[1:]) for c in ch]; break
        h=next((c for c in ch if KJ.search(c[1]) and len(c[1])<=3 and not c[4]),ch[0])
        st.append({'jp':h[1],'kana':h[2],'ro':rom(h[1],h[2]).capitalize(),'fr':re.split('[,;(]',h[3])[0].strip().capitalize(),'w':[add(n,*c[1:]) for c in ch]})
    lines[n]=st
# ---------- kanji
MF={}
for c in json.load(open(next(RAW.glob('x_kanjidic2-all/*.json'))))['characters']:
    rm=c.get('readingMeaning')
    if rm: MF[c['literal']]=[m['value'] for g in rm['groups'] for m in g['meanings'] if m['lang']=='fr'][:3]
V={}
for k in ET.parse(next(RAW.glob('kanjivg*.xml'))).getroot():
    cp=k.get('id').split('_')[-1]
    if '-' in cp: continue
    V[chr(int(cp,16))]=[re.sub(r'(\.\d)\d+',r'\1',p.get('d')) for p in k.iter('path')]
kanji={}
for n in (5,4,3,2,1):
    ks=[c for c in KD if KD[c]['jlpt_new']==n and c in V]; ks.sort(key=lambda c:KD[c]['freq'] or 9999)
    S=lines[n]
    for s in S: s['k']=[]
    cap=-(-len(ks)//len(S))+1; left=[]
    for c in ks:
        d=KD[c]; fr=MF.get(c)
        kanji[c]={'l':n,'on':d['readings_on'][:3],'kun':d['readings_kun'][:4],'fr':', '.join(fr or d['meanings'][:3]),'s':V[c]}
        if not fr: kanji[c]['en']=1
        for s in S:
            if len(s['k'])<cap and any(c in words[i][1] for i in s['w']): s['k'].append(c); break
        else: left.append(c)
    for c in left: min(S,key=lambda s:len(s['k']))['k'].append(c)
ex={}
for w in words:
    for c in set(w[1]):
        if c in kanji and len(ex.setdefault(c,[]))<6: ex[c].append(w[0])
for c in kanji: kanji[c]['w']=ex.get(c,[])
# ---------- kana line
HR=[('あ行','あいうえお'),('か行','かきくけこ'),('さ行','さしすせそ'),('た行','たちつてと'),('な行','なにぬねの'),('は行','はひふへほ'),('ま行','まみむめも'),('や行・ら行','やゆよらりるれろ'),('わ行・ん','わをん'),('濁音 1','がぎぐげござじずぜぞ'),('濁音 2','だぢづでどばびぶべぼぱぴぷぺぽ'),
 ('拗音',['きゃ','きゅ','きょ','しゃ','しゅ','しょ','ちゃ','ちゅ','ちょ','にゃ','にゅ','にょ','ひゃ','ひゅ','ひょ','りゃ','りゅ','りょ'])]
FRK=['Les voyelles','La série K','La série S','La série T','La série N','La série H','La série M','Y et R','W et N','Sons voilés G et Z','Sons voilés D, B et P','Sons composés']
# Words for the kana the vocabulary has no simple word for. Sounds that no everyday word uses have none.
KW={w.split('=')[0]:w.split('=')[1:] for w in '''にゃ=こんにゃく=konnyaku, une gelée|びゃ=さんびゃく=trois cents|ぴゃ=ろっぴゃく=six cents|ヌ=ヌードル=nouilles|ゾ=ゾーン=zone|モ=メモ=note|ヤ=タイヤ=pneu|ダ=ダンス=danse|ピ=ピアノ=piano
ニャ=ニャー=miaou|ニョ=ニョッキ=gnocchi|ヒュ=ヒューズ=fusible|リュ=リュック=sac à dos|リョ=マトリョーシカ=poupée russe|シュ=シュークリーム=chou à la crème
ギュ=フィギュア=figurine|ギョ=ギョーザ=raviolis gyōza|ジュ=ジュース=jus, boisson sucrée|ジョ=ジョギング=jogging|ピョ=ピョンヤン=Pyongyang|ミャ=ミャンマー=Birmanie
フェ=カフェ=café (le lieu)|トゥ=タトゥー=tatouage|ドゥ=ヒンドゥー=hindou|ウィ=ハロウィン=Halloween|ウェ=ウェブサイト=site web|ウォ=ウォーキング=marche à pied|シェ=シェフ=chef cuisinier|ジェ=ジェスチャー=geste|チェ=チェック=vérification|デュ=デュエット=duo
ヴ=イヴ=veille de Noël|ヴァ=ヴァイオリン=violon|ヴィ=ヴィーガン=végan|ヴェ=ヴェール=voile'''.replace('\n','|').split('|')}
kana=[]; KS=[]
def station(script,jp,cs,fr):
    ids=[]
    for c in cs:
        t=''.join(chr(ord(x)+96) for x in c) if script else c
        ids.append(len(kana)); kana.append([t,romaji(c) if c!='を' else 'o (wo)',tts(t if jp[0]=='外' else c),[V[x] for x in t if x in V]])
        if t in KW: x,m=KW[t]; assert t in x; kana[-1].append([x,romaji(x),m,tts(x)])
    KS.append({'jp':('カタカナ' if script else 'ひらがな'),'kana':jp,'ro':'Katakana' if script else 'Hiragana','fr':fr,'c':ids})
for script in (0,1):
    for (jp,cs),fr in zip(HR,FRK): station(script,jp,cs,fr)
# Progress is stored by position: new stations only ever go after these.
for script in (0,1): station(script,'拗音 2',[a+b for a in 'ぎじびぴみ' for b in 'ゃゅょ'],'Sons composés voilés et M')
station(1,'外来音 1',['ふぁ','ふぃ','ふぇ','ふぉ','てぃ','でぃ','とぅ','どぅ'],'Sons étrangers F, T et D')
station(1,'外来音 2',['うぃ','うぇ','うぉ','しぇ','じぇ','ちぇ','でゅ','ゔ','ゔぁ','ゔぃ','ゔぇ'],'Sons étrangers W, CH et V')
# ---------- grammar
def check(s,where):
    if KJ.search(RUBY.sub('',s)): warn.append((where,s))
grammar=[]
EXTRA={'よ, ね, よね':('よね','よね','Le petit mot de la fin'),'たり…たり':('例','れい','Citer des exemples'),'始める, 続ける, 終わる':('始終','しじゅう','Du début à la fin')}
for n in (5,4):
    cur=None; gs=[]
    for l in open(SRC/f'n{n}-grammar.txt').read().strip().split('\n'):
        if l.startswith('# '):
            t,p,x=l[2:].split('|'); cur={'id':f'g{n}{len(gs):02d}','l':n,'t':t,'p':p,'x':x,'e':[]}; gs.append(cur)
        else:
            jp,fr,ds=l.split('|'); ans=re.search(r'\*(.+?)\*',jp).group(1); ds=[d.strip() for d in ds.split(',')]
            check(jp,l); [check(d,l) for d in ds]
            if len(set(ds+[ans]))!=4: warn.append(('distracteurs',l))
            v='FM'[len(cur['e'])%2]
            cur['e'].append({'j':jp,'f':fr,'d':ds,'a':tts(jp,v,-20 if n==5 else -12)})
    for i,g in enumerate(gs):
        # Past the last station of words, a point gets a station of its own: the others keep their place, and progress with them.
        if i==len(lines[n]): h=EXTRA[g['t']]; lines[n].append({'jp':h[0],'kana':h[1],'ro':romaji(h[1]).capitalize(),'fr':h[2],'w':[],'k':[]})
        lines[n][i]['g']=[g['id']]
    for s in lines[n][len(gs):]: s['g']=[]
    grammar+=gs
# ---------- expressions
from build_expressions import themes as read_themes
themes=read_themes(tts)
from build_kana_rules import rules as read_rules
rules=read_rules(tts)
# ---------- exams
mix=[]
SIM=['日目白百自','人入八','大太犬天','木本休体','土士王上','千干午牛','見貝員買','話語読詩','聞間問開閉','会合今','待持時特','東車乗','右石古左','母毎海','学字','名各夕','書事','来米','雨電雪','先生','水氷永','食飲飯館','新親','安女姉妹','少小','友反','早朝','国図園','外多','男町田','行待','高京','川州','長髪','前後','駅験','近遠送','兄弟','父母','手毛','足走起','思悪','火災','山出','力刀','銀鉄','作昨','度広店','明朝','赤青黒','春夏秋冬','着差','写号','肉内','週道','薬楽','野里','病院','歌','何同']
simm={}
for g in SIM:
    for c in g: simm.setdefault(c,[]).extend(x for x in g if x!=c)
DA=dict(zip('かきくけこさしすせそたちつてとはひふへほ','がぎぐげござじずぜぞだぢづでどばびぶべぼ')); UD={v:k for k,v in DA.items()}
def wrong_readings(r):
    c=set()
    for i,ch in enumerate(r):
        if ch in DA and i: c.add(r[:i]+DA[ch]+r[i+1:])
        if ch in UD: c.add(r[:i]+UD[ch]+r[i+1:])
        if ch=='う' and i: c.add(r[:i]+r[i+1:])
        if ch=='っ': c.add(r[:i]+r[i+1:]); c.add(r[:i]+'つ'+r[i+1:])
        if ch in 'ゃゅょ': c.add(r[:i]+{'ゃ':'ゅ','ゅ':'ょ','ょ':'ゅ'}[ch]+r[i+1:])
        if ch in 'こそとのほもよろごぞどゅょ' and r[i+1:i+2] not in('う','ゃ','ゅ','ょ','っ','ん','お'): c.add(r[:i+1]+'う'+r[i+1:])
        if i+1<len(r) and r[i+1] in 'たてとかきくこさしす' and ch not in 'っん': c.add(r[:i+1]+'っ'+r[i+1:])
    return [x for x in c if x and x!=r and x[0] not in 'っんゃゅょう' or x[:1]=='う' and r[0]=='う' and x!=r]
exams={}
sents={5:[],4:[]}
for g in grammar:
    for e in g['e']: sents[g['l']].append((e['j'].replace('*',''),e['f']))
for n in (5,4):
    E={k:[] for k in('yomi','kaki','context','synonym','usage','star','cloze','read-short','read-mid','read-info','task','point','say','quick')}
    ok=lambda t:all(KD.get(c,{}).get('jlpt_new') and KD[c]['jlpt_new']>=n for c in t if c!='々')
    uy=set(); uk=set()
    for s,f in sents[n]:
        for m in RUBY.finditer(s):
            t,r=m.groups()
            if not ok(t) or (n==4 and all(KD[c]['jlpt_new']==5 for c in t if c!='々')): continue
            okuri=re.match(r'[ぁ-ん]*',s[m.end():]).group()
            hd=s[:m.start()]; tl=s[m.end():]
            wr=[x for x in wrong_readings(r) if x not in READ.get(t,())]; random.shuffle(wr); wr.sort(key=lambda x:'っ' in x and 'っ' not in r)
            wr=wr[:2]; pool=[w[2] for w in words if w[5]>=4 and len(w[2])==len(r)+(len(okuri) and 0) and w[2]!=r and KJ.search(w[1]) and w[2] not in READ.get(t,())]
            while len(wr)<3 and not okuri[:1].strip('のはがをにでともへやだじ'):
                z=random.choice(pool)
                if z not in wr: wr.append(z)
            if len(wr)>=3 and t not in uy:
                E['yomi'].append({'q':hd+'<u>'+t+'</u>'+tl,'o':[r]+wr[:3],'f':f,'x':f'{t}[{r}]'}); uy.add(t)
            al=[]
            for i,c in enumerate(t):
                for z in simm.get(c,[]): al.append(t[:i]+z+t[i+1:])
            if len(t)==2:
                al.append(t[::-1])
            al=[a for a in dict.fromkeys(al) if a!=t and len(set(a))==len(a) and r not in READ.get(a,())]
            if len(al)>=3 and t not in uk:
                random.shuffle(al); E['kaki'].append({'q':hd+'<u>'+r+'</u>'+tl,'o':[t]+al[:3],'f':f,'x':f'{t}[{r}]'}); uk.add(t)
    sec=None; txt=open(SRC/f'n{n}-exam.txt').read().strip().split('\n'); cur=None
    def opts(s):
        o=s.split(';'); assert o[0][0]=='*' and len(o)==4,s; return [o[0][1:]]+o[1:]
    for l in txt:
        if '\\n' in l: l=l.replace('\\n','\n')
        if not l.startswith('T '): check(l.split('|')[0] if sec in('context','synonym','usage','star') else re.sub(r'\|[^|]*$','',l) if l[0]=='?' else l.split('|')[0],l[:60])
        if l[0]=='@':
            h=l[1:].split(' ',1); sec=h[0]; cur=None
            if len(h)>1 and h[1].strip():
                t,f=h[1].split('|'); cur={'t':t,'f':f,'j':'','q':[]}; E[sec].append(cur)
            elif sec in('task','point','say','quick'): cur={'n':'','d':[],'o':[],'c':0,'f':''}; E[sec].append(cur)
        elif sec in('context','synonym','usage'):
            q,o,f=l.split('|'); E[sec].append({'q':q,'o':opts(o),'f':f}); [check(x,l[:40]) for x in opts(o)]
        elif sec=='star':
            p=l.split('|'); assert len(p)==7,l; E[sec].append({'p':p[:6],'f':p[6]})
        elif sec=='cloze':
            if l[0]=='*': cur['q'].append({'o':opts(l)})
            else: cur['j']+=l
        elif sec.startswith('read'):
            if l[0]=='?': q,o,f=l[2:].split('|'); cur['q'].append({'q':q,'o':opts(o),'f':f})
            else: cur['j']+=('\n' if cur['j'] else '')+l
        else:
            a,b=l[0],l[2:]
            if a=='N': cur['n']=b
            elif a in 'MF': cur['d'].append([a,b])
            elif a in '-*':
                if a=='*': cur['c']=len(cur['o'])
                cur['o'].append(b)
            elif a=='T': cur['f']=b
    rate=-18 if n==5 else -10
    for k in('task','point','say','quick'):
        for i,x in enumerate(E[k]):
            seq=[]; N=lambda t:seq.append([tts(t,'F',rate,-14),700])
            if x['n']: N(x['n'])
            for v,t in x['d']: seq.append([tts(t,v,rate),450])
            if k in('task','point'): N(re.findall(r'[^。]+。',x['n'])[-1])
            else:
                v='F' if (x['d'] and x['d'][0][0]=='M') else 'M'
                for z,o in enumerate(x['o']): seq.append([tts('一二三'[z]+'。','F',rate,-14),150]); seq.append([tts(o,v,rate),600])
            x['a']=f'x{n}{k}{i}'; mix.append([x['a'],seq])
    exams[n]=E
    print(n,{k:len(v) for k,v in E.items()})
# ---------- write
def dump(name,o): (OUT/name).write_text(json.dumps(o,ensure_ascii=False,separators=(',',':')))
dump('core.json',{'words':words,'kana':kana,'grammar':grammar,'themes':themes,'rules':rules,'lines':{'K':KS,**{f'N{n}':lines[n] for n in lines}}})
dump('kanji.json',kanji); dump('exams.json',{f'N{n}':exams[n] for n in exams})
(ROOT/'content/audio-jobs.json').write_text(json.dumps({'jobs':jobs,'mix':mix},ensure_ascii=False))
print('mots',len(words),'fallback EN',sum(w[7] for w in words),'kanji',len(kanji),'kanji EN',sum('en' in k for k in kanji.values()),'audio',len(jobs),'mix',len(mix))
print('stations',{k:len(v) for k,v in lines.items()})
print('AVERTISSEMENTS',len(warn)); [print(w) for w in warn[:40]]
print([ (w[1],w[3]) for w in words[:12]],[k[1] for k in kana[:30]])
for q in exams[5]['yomi'][:6]+exams[5]['kaki'][:6]+exams[4]['kaki'][:4]: print(q['q'],q['o'])
