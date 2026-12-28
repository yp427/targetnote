"""Draws the torn paper, the page backgrounds and the home screen art as SVG. Writes src/styles/look-bold-art.css and src/ui/home-art.js."""
import math, random, base64
INK, CREAM, GOLD, BLUE, PURP = '#17120f', '#f7e7c6', '#f2a71b', '#3d9fd6', '#a983dd'
ORANGE, TEAL, PINK, WOOD, BRASS = '#f05a28', '#12766f', '#f7b0bf', '#3b2118', '#c08f45'
HOMETEAL = '#1f9288'


def ragged(n, rnd, steps):
    """Straight runs of uneven length between random heights, added up over a few sizes. Values stay within about 1."""
    out = [0.0] * n
    for step, amp in steps:
        i, v = 0, rnd.uniform(-1, 1)
        while i < n:
            run, to = max(1, round(step * rnd.uniform(.45, 1.7))), rnd.uniform(-1, 1)
            for k in range(min(run, n - i)):
                out[i + k] += amp * (v + (to - v) * k / run)
            i, v = i + run, to
    return out


def flaps(n, rnd):
    """How far the inside of the sheet shows: almost nothing, with wide lopsided flaps here and there."""
    out = [.16] * n
    i = rnd.randint(-20, 14)
    while i < n:
        run, high, peak = rnd.randint(22, 74), rnd.uniform(.35, 1.15), rnd.uniform(.25, .75)
        for k in range(run):
            if 0 <= i + k < n:
                t = k / run
                out[i + k] += high * min(t / peak, (1 - t) / (1 - peak)) ** .7
        i += run + rnd.randint(2, 38)
    return out


def tear(w, y, seed, amp=5, core=6, dx=1, slope=0):
    """Where the coloured face of the sheet ends, and the rough edge of the inside below it: two lists of points."""
    r = random.Random(seed)
    n = int(w / dx) + 2
    face, inner = ragged(n, r, [(64, .62), (21, .3), (7, .14)]), flaps(n, r)
    nick, rough = ragged(n, r, [(3, .45), (1, .3)]), ragged(n, r, [(9, .5), (3, .5), (1, .4)])
    a, b = [], []
    for i in range(n):
        x = i * dx
        ya = y + slope * (x / w - .5) + amp * face[i] + .8 * nick[i]
        a.append((x, ya))
        b.append((x, ya + max(.35, core * inner[i] + .9 * rough[i])))
    # square ends, so that a mirrored copy joins without a gap; the sheet ends past its core, so no core shows at the join
    return tuple([(-e, p[0][1])] + p + [(w + e, p[-1][1])] for p, e in ((a, 7), (b, 3)))


def mix(c, to, k):
    """Colour c moved a part k of the way to another colour."""
    return '#' + ''.join(f'{round(int(c[i:i + 2], 16) * (1 - k) + int(to[i:i + 2], 16) * k):02x}' for i in (1, 3, 5))


def pts(p):
    return 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p)


