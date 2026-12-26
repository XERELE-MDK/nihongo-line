#!/usr/bin/env bash
# Subset the fonts to the glyphs used by the content: woff2 for the web app, ttf for the mobile app.
# Usage: build_fonts.sh <dir-with-ttf> <pyftsubset>
set -e; cd "$(dirname "$0")/.."; mkdir -p mobile/fonts
python3 - > "$1/glyphs.txt" <<'P'
import glob
files=[f for f in glob.glob('public/data/*.json') if not f.endswith('audio.json')]+glob.glob('src/**/*.ts*',recursive=True)+glob.glob('mobile/lib/**/*.dart',recursive=True)
s=set(''.join(open(f).read() for f in files))
print(''.join(sorted(c for c in s if ord(c)>0x2000))+'ー々〆※★①②③④、。「」')
P
for w in Medium Bold; do
  sub() { "$2" "$1/ZenKakuGothicNew-$w.ttf" --text-file="$1/glyphs.txt" --layout-features='palt,vert' "${@:3}"; }
  sub "$1" "$2" --flavor=woff2 --output-file="public/fonts/zen-$w.woff2" &
  sub "$1" "$2" --output-file="mobile/fonts/zen-$w.ttf" &
done
# The Latin fonts depend on no content: rebuilt only when their originals are at hand.
if ls "$1"/Nunito*.ttf >/dev/null 2>&1; then python3 tools/build_latin_fonts.py "$1"; fi
# Flutter reads no woff2: the same Latin fonts, unpacked.
python3 - <<'P'
from fontTools.ttLib import TTFont
for n in ('Baloo2-Bold','Baloo2-ExtraBold','Nunito-Regular','Nunito-Bold'):
    f=TTFont(f'public/fonts/{n}.woff2'); f.flavor=None; f.save(f'mobile/fonts/{n}.ttf')
P
wait; ls -la public/fonts mobile/fonts
