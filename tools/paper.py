"""Draws the torn paper, the page backgrounds and the home screen art as SVG. Writes src/styles/look-bold-art.css and src/ui/home-art.js."""
import math, random, base64
INK, CREAM, GOLD, BLUE, PURP = '#17120f', '#f7e7c6', '#f2a71b', '#3d9fd6', '#a983dd'
ORANGE, TEAL, PINK, WOOD, BRASS = '#f05a28', '#12766f', '#f7b0bf', '#3b2118', '#c08f45'
HOMETEAL = '#1f9288'
CORE, CORE2 = '#fff9ec', '#e6d6b8'


def noise(n, rnd, octaves, falloff=.55):
    out = [0.0] * n
    amp = 1.0
    for step in octaves:
        k = [rnd.uniform(-1, 1) for _ in range(n // step + 3)]
        for i in range(n):
            a, t = divmod(i, step)
            t /= step
            t = t * t * (3 - 2 * t) if step > 3 else t
            out[i] += amp * (k[a] * (1 - t) + k[a + 1] * t)
        amp *= falloff
    return out


def tear(w, y, seed, amp=5, core=6, dx=1.6, slope=0):
    """Paper edge and the ragged white core that shows below it: two lists of points."""
    r = random.Random(seed)
    n = int(w / dx) + 2
    big, small, wid = noise(n, r, [70, 26, 9]), noise(n, r, [5, 2, 1], .7), noise(n, r, [34, 13, 5], .7)
    fuzz = noise(n, r, [3, 1], .8)
    a, b = [], []
    for i in range(n):
        x = i * dx
        ya = y + slope * (x / w - .5) + amp * big[i] + 1.0 * small[i]
        wd = max(.8, core * (.62 + .75 * wid[i])) + .7 * fuzz[i]
        a.append((x, ya))
        b.append((x, ya + max(.5, wd)))
    # square ends, so that a mirrored copy joins without a gap; the sheet ends past its core, so no core shows at the join
    return tuple([(-e, p[0][1])] + p + [(w + e, p[-1][1])] for p, e in ((a, 7), (b, 3)))


def pts(p):
    return 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p)


def torn(w, y, seed, fill, top=-5, amp=5, core=6, slope=0, up=False, h=None, shadow=.22):
    """A sheet torn along its lower edge (or its upper edge with up=True), over whatever is already drawn."""
    if up:
        a, b = tear(w, 0, seed, amp, core, slope=slope)
        a, b = [(x, y - v) for x, v in a], [(x, y - v) for x, v in b]
        end = h + 5
    else:
        a, b = tear(w, y, seed, amp, core, slope=slope)
        end = top
    close, over = (f'L{w + e} {end}L{-e} {end}z' for e in (3, 7))
    r = random.Random(seed + 1)
    mid = [(x, v + (bv - v) * (.35 + .3 * r.random())) for (_, v), (x, bv) in zip(a, b)]
    sh = 3
    fib = ''
    for x, v in b[::3]:
        if r.random() < .55:
            fib += f'M{x:.1f} {v - (0 if not up else 0):.1f}l{r.uniform(-2.5, 2.5):.1f} {r.uniform(.8, 2.6) * (-1 if up else 1):.1f}'
    s = f'<path d="M{pts([(x, v + sh) for x, v in b])}{close}" fill="#000" opacity="{shadow}"/>' if not up else f'<path d="M{pts([(x, v - 2) for x, v in b])}{close}" fill="#000" opacity="{shadow * .8}"/>'
    return (s + f'<path d="M{pts(b)}{close}" fill="{CORE}"/><path d="{fib}" stroke="{CORE}" stroke-width=".7" fill="none"/>'
            f'<path d="M{pts(mid)}{close}" fill="{CORE2}" opacity=".6"/><path d="M{pts(a)}{over}" fill="{fill}"/>')


def svg(w, h, body, par='none', x=0):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} 0 {w} {h}" preserveAspectRatio="{par}">{body}</svg>'


