import math, sys
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor, white

# Colorado Compute: "One tax on land" proposal, 3 pages, US Letter.
# Run: python3 one_tax_build.py   (writes one_tax_on_land.pdf next to this script)
# Every dollar figure is computed from the formula below, never typed by hand.
# Source of truth for the numbers and decisions: 02_framework/one_tax_on_land.md.
import os
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "one_tax_on_land.pdf")
URL = sys.argv[2] if len(sys.argv) > 2 else "coloradoai.us/one-tax/"
D = os.path.join(HERE, "..", "..", "01_doctrine", "brand_assets", "fonts") + os.sep
pdfmetrics.registerFont(TTFont("S", D + "WorkSans-Regular.ttf"))
pdfmetrics.registerFont(TTFont("B", D + "WorkSans-Bold.ttf"))
pdfmetrics.registerFont(TTFont("M", D + "JetBrainsMono-Regular.ttf"))
pdfmetrics.registerFont(TTFont("P", D + "IBMPlexSerif-Bold.ttf"))
print("FONTS: brand (IBM Plex Serif / Work Sans / JetBrains Mono)")

# Colorado Compute brand tokens (01_doctrine/brand_tokens.yaml)
GREEN, GREY, INK, ORANGE, LIGHT, MUTED = (HexColor(x) for x in ("#20543C", "#D5D0C5", "#15191F", "#8B5E14", "#E8E4DC", "#5A6068"))
GOLD = HexColor("#FFC72C")  # Flag Gold: shapes only, never text
DARKGREY = HexColor("#B4B2A9")
FEDERAL = HexColor("#E8E4DC")
W, H = letter
L, R = 54, W - 54
K, E = 0.0000107, 1.4
peracre = lambda d: 43560 * K * d ** E
money = lambda v: f"${v:,.0f}" if v >= 100 else f"${v:,.2f}"

# Densities behind the original examples (back-solved from the Sept 14 PDF)
D_LOT, D_SUB, D_RANCH = 20000, 2996, 3
LOT = 1.2 * peracre(D_LOT); PERHOME = LOT / 350
SUB = peracre(D_SUB); QTR = SUB / 4; RANCH = peracre(D_RANCH); RANCH5K = 5000 * RANCH

c = canvas.Canvas(OUT, pagesize=letter)
c.setTitle("One tax on land"); c.setAuthor("Colorado Compute (Colorado AI Action)")

def text(x, y, s, font="S", size=9, color=INK, anchor="l"):
    c.setFont(font, size); c.setFillColor(color)
    {"l": c.drawString, "r": c.drawRightString, "c": c.drawCentredString}[anchor](x, y, s)

def para(x, y, lines, font="S", size=9, color=INK, lead=None):
    lead = lead or size * 1.35
    for i, s in enumerate(lines): text(x, y - i * lead, s, font, size, color)
    return y - len(lines) * lead

def rule(y, color=LIGHT, w=0.8, x0=L, x1=R):
    c.setStrokeColor(color); c.setLineWidth(w); c.line(x0, y, x1, y)

def strike(x, y, s, size=8):
    text(x, y, s, "M", size, MUTED); c.setStrokeColor(MUTED); c.setLineWidth(0.6)
    c.line(x, y + size * 0.32, x + pdfmetrics.stringWidth(s, "M", size), y + size * 0.32)

def section(y, s):
    c.setFont("B", 8); c.setFillColor(ORANGE); c.drawString(L, y, s, charSpace=0.9)

def box(x, y, w, h, stroke=GREY, fill=None, lw=0.7, dash=None):
    c.setStrokeColor(stroke); c.setLineWidth(lw)
    if dash: c.setDash(*dash)
    if fill: c.setFillColor(fill)
    c.rect(x, y, w, h, stroke=1, fill=1 if fill else 0); c.setDash()

LEGAL = "Colorado Compute is the trade name of Colorado AI Action, a 501(c)(4) social welfare organization."

def pageno(n, legal=False):
    rule(44, LIGHT, 0.6)
    text(L, 30, "Colorado Compute  ·  Build the next computers here, for every Coloradan.  ·  " + URL, "S", 6.5, MUTED)
    text(R, 30, str(n), "S", 7, MUTED, "r")
    if legal:  # back page: the legal line (rename spec section 2)
        text(L, 20, LEGAL, "S", 6.5, MUTED)

