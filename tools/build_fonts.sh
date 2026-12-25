#!/usr/bin/env bash
# Subset the fonts to the glyphs used by the content. Usage: build_fonts.sh <dir-with-ttf> <pyftsubset>
set -e; cd "$(dirname "$0")/.."
cat public/data/{core,kanji,exams,guide}.json > /dev/null
python - > "$1/glyphs.txt" <<'P'
import glob
s=set(''.join(open(f).read() for f in ['public/data/core.json','public/data/kanji.json','public/data/exams.json','public/data/guide.json']+glob.glob('src/**/*.ts*',recursive=True)))
print(''.join(sorted(c for c in s if ord(c)>0x2000))+'ー々〆※★①②③④、。「」')
P
for w in Medium Bold; do "$2" "$1/ZenKakuGothicNew-$w.ttf" --text-file="$1/glyphs.txt" --flavor=woff2 --layout-features='palt,vert' --output-file="public/fonts/zen-$w.woff2" & done
python3 tools/build_latin_fonts.py "$1"
wait; ls -la public/fonts