def uri(s):
    return "url('data:image/svg+xml;base64," + base64.b64encode(s.encode()).decode() + "')"


SX = [178 + i * 33.5 for i in range(6)]
SW = [5.4, 4.6, 3.9, 3.2, 2.5, 1.8]


def strings(y0, y1, col, xs=SX, shade=None, k=1, op=1):
    s = ''
    for x, w in zip(xs, SW):
        w *= k
        if shade:
            s += f'<path d="M{x + 2.5:.1f} {y0}V{y1}" stroke="#000" stroke-width="{w:.1f}" opacity="{shade}"/>'
        s += f'<path d="M{x:.1f} {y0}V{y1}" stroke="{col}" stroke-width="{w:.1f}" opacity="{op}"/>'
    return s


def blob(x, y, r, seed, fill, n=11, j=.045, label='', lc=INK, shadow=True):
    """A hand-cut circle: close to round, with soft facets."""
    q = random.Random(seed)
    p = []
    for i in range(n):
        t = 2 * math.pi * (i + q.uniform(-.18, .18)) / n
        rr = r * (1 + q.uniform(-j, j))
        p.append((x + rr * math.cos(t), y + rr * math.sin(t)))
    d = 'M' + pts(p) + 'z'
    s = f'<path d="{d}" fill="#000" opacity=".25" transform="translate(2 3)"/>' if shadow else ''
    s += f'<path d="{d}" fill="{fill}" stroke="{fill}" stroke-width="2.5" stroke-linejoin="round"/>'
    if label:
        s += f'<text x="{x}" y="{y + r * .35:.1f}" text-anchor="middle" font-family="Titan One,Arial Black,sans-serif" font-weight="900" font-size="{r * .98:.0f}" fill="{lc}">{label}</text>'
    return s


def rosette(cx, cy, r0, r1, n=34, seed=3, cols=(CREAM, ORANGE, GOLD), hole='#0c1917'):
    """Sound hole with a ring of inlaid paper chips."""
    q = random.Random(seed)
    s = f'<circle cx="{cx + 2}" cy="{cy + 4}" r="{r1 + 5}" fill="#000" opacity=".22"/>' + blob(cx, cy, r1 + 5, seed, INK, 26, .008, shadow=False)
    for i in range(n):
        a, b = 2 * math.pi * (i + .07) / n, 2 * math.pi * (i + .93) / n
        a += q.uniform(-.012, .012)
        b += q.uniform(-.012, .012)
        ra, rb = r0 + 5 + q.uniform(-1, 1), r1 - 1 + q.uniform(-1.5, 1.5)
        p = [(cx + ra * math.cos(a), cy + ra * math.sin(a)), (cx + rb * math.cos(a), cy + rb * math.sin(a)), (cx + rb * math.cos(b), cy + rb * math.sin(b)), (cx + ra * math.cos(b), cy + ra * math.sin(b))]
        s += f'<path d="M{pts(p)}z" fill="{cols[i % len(cols)]}"/>'
    return s + blob(cx, cy, r0, seed + 9, hole, 24, .01, shadow=False)


def quad(x0, y0, x1, y1, seed, fill, j=3, shadow=.25):
    q = random.Random(seed)
    u = lambda: q.uniform(-j, j)
    d = f'M{x0 + u():.1f} {y0 + u():.1f}L{x1 + u():.1f} {y0 + u():.1f}L{x1 + u():.1f} {y1 + u():.1f}L{x0 + u():.1f} {y1 + u():.1f}z'
    return (f'<path d="{d}" fill="#000" opacity="{shadow}" transform="translate(2 4)"/>' if shadow else '') + f'<path d="{d}" fill="{fill}"/>'


def grain(w, h, x=0):
    return f'<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 -.22"/></filter><rect x="{x}" width="{w}" height="{h}" filter="url(#g)" opacity=".28"/>'