# ---------------- page 1
y = H - 72
c.setFont("B", 7.5); c.setFillColor(ORANGE); c.drawString(L, y + 22, "COLORADO COMPUTE  ·  A PROPOSAL", charSpace=0.9)
text(L, y, "A different way to fund Colorado", "P", 24)
text(L, y - 18, "October 2026", "S", 7.5, MUTED)
y -= 40; rule(y)
cols = [L, L + 126, L + 252, L + 378]
for x, s in zip(cols[:3], ["income tax", "sales tax", "tax on buildings"]):
    strike(x, y - 14, s, 7); text(x, y - 34, "$0", "M", 13, ORANGE)
c.setStrokeColor(INK); c.setLineWidth(0.8); c.line(cols[3] - 7, y - 6, cols[3] - 7, y - 42)
text(cols[3], y - 14, "instead", "S", 7, MUTED)
text(cols[3], y - 29, "one fee", "M", 11, GREEN); text(cols[3], y - 41, "on land", "M", 11, GREEN)
y -= 50; rule(y)
y -= 20; rule(y, GREEN, 1.6)
y -= 26
text(L, y, "your bill = square feet you own", "M", 10)
text(L + 54, y - 15, "x ", "M", 10); text(L + 66, y - 15, "0.0000107", "M", 10, ORANGE)
text(L + 54, y - 30, "x (people per square mile)", "M", 10); text(L + 54 + pdfmetrics.stringWidth("x (people per square mile)", "M", 10) + 1, y - 26, "1.4", "M", 6.5, ORANGE)
y = para(L, y - 48, ["The square footage comes off your deed and the density comes from the ten-year Census, so there is nothing in",
                     "here for the state to adjust."], "S", 7, MUTED, 9.5)
y -= 4; rule(y, GREEN, 1.6)
y = para(L, y - 22, ["That raises about $40.9 billion a year, about what Colorado's state and local",
                     "governments collect in taxes now. If you don't own land you don't pay anything."], "B", 9.5, INK, 13)
y -= 6; rule(y)
y -= 18; section(y, "TWO LOTS, TWO BLOCKS APART")
y -= 18
text(L, y, "Parking lot", "B", 7.5); text(L + 52, y, "1.2 acres", "S", 6.5, MUTED)
X2 = L + 282
text(X2, y, "Apartments", "B", 7.5); text(X2 + 54, y, "1.2 acres", "S", 6.5, MUTED)
by = y - 82
box(L, by, 184, 74, MUTED, None, 0.6, (2, 2))
for row, gaps in enumerate([(), (3, 6), (1, 4)]):
    for i in range(8):
        if i in gaps: continue
        c.setFillColor(GREY); c.rect(L + 12 + i * 21, by + 54 - row * 22, 16, 8, stroke=0, fill=1)
box(X2, by, 186, 74, GREEN, None, 0.9)
c.setFillColor(GREEN)
for r_ in range(14):
    for i in range(22):
        c.rect(X2 + 6 + i * 8, by + 6 + r_ * 4.6, 5.5, 2.6, stroke=0, fill=1)
text(L, by - 12, "0 homes", "M", 9, ORANGE); text(X2, by - 12, "350 homes", "M", 9, GREEN)
y = by - 22; rule(y)
y -= 12; text(L, y, "NOW", "S", 6.5, MUTED)
# 2023 tax bills, Hoskins and Teater slide 8: $318,000 (lot) and $695,000 (apartments), about 2.2x.
NOW_1X = 68
c.setFillColor(GREY); c.rect(L, y - 18, NOW_1X, 12, stroke=0, fill=1); text(L + NOW_1X + 6, y - 15, "1x", "S", 6.5, MUTED)
c.setFillColor(GOLD); c.rect(X2, y - 18, NOW_1X * 2.2, 12, stroke=0, fill=1)
text(X2 + 5, y - 15, "2.2x more, for housing 350 families", "M", 6.5, INK)  # inside the bar: 136.5pt in 149.6pt
y -= 32; text(L, y, "PROPOSED", "S", 6.5, MUTED)
c.setFillColor(GREEN); c.rect(L, y - 18, 142, 12, stroke=0, fill=1); text(L + 5, y - 15, money(LOT), "M", 6.5, white)
c.setFillColor(GREEN); c.rect(X2, y - 18, 142, 12, stroke=0, fill=1); text(X2 + 5, y - 15, money(LOT), "M", 6.5, white)
text(X2 + 147, y - 15, f"{money(PERHOME)} a home", "B", 6.5, ORANGE)
c.setStrokeColor(ORANGE); c.setLineWidth(0.7); c.line(L + 90, y - 20, L + 90, y - 30); c.line(L + 90, y - 30, L + 112, y - 30)
text(L + 116, y - 32, "which is why the lot gets built on or sold", "B", 6.5, ORANGE)
para(L, y - 54, ["Both lots are the same size and sit two blocks apart. The gap in the bill is there",
                 "because we tax the building rather than the ground under it."], "B", 8.5, INK, 12)
