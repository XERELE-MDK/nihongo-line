"""Kana to romaji, shared by the build scripts."""
import re
KJ=re.compile(r'[一-龯々]')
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
def romaji_of(e,r): return romaji(r, bool(KJ.search(e)) and e.endswith('う'))