HX = [246 + i * 24.6 for i in range(6)]
# the C shape on its top four strings: 5th and 3rd at one fret, root the next, 3rd the one after. (string, y, degree)
CHORD = [(3, 109, '5', PURP), (5, 109, '3', BLUE), (4, 174, 'R', GOLD), (2, 239, '3', BLUE)]


def wide(tears, after, before=''):
    """Past the left edge, for screens wider than a phone: the tears again, mirrored so that they join up."""
    tiles = ''.join(f'<g transform="{t}">{tears}</g>' for t in ('translate(-1560)', 'translate(-780) scale(-1 1)', 'translate(-780)', 'scale(-1 1)'))
    return f'<g class="wide">{before}{tiles}{after}</g>'


def home():
    """Three equal bands. The guitar stays right of x = 225, so the left side is clear for the names."""
    H, r1, r2 = 844, 292, 568
    xs = HX
    cx = sum(xs) / 6
    s = f'<rect width="390" height="{H}" fill="{PINK}"/>'
    # songbook: strings run to the bridge
    s += strings(r2, 706, INK, xs, .12, .85)
    s += quad(231, 690, 404, 738, 21, INK) + quad(239, 682, 380, 695, 22, CREAM, 1.5, 0)
    s += ''.join(blob(x, 718, 6, 40 + i, CREAM, 8, .06, shadow=False) for i, x in enumerate(xs))
    # play: the body
    body, neck = torn(390, r2, 5, HOMETEAL, top=r1 - 40, amp=6, core=9, slope=-12), torn(390, r1, 11, ORANGE, amp=6, core=9, slope=12)
    s += f'<g id="tb">{body}</g>'
    s += rosette(cx, 432, 63, 84, 30)
    # tap: the neck
    s += f'<g id="tn">{neck}</g>' + wide('<use href="#tn"/>', grain(1560, H, -1560))
    a, _ = tear(390, r1, 11, 6, 9, slope=12)
    s += f'<clipPath id="n"><path d="M{pts(a)}L394 -5L-4 -5z"/></clipPath><g clip-path="url(#n)">' + quad(229, -20, 398, 330, 31, WOOD, 2)
    s += ''.join(f'<path d="M{227 + d} {y}L{400 - d} {y + k}L{400 - d} {y + k + 5}L{227 + d} {y + 4}z" fill="{BRASS}"/>' for y, k, d in ((9, 2, 0), (74, -2, 1), (139, 2, 0), (204, -2, 1), (269, 2, 0))) + '</g>'
    s += strings(-5, r2 + 2, CREAM, xs, .3, .85)
    s += ''.join(blob(xs[i], y, 19.5, 51 + k, c, label=d) for k, (i, y, d, c) in enumerate(CHORD))
    s = wide('<use href="#tb"/>', '', f'<rect x="-1560" width="1560" height="{H}" fill="{PINK}"/>') + s
    return s


def home_quiet():
    """The same guitar with no paper: flat shapes, straight edges, colours from the theme (--h* in look-simple.css)."""
    r1, r2 = 292, 568
    cx = sum(HX) / 6
    s = f'<rect x="-1560" width="1950" height="{r1}" fill="var(--hg1)"/><rect x="-1560" y="{r1}" width="1950" height="{r2 - r1}" fill="var(--hg2)"/><rect x="-1560" y="{r2}" width="1950" height="{844 - r2}" fill="var(--hg3)"/>'
    s += f'<rect x="229" y="-300" width="600" height="{r1 + 300}" fill="var(--hw)"/>'
    s += ''.join(f'<path d="M229 {y}H829" stroke="var(--hf)" stroke-width="3"/>' for y in (-121, -56, 9, 74, 139, 204, 269))
    s += f'<circle cx="{cx}" cy="430" r="88" fill="none" stroke="var(--hr2)" stroke-width="2"/><circle cx="{cx}" cy="430" r="78" fill="none" stroke="var(--hr1)" stroke-width="9" stroke-dasharray="6.9 5.35"/><circle cx="{cx}" cy="430" r="66" fill="var(--hi)"/>'
    s += '<rect x="229" y="694" width="600" height="46" rx="8" fill="var(--hb)"/>' + f'<rect x="{HX[0] - 9}" y="686" width="600" height="8" rx="3" fill="var(--hs)"/>'
    s += ''.join(f'<path d="M{x:.1f} -300V688" stroke="var(--hs)" stroke-width="{w * .55 + .5:.1f}"/><circle cx="{x:.1f}" cy="718" r="5" fill="var(--hs)"/>' for x, w in zip(HX, SW))
    v = {'R': '--R', '3': '--T', '5': '--F'}
    s += ''.join(f'<circle cx="{HX[i]:.1f}" cy="{y - 1}" r="17" fill="var({v[d]})"/><text x="{HX[i]:.1f}" y="{y + 5}" text-anchor="middle" font-size="17" font-weight="800" fill="var(--ink)">{d}</text>' for i, y, d, _ in CHORD)
    return s