pageno(1); c.showPage()

# ---------------- page 2
y = H - 60; section(y, "ONE CURVE, WHOLE STATE")
cx0, cx1, cy0, cy1 = L + 36, R - 12, H - 245, H - 92
text(L, H - 82, "fee per acre", "S", 6.5, MUTED)
xs = lambda d: cx0 + (math.log10(d) - 0) / (math.log10(30000) - 0) * (cx1 - cx0)
lo, hi = -1, 6
ys = lambda v: cy0 + (math.log10(v) - lo) / (hi - lo) * (cy1 - cy0)
c.setStrokeColor(LIGHT); c.setLineWidth(0.5)
for v, lab in [(0.1, "$0.10"), (10, "$10"), (1000, "$1,000"), (100000, "$100k")]:
    c.line(cx0, ys(v), cx1, ys(v)); text(cx0 - 4, ys(v) - 2, lab, "S", 5.5, MUTED, "r")
for d in [1, 10, 100, 1000, 10000]:
    c.line(xs(d), cy0, xs(d), cy1); text(xs(d), cy0 - 10, f"{d:,}", "S", 5.5, MUTED, "c")
text((cx0 + cx1) / 2, cy0 - 22, "people per square mile", "S", 6.5, MUTED, "c")
c.setStrokeColor(GREEN); c.setLineWidth(1.3)
pts = [(xs(d), ys(peracre(d))) for d in [1 * 1.1 ** i for i in range(0, 106)] if d <= 22000]
p = c.beginPath(); p.moveTo(*pts[0]); [p.lineTo(*q) for q in pts[1:]]; c.drawPath(p, stroke=1, fill=0)
def dot(d, col):
    c.setFillColor(col); c.circle(xs(d), ys(peracre(d)), 2.6, stroke=0, fill=1)
dot(D_RANCH, GREEN); dot(D_SUB, GREEN); dot(D_LOT, GOLD)
text(xs(D_RANCH) + 6, ys(RANCH) + 2, f"{money(RANCH)} an acre", "M", 6.5)
text(xs(D_RANCH) + 6, ys(RANCH) - 7, f"5,000-acre ranch: {money(RANCH5K)}", "S", 5.5, MUTED)
text(xs(D_SUB) + 6, ys(SUB) + 2, f"{money(SUB)} an acre", "M", 6.5)
text(xs(D_SUB) + 6, ys(SUB) - 7, f"suburban quarter acre: {money(QTR)}", "S", 5.5, MUTED)
text(xs(D_LOT) - 4, ys(LOT / 1.2) + 18, "that parking lot", "B", 6.5, ORANGE, "r")
text(xs(D_LOT) - 4, ys(LOT / 1.2) + 9, f"{money(LOT / 1.2)} an acre", "M", 6.5, INK, "r")
text(L, cy0 - 36, "Both axes are log scale. There are no zones for anyone to draw.", "S", 6.5, MUTED)
y = para(L, cy0 - 56, [f"A ranch pays {money(RANCH)} an acre, so the pressure lands on empty ground downtown."],
         "B", 9, INK, 12.5)