def torn(w, y, seed, fill, top=-5, amp=5, core=6, slope=0, up=False, h=None, shadow=.22):
    """A sheet torn along its lower edge (or its upper edge with up=True), over whatever is already drawn.
    The shadow is the first element. It is soft, and deeper where the edge curls away from the page."""
    d = -1 if up else 1
    # the paper is dyed right through: its inside is a lighter shade of the face, and creases are a darker one
    inside, under, dark = mix(fill, '#ffffff', .3), mix(fill, '#ffffff', .15), mix(fill, '#4a2000', .38) if fill == CREAM else mix(fill, '#000000', .38)
    a, b = tear(w, 0 if up else y, seed, amp, core, slope=slope)
    if up:
        a, b = [(x, y - v) for x, v in a], [(x, y - v) for x, v in b]
    end = h + 5 if up else top
    close, over = (f'L{w + e} {end}L{-e} {end}z' for e in (3, 7))
    r = random.Random(seed + 1)
    lift = ragged(len(b), r, [(58, 1), (24, .4)])
    drop = [(x, v + (max(.6, 2.6 + 2 * k) if not up else -.7)) for (x, v), k in zip(b, lift)]
    drop = drop[::4] + drop[-1:]  # blurred, so fewer points will do
    # inside the wide flaps the inside splits again: a second ragged ply, and a crease here and there
    split, wob = r.uniform(.4, .6), ragged(len(b), r, [(16, .2), (4, .12), (1, .06)])
    ply = [(x, v + (bv - v) * min(.95, max(.1, split + k))) for (_, v), (x, bv), k in zip(a, b, wob)]
    crease = hair = ''
    on = False
    for (x, v), (_, av), (_, bv) in zip(ply, a, b):
        wide_here = abs(bv - av) > core * .55
        if wide_here:
            crease += f'{"L" if on else "M"}{x:.1f} {v:.1f}'
        on = wide_here and r.random() > .07
        if r.random() < .16:
            hair += f'M{x:.1f} {bv - .3 * d:.1f}l{r.uniform(-1.1, 1.1):.1f} {r.uniform(.5, 1.5) * d:.1f}'
    return (f'<path d="M{pts(drop)}{close}" fill="#000" filter="url(#ts)" opacity="{shadow}"/><filter id="ts" x="-5%" width="110%" y="-20%" height="140%"><feGaussianBlur stdDeviation="1.5"/></filter>'
            f'<path d="M{pts(b)}{close}" fill="{inside}"/><path d="{hair}" stroke="{inside}" stroke-width=".4" fill="none"/>'
            f'<path d="M{pts(ply)}{close}" fill="{under}" opacity=".8"/><path d="{crease}" stroke="{dark}" stroke-width=".5" opacity=".55" fill="none"/>'
            f'<path d="M{pts([(x, v + .7 * d) for x, v in a])}{over}" fill="{dark}" opacity=".5"/><path d="M{pts(a)}{over}" fill="{fill}"/>')


def svg(w, h, body, par='none'):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="{par}">{body}</svg>'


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


def strip(fill, seed, h, y, up=False, amp=4, core=6, w=390):
    return uri(svg(w, h, torn(w, y, seed, fill, amp=amp, core=core, up=up, h=h, shadow=.34)))


v = {
    '--art-tap': uri(svg(390, 844, page('tap') + grain(390, 844))),
    '--art-play': uri(svg(390, 844, page('play') + grain(390, 844))),
    '--art-songs': uri(svg(390, 844, page('songs') + grain(390, 844))),
    '--drill-tap': uri(svg(390, 844, drill('tap') + grain(390, 844))),
    '--drill-play': uri(svg(390, 844, drill('play') + grain(390, 844))),
    '--drill-songs': uri(svg(390, 844, drill('songs') + grain(390, 844))),
    '--rip-card': strip(CREAM, 71, 26, 10, amp=3.6, core=5.5),
    '--rip-sheet': strip(CREAM, 72, 32, 20, up=True, amp=5, core=7),
    '--rip-bar': strip(CREAM, 73, 28, 18, up=True, amp=4, core=6),
    '--rosette': uri(svg(200, 200, rosette(100, 100, 68, 92, 30) + '<clipPath id="r"><circle cx="100" cy="100" r="95"/></clipPath><g clip-path="url(#r)">' + strings(-5, 205, CREAM, xs=[62 + i * 15.2 for i in range(6)], k=.55, op=.9) + '</g>')),
}
with open('src/styles/look-bold-art.css', 'w') as f:
    f.write('/* Paper art for the bold look. Written by tools/paper.py, do not edit by hand. */\n:root {\n' + ''.join(f'  {k}: {x};\n' for k, x in v.items()) + '}\n')
def art(cls, body):
    return svg(390, 844, body, 'xMidYMid slice').replace('<svg ', f'<svg class="homeart{cls}" aria-hidden="true" ', 1)


with open('src/ui/home-art.js', 'w') as f:
    f.write("// The home screen drawings, bold then simple. Written by tools/paper.py, do not edit by hand.\nCT.homeArt = `" + art('', home() + grain(390, 844)) + art(' quiet', home_quiet()) + "`;\n")