def page(kind):
    g, dk, st = {'tap': (ORANGE, '#d94a1a', '#b93a10'), 'play': (TEAL, '#0c5d58', '#0a4b47'), 'songs': (PINK, '#ee93a8', '#dd7d95')}[kind]
    s = f'<rect width="390" height="844" fill="{g}"/>'
    if kind == 'tap':
        s += f'<path d="M156 -5L372 -5L374 850L152 850z" fill="{dk}" opacity=".4"/>' + ''.join(f'<path d="M153 {y}L373 {y + 2}V{y + 7}L153 {y + 5}z" fill="#ff8a56" opacity=".3"/>' for y in (92, 226, 352, 471, 583, 689, 789))
    if kind == 'play':
        s += f'<circle cx="262" cy="446" r="150" fill="{dk}" opacity=".6"/><circle cx="262" cy="446" r="132" fill="none" stroke="#d9a441" stroke-width="7" stroke-dasharray="17 5" opacity=".28"/><circle cx="262" cy="446" r="114" fill="#0a4b47" opacity=".55"/>'
    s += strings(-5, 850, st, k=.9, op=.42)
    if kind == 'songs':
        s = f'<rect width="390" height="844" fill="{g}"/>' + strings(-5, 850, dk, k=.9, op=.5)
    return s


def drill(kind):
    g, dk = {'tap': (ORANGE, '#d94a1a'), 'play': (TEAL, '#0c5d58'), 'songs': (PINK, '#ee93a8')}[kind]
    s = f'<rect width="390" height="844" fill="{dk}"/>' + torn(390, 408, {'tap': 61, 'play': 62, 'songs': 63}[kind], g, amp=7, core=7, slope=-26)
    return s


PX = [195 + (i - 2.5) * 29.5 for i in range(6)]


def splash_back():
    """Behind the guitar on the launch splash: the body and the headstock paper. One sheet in the middle and half of
    its mirror image on each side (viewBox -195 to 585), so the picture repeats sideways."""
    half = f'<g id="t">{torn(390, 214, 91, ORANGE, amp=7, core=10, slope=16)}</g>'
    return f'<rect x="-195" width="780" height="844" fill="{HOMETEAL}"/>{half}<use href="#t" transform="scale(-1 1)"/><use href="#t" transform="translate(780) scale(-1 1)"/>' + grain(780, 844, -195)


def splash_guitar():
    """The splash guitar, once, in the middle: neck, sound hole and strings. The pick lies on the sound hole (its shadow is drawn here)."""
    a, _ = tear(390, 214, 91, 7, 10, slope=16)
    s = rosette(195, 408, 102, 134, 38, seed=12)
    s += f'<clipPath id="n"><path d="M{pts(a)}L394 -5L-4 -5z"/></clipPath><g clip-path="url(#n)">' + quad(93, -20, 297, 260, 31, WOOD, 2)
    s += ''.join(f'<path d="M{91 + d} {y}L{299 - d} {y + k}L{299 - d} {y + k + 6}L{91 + d} {y + 5}z" fill="{BRASS}"/>' for y, k, d in ((26, 2, 0), (108, -2, 1), (190, 2, 0))) + '</g>'
    return s + strings(-5, 850, CREAM, PX, .3, 1.02)