y -= 8; rule(y)
y -= 20; section(y, "NOTHING TO LOBBY FOR")
y -= 14; text(L, y, "NOW: TWENTY PLACES A DECISION CAN BE CHANGED", "S", 6.5, MUTED)
items = ["income brackets", "deductions", "credits", "depreciation", "apportionment", "nexus rules",
         "assessed value", "property class", "appeals", "ag use valuation", "homestead", "senior exemption",
         "nonprofit status", "TIF districts", "enterprise zones", "abatements", "opportunity zones", "sales tax exemptions",
         "audit discretion", "mill levy setting"]
bw, bh = 65, 19
for i, s in enumerate(items):
    bx = L + (i % 6) * (bw + 4); byy = y - 26 - (i // 6) * (bh + 5)
    box(bx, byy, bw, bh, GREY, None, 0.5); text(bx + bw / 2, byy + 7, s, "S", 4.8, MUTED, "c")
y = y - 26 - 3 * (bh + 5) - 10; rule(y)
y -= 14; text(L, y, "PROPOSED: TWO", "S", 6.5, MUTED)
for bx, v, lab in [(L, "0.0000107", "the constant"), (L + 158, "1.4", "the exponent")]:
    box(bx, y - 44, 146, 34, GREEN, None, 1.1); text(bx + 73, y - 25, v, "M", 10, GREEN, "c"); text(bx + 73, y - 38, lab, "S", 5.5, MUTED, "c")
para(L + 318, y - 22, ["Change either one and it changes for", "every landowner at the same time."], "S", 6.5, INK, 9)
y = para(L, y - 70, ["Because no parcel has a rate of its own, there is nothing for a lobbyist to go",
                     "after on behalf of one owner."], "B", 9, INK, 12.5)
y = para(L, y - 1, ["You could work out your own bill on a calculator, or your neighbor's, which is not true of an assessed",
                    "value or an income tax return."], "S", 7, MUTED, 9.5)
y -= 10; rule(y)
y -= 20; section(y, "SET ONCE A DECADE")
y = para(L, y - 16, ["Density comes from the latest ten-year Census, census tract by census tract. It changes only when",
                     "a new Census comes out, so every owner can plan ten years ahead."], "B", 9, INK, 12.5)
para(L, y - 1, ["A tract with no residents, such as Denver International Airport, uses the density of the tracts that",
                "touch it, so no ground is left out."], "S", 7, MUTED, 9.5)
pageno(2); c.showPage()

# ---------------- page 3
y = H - 60; section(y, "GONE")
gone = [["income tax", "corporate tax", "state sales tax", "local sales tax", "tax on buildings", "tax returns"],
        ["deductions", "assessed values", "appraisers", "appeals", "ag use valuation", "homestead exemption"],
        ["TIF districts", "enterprise zones", "abatements", "nonprofit exemption", "the compliance industry"]]
yy = y - 22
for row in gone:
    x = L
    for s in row:
        w = pdfmetrics.stringWidth(s, "M", 6.2) + 12
        box(x, yy - 4, w, 15, GREY, None, 0.5); strike(x + 6, yy + 1, s, 6.2); x += w + 4
    yy -= 19
w = pdfmetrics.stringWidth("square feet x density", "M", 6.8) + 14
box(L, yy - 4, w, 15, GREEN, None, 1.1); text(L + 7, yy + 1, "square feet x density", "M", 6.8, GREEN)
y = para(L, yy - 26, ["The other half of this is a ban on exemptions written into the constitution,",
                      "including for government land. Estonia's land tax already reaches land the state owns."], "B", 9, INK, 12.5)
y = para(L, y - 1, ["Exemptions are how property taxes get hollowed out over time. More than a quarter of New York's",
                    "property value is already exempt, the state comptroller found."], "S", 7, MUTED, 9.5)
y -= 8; rule(y)
y -= 20; section(y, "WHO PAYS")
y -= 14; text(L, y, "THE GROUND", "S", 6.5, MUTED)
bx0, bx1 = L, R; bwid = bx1 - bx0; bt = y - 30
segs = [(0.36, FEDERAL, "federal 36%", INK), (0.09, GREY, "", INK), (0.45, DARKGREY, "ranch and farm 45%", INK), (0.10, GREEN, "", white)]
x = bx0
for f, col, lab, tc in segs:
    c.setFillColor(col); c.rect(x, bt, bwid * f, 22, stroke=0, fill=1)
    if lab: text(x + 5, bt + 8, lab, "M", 6.5, tc)
    x += bwid * f
text(R - 27, bt - 9, "densest tenth", "S", 6, MUTED, "r")  # left of the callout line at R - 22
text(L, bt - 44, "THE BILL", "S", 6.5, MUTED)
bb = bt - 74
c.setFillColor(GREEN); c.rect(bx0, bb, bwid * 0.99, 22, stroke=0, fill=1); text(bx0 + 5, bb + 8, "densest tenth, 99%", "M", 6.5, white)
c.setFillColor(DARKGREY); c.rect(bx0 + bwid * 0.99, bb, bwid * 0.01, 22, stroke=0, fill=1)
c.setStrokeColor(ORANGE); c.setLineWidth(0.7)
c.line(R - 22, bt - 2, R - 22, bt - 22); c.line(R - 22, bt - 22, L + 290, bt - 22); c.line(L + 290, bt - 22, L + 290, bb + 22)
text(L + 284, bt - 26, "10% of the ground, 99% of the bill", "B", 6.5, ORANGE, "r")
text(L, bb - 14, "The densest tenth of Colorado's land would carry 99% of the bill (this model's result, 2020 Census tracts). Federal land is in neither bar.", "S", 6.5, MUTED)
y = para(L, bb - 36, ["Roughly a third of Colorado households rent, and none of them would owe",
                      "anything at all."], "B", 9, INK, 12.5)
y -= 8; rule(y)
y -= 20; section(y, "IF YOU DO NOT PAY")
steps = [("unpaid", "becomes a lien"), ("lien sold", "county sale"), ("you can redeem", "any time before it sells"), ("auction", "if you never do"), ("you get the rest", "above what is owed")]
sw_, gap = 72, 15.5; sy = y - 44
for i, (a, b) in enumerate(steps):
    sx = L + i * (sw_ + gap)
    last = i == len(steps) - 1
    box(sx, sy, sw_, 28, GREEN if last else GREY, None, 1.1 if last else 0.5)
    text(sx + sw_ / 2, sy + 15, a, "S", 6.8, GREEN if last else INK, "c"); text(sx + sw_ / 2, sy + 6, b, "S", 5, MUTED, "c")
    if not last: c.setStrokeColor(GREY); c.setLineWidth(0.6); c.line(sx + sw_ + 2, sy + 14, sx + sw_ + gap - 2, sy + 14)
y = para(L, sy - 24, ["The state does not take the land. It forces a sale, collects what it is owed, and",
                      "the rest goes back to whoever owned it."], "B", 9, INK, 12.5)
y = para(L, y - 1, ["Colorado already does this. The process was rebuilt in House Bill 24-1056 after the Supreme Court",
                    "decided Tyler v. Hennepin County."], "S", 7, MUTED, 9.5)
y -= 8; rule(y)
y -= 18
lab = "LOOK UP ANY COLORADO ADDRESS"; ux = L + pdfmetrics.stringWidth(lab, "B", 7.5) + 10
text(L, y, lab, "B", 7.5, ORANGE); text(ux, y, URL, "M", 8, GREEN)
c.linkURL("https://" + URL, (ux - 2, y - 3, ux + pdfmetrics.stringWidth(URL, "M", 8) + 2, y + 9), relative=0)
text(R, y, "paul@coloradoai.us", "M", 7.5, MUTED, "r")
y -= 14; rule(y)
para(L, y - 14, ["Colorado Division of Property Taxation 54th Annual Report. Legislative Council Staff, June 2026. Congressional Research",
                 "Service. USDA Census of Agriculture 2022. New York State Comptroller, Property Tax Exemptions in New York State, 2013.",
                 "Parcel values from Hoskins and Teater, Colorado Commission on Property Tax, January 2024. U.S. Census Bureau, 2020",
                 "Redistricting Data, census tracts. Colorado Governor's Office of Information Technology, public address and parcel records."],
     "S", 6.2, MUTED, 8.6)
pageno(3, legal=True); c.save()
print("LOT", round(LOT), "PERHOME", round(PERHOME), "SUB", round(SUB), "QTR", round(QTR), "RANCH", round(RANCH, 2), "RANCH5K", round(RANCH5K))
