#!/usr/bin/env python3
"""Subset Nunito and Baloo 2 for the interface, adding the macron vowels romaji needs. Usage: build_latin_fonts.py <dir-with-ttf>"""
import sys, subprocess, tempfile, os
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
src = sys.argv[-1]; out = os.path.join(os.path.dirname(__file__), '../public/fonts')
U = 'U+0020-024F,U+2010-2026,U+2030,U+2039,U+203A,U+20AC,U+2212'

def add_macrons(f):
    cmap, gs = f.getBestCmap(), f.getGlyphSet()
    stem = lambda c: (lambda p: (gs[cmap[ord(c)]].draw(p), p.bounds)[1])(BoundsPen(gs))
    l = stem('ı'); th = round((l[2] - l[0]) * .84)   # not the l: Nunito's has a tail
    for base, code in zip('aeouAEIOU', (0x101, 0x113, 0x14D, 0x16B, 0x100, 0x112, 0x12A, 0x14C, 0x16A)):
        add(f, gs, cmap[ord(base)], code, th)
    add(f, gs, cmap[0x131], 0x12B, th)

def add(f, gs, base, code, th):
    if code in f.getBestCmap(): return
    p = BoundsPen(gs); gs[base].draw(p); x0, _, x1, y1 = p.bounds
    pen = TTGlyphPen(None); gs[base].draw(TransformPen(pen, (1, 0, 0, 1, 0, 0)))
    mid, half, y, r = (x0 + x1) / 2, max((x1 - x0) * .36, th * 1.3), y1 + th * .8, th / 2
    a, b = round(mid - half), round(mid + half); y = round(y); r = round(r)
    pen.moveTo((a + r, y + th)); pen.lineTo((b - r, y + th)); pen.qCurveTo((b, y + th), (b, y + r)); pen.qCurveTo((b, y), (b - r, y))
    pen.lineTo((a + r, y)); pen.qCurveTo((a, y), (a, y + r)); pen.qCurveTo((a, y + th), (a + r, y + th)); pen.closePath()
    name = 'uni%04X' % code; f.setGlyphOrder(f.getGlyphOrder() + [name])
    f['glyf'][name] = pen.glyph(); f['glyf'][name].recalcBounds(f['glyf'])
    f['hmtx'][name] = (f['hmtx'][base][0], f['glyf'][name].xMin)   # the left bearing is the glyph's own: a macron wider than its letter shifts otherwise
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap[code] = name

def main():
    for name, dst in [('Nunito-Regular', 'Nunito-Regular'), ('Nunito-Bold', 'Nunito-Bold'), ('Baloo2-Bold', 'Baloo2-Bold'), ('Baloo2ExtraBold-Regular', 'Baloo2-ExtraBold')]:
        f = TTFont(f'{src}/{name}.ttf'); add_macrons(f)
        with tempfile.TemporaryDirectory() as d:
            f.save(d + '/f.ttf')
            subprocess.run(['pyftsubset', d + '/f.ttf', '--unicodes=' + U, '--flavor=woff2', '--layout-features=kern,liga,tnum,mark', f'--output-file={out}/{dst}.woff2'], check=True)

if __name__ == '__main__': main()