def splash_front():
    """Over the strings: the two sheets that the name sits on, laid out like splash_back. Each sheet is finished before the next goes on it."""
    s = ''
    for name, sheet in (('p', torn(390, 598, 92, PINK, amp=7, core=9, slope=-20, up=True, h=844)), ('c', torn(390, 626, 94, CREAM, amp=6, core=7, slope=10, up=True, h=844))):
        s += f'<g id="{name}">{sheet}</g><use href="#{name}" transform="scale(-1 1)"/><use href="#{name}" transform="translate(780) scale(-1 1)"/>'
    return s


def strip(fill, seed, h, y, up=False, amp=2.4, core=3.6, w=390):
    return uri(svg(w, h, torn(w, y, seed, fill, amp=amp, core=core, up=up, h=h, shadow=.2)))


v = {
    '--art-tap': uri(svg(390, 844, page('tap') + grain(390, 844))),
    '--art-play': uri(svg(390, 844, page('play') + grain(390, 844))),
    '--art-songs': uri(svg(390, 844, page('songs') + grain(390, 844))),
    '--drill-tap': uri(svg(390, 844, drill('tap') + grain(390, 844))),
    '--drill-play': uri(svg(390, 844, drill('play') + grain(390, 844))),
    '--drill-songs': uri(svg(390, 844, drill('songs') + grain(390, 844))),
    '--splash-back': uri(svg(780, 844, splash_back(), 'xMidYMid', -195)),
    '--splash-guitar': uri(svg(390, 844, splash_guitar(), 'xMidYMid')),
    '--splash-front': uri(svg(780, 844, splash_front(), 'xMidYMid', -195)),
    '--rip-card': strip(CREAM, 71, 20, 9),
    '--rip-sheet': strip(CREAM, 72, 26, 16, up=True, amp=3.4, core=5),
    '--rip-bar': strip(CREAM, 73, 22, 14, up=True, amp=2.6, core=4),
    '--bridge': uri(svg(390, 26, f'<path d="M0 9L130 6L262 8L390 5V30H0z" fill="{INK}"/>' + quad(160, 2, 362, 9, 81, CREAM, 1, 0) + ''.join(blob(x, 17.5, 4.6, 82 + i, CREAM, 8, .07, shadow=False) for i, x in enumerate(SX)))),
    '--pick': uri(svg(48, 46, '<path d="M5 9C13 1 35 0 43 8C47 13 42 25 37 33C33 40 28 45 24 45C19 45 14 39 10 32C5 24 1 14 5 9z" fill="#f7e7c6"/>')),
    '--rosette': uri(svg(200, 200, rosette(100, 100, 68, 92, 30) + '<clipPath id="r"><circle cx="100" cy="100" r="95"/></clipPath><g clip-path="url(#r)">' + strings(-5, 205, CREAM, xs=[62 + i * 15.2 for i in range(6)], k=.55, op=.9) + '</g>')),
}
with open('src/styles/look-bold-art.css', 'w') as f:
    f.write('/* Paper art for the bold look. Written by tools/paper.py, do not edit by hand. */\n:root {\n' + ''.join(f'  {k}: {x};\n' for k, x in v.items()) + '}\n')
def art(cls, body):
    return svg(390, 844, body, 'xMidYMid slice').replace('<svg ', f'<svg class="homeart{cls}" aria-hidden="true" ', 1)


with open('src/ui/home-art.js', 'w') as f:
    f.write("// The home screen drawings, bold then simple. Written by tools/paper.py, do not edit by hand.\nCT.homeArt = `" + art('', home() + grain(390, 844)) + art(' quiet', home_quiet()) + "`;\n")
