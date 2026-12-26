"""Synthesize every line listed in content/audio-jobs.json into public/audio. Resumable. Needs edge-tts and ffmpeg."""
import asyncio, json, shutil, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import edge_tts
ROOT=Path(__file__).resolve().parent.parent; A=ROOT/'public/audio'; C=ROOT/'content/audio-parts'; C.mkdir(exist_ok=True)
D=json.load(open(ROOT/'content/audio-jobs.json')); V={'F':'ja-JP-NanamiNeural','M':'ja-JP-KeitaNeural'}
parts={k for _,s in D['mix'] for k,_ in s}
def dest(k): return (C if k in parts else A)/f'{k}.mp3'
async def main():
    sem=asyncio.Semaphore(8); bad=[]; done=0; t0=time.time()
    todo=[(k,j) for k,j in D['jobs'].items() if not dest(k).exists()]
    async def one(k,j):
        nonlocal done
        async with sem:
            for a in range(4):
                try:
                    tmp=dest(k).with_suffix('.tmp')
                    await edge_tts.Communicate(j['t'],V[j['v']],rate=f"{j['r']:+d}%",pitch=f"{j['p']:+d}Hz").save(str(tmp))
                    assert tmp.stat().st_size>1500; tmp.rename(dest(k)); break
                except Exception as e:
                    await asyncio.sleep(1.5*(a+1))
            else: bad.append((k,j['t']))
            done+=1
            if done%200==0: print(done,'/',len(todo),round(time.time()-t0),'s',flush=True)
    await asyncio.gather(*(one(*x) for x in todo)); print('restants',len(bad),bad[:10])
asyncio.run(main())
def mix(x):
    n,seq=x; o=A/f'{n}.mp3'
    if o.exists() or any(not dest(k).exists() for k,_ in seq): return
    cmd=['ffmpeg','-v','error','-y']; f=''
    for i,(k,p) in enumerate(seq): cmd+=['-i',str(dest(k))]; f+=f'[{i}]apad=pad_dur={p/1000}[a{i}];'
    f+=''.join(f'[a{i}]' for i in range(len(seq)))+f'concat=n={len(seq)}:v=0:a=1'
    subprocess.run(cmd+['-filter_complex',f,'-ac','1','-b:a','48k',str(o)],check=True)
with ThreadPoolExecutor(3) as p: list(p.map(mix,D['mix']))
said=''.join(p.read_text() for p in (ROOT/'public/data').glob('*.json') if p.name!='audio.json')
alone={k for k in parts if f'"{k}"' in said}   # a piece of an exam dialogue that a scene also says by itself
for k in alone:
    if dest(k).exists() and not (A/f'{k}.mp3').exists(): shutil.copyfile(dest(k),A/f'{k}.mp3')
want={k for k in D['jobs'] if k not in parts}|{n for n,_ in D['mix']}|alone
have={p.stem for p in A.glob('*.mp3')}
# build_content.py starts the job list afresh: without build_guide.py after it, the voices of the verbs and radicals look unused.
lost=[k for k in have-want if k in said]
assert not lost,f'{len(lost)} voices still used but not in the job list: run build_guide.py and build_expressions.py first'
for k in have-want: (A/f'{k}.mp3').unlink()
(ROOT/'public/data/audio.json').write_text(json.dumps(sorted(have&want)))
print('fichiers',len(have&want),'manquants',len(want-have))
