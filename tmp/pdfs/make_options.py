from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "output" / "pdf"
ASSETS = ROOT / "client" / "src" / "assets"
W, H = 1240, 1754
INK = "#21134F"
PURPLE = "#6840D8"
LAV = "#F2E9FF"
LAV2 = "#FAF7FF"
GREEN = "#10B981"
MUTED = "#594F68"
LINE = "#CDBAF3"
WHITE = "#FFFFFF"

FONT = r"C:\Windows\Fonts\segoeui.ttf"
BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
LIGHT = r"C:\Windows\Fonts\segoeuil.ttf"

def font(size, bold=False, light=False):
    return ImageFont.truetype(BOLD if bold else LIGHT if light else FONT, size)

def rounded(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)

def wrap_lines(draw, text, fnt, max_width):
    lines, current = [], ""
    for word in text.split():
        candidate = word if not current else f"{current} {word}"
        if draw.textlength(candidate, font=fnt) <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines

def paragraph(draw, xy, text, fnt, fill, max_width, leading=1.35, align="left", max_lines=None):
    x, y = xy
    lines = wrap_lines(draw, text, fnt, max_width)
    if max_lines and len(lines) > max_lines:
        lines = lines[:max_lines]
        lines[-1] = lines[-1].rstrip(".,;: ") + "…"
    line_h = int(fnt.size * leading)
    for line in lines:
        if align == "center":
            draw.text((x + max_width / 2, y), line, font=fnt, fill=fill, anchor="ma")
        else:
            draw.text((x, y), line, font=fnt, fill=fill)
        y += line_h
    return y

def add_logo(canvas, box, dark=False):
    logo = Image.open(ASSETS / "herproof-logo.png").convert("RGBA")
    alpha = logo.getchannel("A")
    logo = logo.crop(alpha.getbbox())
    x, y, width, height = box
    logo.thumbnail((width, height), Image.Resampling.LANCZOS)
    if dark:
        chip = Image.new("RGBA", (width + 32, height + 24), (255, 255, 255, 255))
        chip.alpha_composite(logo, ((chip.width - logo.width)//2, (chip.height - logo.height)//2))
        canvas.alpha_composite(chip, (x - 16, y - 12))
    else:
        canvas.alpha_composite(logo, (x + (width-logo.width)//2, y + (height-logo.height)//2))

def icon(draw, kind, cx, cy, size, color=PURPLE, accent=GREEN):
    s = size / 64
    def p(coords): return [(round(cx + a*s), round(cy + b*s)) for a,b in coords]
    lw = max(3, round(3*s))
    if kind == "record":
        draw.rounded_rectangle((cx-19*s,cy-24*s,cx+19*s,cy+24*s), radius=5*s, outline=color, width=lw)
        draw.line(p([(-10,-9),(10,-9)]), fill=color, width=lw)
        draw.line(p([(-10,0),(10,0)]), fill=color, width=lw)
        draw.line(p([(-10,9),(5,9)]), fill=color, width=lw)
    elif kind == "talk":
        draw.rounded_rectangle((cx-25*s,cy-21*s,cx+25*s,cy+15*s), radius=15*s, outline=color, width=lw)
        draw.line(p([(-9,15),(-16,25),(-15,12)]), fill=color, width=lw, joint="curve")
        draw.arc((cx-11*s,cy-10*s,cx+11*s,cy+12*s), 190, 350, fill=accent, width=lw)
    elif kind == "report":
        draw.ellipse((cx-24*s,cy-24*s,cx+24*s,cy+24*s), outline=color, width=lw)
        draw.ellipse((cx-10*s,cy-24*s,cx+10*s,cy+24*s), outline=color, width=max(2,lw-1))
        draw.line(p([(-22,0),(22,0)]), fill=color, width=max(2,lw-1))
        draw.arc((cx-23*s,cy-15*s,cx+23*s,cy+15*s), 190, 350, fill=color, width=max(2,lw-1))
    elif kind == "support":
        draw.polygon(p([(0,-26),(22,-17),(20,4),(11,20),(0,28),(-11,20),(-20,4),(-22,-17)]), outline=color)
        draw.line(p([(-11,0),(-2,9),(13,-9)]), fill=accent, width=lw+1, joint="curve")
    elif kind == "protect":
        draw.rounded_rectangle((cx-25*s,cy-19*s,cx+25*s,cy+18*s), radius=5*s, outline=color, width=lw)
        draw.ellipse((cx-13*s,cy-10*s,cx-4*s,cy-1*s), outline=color, width=max(2,lw-1))
        draw.line(p([(-21,12),(-8,1),(2,10),(10,3)]), fill=color, width=lw, joint="curve")
        draw.ellipse((cx+9*s,cy+8*s,cx+28*s,cy+27*s), fill=accent)
        draw.line(p([(13,17),(17,21),(24,13)]), fill=WHITE, width=lw)

STEPS = [
    ("Save a record", "Keep screenshots, messages, links, and related files in a private place.", "record"),
    ("Tell someone you trust", "You do not have to handle this alone. Ask someone you trust to listen and help you choose a next step.", "talk"),
    ("Report on the platform", "Use the platform’s reporting tools. Removal depends on the platform and is not guaranteed.", "report"),
    ("Get focused support", "In Israel: call 105 for online safety support for children and teens, or 1202 for sexual assault support. Call 100 in immediate danger.", "support"),
    ("Protect your images", "Take It Down can help limit sharing of explicit images taken when you were under 18; StopNCII is for adults. Both work with participating platforms, so removal everywhere is not guaranteed.", "protect"),
]

def brand_header(canvas, style):
    d = ImageDraw.Draw(canvas)
    if style == 1:
        add_logo(canvas, (405, 15, 430, 218))
        d.text((W/2, 238), "What can you do now?", font=font(62, True), fill=INK, anchor="ma")
        d.text((W/2, 313), "A guide to support and practical next steps", font=font(34), fill=INK, anchor="ma")
    elif style == 2:
        add_logo(canvas, (77, 35, 300, 126))
        d.text((78, 185), "What can you do now?", font=font(64, True), fill=INK)
        d.text((81, 267), "A guide to support and practical next steps", font=font(32), fill=MUTED)
    else:
        rounded(d, (62, 28, 330, 142), 26, WHITE)
        add_logo(canvas, (72, 41, 248, 88))
        d.text((W/2, 212), "What can you do now?", font=font(65, True), fill=WHITE, anchor="ma")
        d.text((W/2, 294), "A guide to support and practical next steps", font=font(32), fill="#E9DFFF", anchor="ma")

def save_outputs(canvas, name):
    outpng = OUT / f"HerProof-guide-en-option-{name}.png"
    outpdf = OUT / f"HerProof-guide-en-option-{name}.pdf"
    rgb = canvas.convert("RGB")
    rgb.save(outpng, optimize=True)
    rgb.save(outpdf, "PDF", resolution=150.0, quality=95)

def design_one():
    canvas = Image.new("RGBA", (W,H), "#FFFEFF")
    d = ImageDraw.Draw(canvas)
    brand_header(canvas, 1)
    rounded(d, (86, 375, 1154, 502), 28, LAV)
    icon(d, "talk", 170, 438, 68)
    d.text((620, 400), "You are not alone.", font=font(39, True), fill=INK, anchor="ma")
    d.text((620, 451), "Choose one step. Move at your own pace.", font=font(27), fill=INK, anchor="ma")
    rounded(d, (86, 521, 1154, 581), 23, WHITE, LINE, 2)
    d.ellipse((1084, 537, 1120, 573), outline=PURPLE, width=4)
    d.line([(1094,555),(1102,563),(1112,546)], fill=GREEN, width=5)
    d.text((1057, 552), "Your images stay on your device. Files are not uploaded to HerProof.", font=font(22, True), fill=INK, anchor="rm")
    cards = [
        (86, 606, 344, 376, STEPS[0]), (448, 606, 344, 376, STEPS[1]), (810, 606, 344, 376, STEPS[2]),
        (86, 1000, 520, 360, STEPS[3]), (624, 1000, 530, 360, STEPS[4]),
    ]
    for idx,(x,y,w,h,(title,body,kind)) in enumerate(cards, 1):
        rounded(d, (x,y,x+w,y+h), 25, WHITE, LINE, 2)
        icon(d, kind, x+w/2, y+65, 61)
        paragraph(d, (x+15,y+108), f"{idx}. {title}", font(25, True), INK, w-30, leading=1.2, align="center", max_lines=2)
        paragraph(d, (x+30,y+171), body, font(21), "#17151B", w-60, leading=1.34, align="center", max_lines=5)
    rounded(d, (86, 1390, 1154, 1453), 25, LAV2, LINE, 2)
    d.text((620, 1410), "This guide offers general support information, not legal or professional advice.", font=font(20), fill=INK, anchor="ma")
    d.text((620, 1512), "HerProof   •   www.herproof.org.il", font=font(27, True), fill=INK, anchor="ma")
    d.text((620, 1560), "Your truth. Your protection.", font=font(21), fill=MUTED, anchor="ma")
    save_outputs(canvas, "01-faithful")

def design_two():
    canvas = Image.new("RGBA", (W,H), "#FFFFFF")
    d = ImageDraw.Draw(canvas)
    brand_header(canvas, 2)
    rounded(d, (78, 348, 1162, 482), 28, "#F3EEFF")
    d.rounded_rectangle((78,348,92,482), radius=7, fill=GREEN)
    d.text((125, 369), "Start where you are.", font=font(37, True), fill=INK)
    paragraph(d, (125,421), "You do not need to do everything now. Choose the next step that feels manageable.", font(24), MUTED, 960, leading=1.3)
    rows_y = [520, 690, 860, 1030, 1200]
    for i, ((title,body,kind), y) in enumerate(zip(STEPS, rows_y), 1):
        fill = "#FAF8FF" if i % 2 else WHITE
        rounded(d, (78,y,1162,y+155), 24, fill, "#E4D9F8", 2)
        d.ellipse((105,y+36,181,y+112), fill=PURPLE)
        d.text((143,y+74), str(i), font=font(34, True), fill=WHITE, anchor="mm")
        icon(d, kind, 252, y+74, 62)
        d.text((307,y+23), title, font=font(29, True), fill=INK)
        paragraph(d, (307,y+68), body, font(20), MUTED, 800, leading=1.25, max_lines=3)
    rounded(d, (78, 1380, 1162, 1462), 22, "#ECFBF5")
    d.text((620, 1394), "Your images are processed on your device.", font=font(25, True), fill=INK, anchor="ma")
    d.text((620, 1430), "This guide is general information, not legal or professional advice.", font=font(19), fill=MUTED, anchor="ma")
    d.text((620, 1525), "HerProof   •   www.herproof.org.il", font=font(27, True), fill=INK, anchor="ma")
    d.text((620, 1572), "Your truth. Your protection.", font=font(21), fill=MUTED, anchor="ma")
    save_outputs(canvas, "02-steps")

def design_three():
    canvas = Image.new("RGBA", (W,H), "#FBFAFE")
    d = ImageDraw.Draw(canvas)
    rounded(d, (0,0,W,430), 0, INK)
    d.rectangle((0,390,W,430), fill=INK)
    brand_header(canvas, 3)
    d.text((W/2, 358), "A calm plan, one step at a time", font=font(23, True), fill="#C9F7E7", anchor="ma")
    rounded(d, (84, 462, 1156, 544), 22, "#ECFBF5")
    d.text((620, 477), "Private by design", font=font(25, True), fill=INK, anchor="ma")
    d.text((620, 511), "Your images stay on your device and are not sent to HerProof.", font=font(20), fill=MUTED, anchor="ma")
    positions = [(84,574),(631,574),(84,838),(631,838),(84,1102)]
    widths = [525,525,525,525,1072]
    heights = [236,236,236,236,220]
    for i,((title,body,kind),(x,y),w,h) in enumerate(zip(STEPS,positions,widths,heights),1):
        fill = WHITE if i != 4 else "#F2ECFF"
        rounded(d,(x,y,x+w,y+h),26,fill,"#DED1F5",2)
        d.ellipse((x+24,y+23,x+83,y+82),fill=GREEN if i==4 else PURPLE)
        d.text((x+53,y+52),str(i),font=font(25,True),fill=WHITE,anchor="mm")
        icon(d,kind,x+w-58,y+55,54)
        d.text((x+28,y+95),title,font=font(26,True),fill=INK)
        paragraph(d,(x+28,y+140),body,font(19),MUTED,w-56,leading=1.3,max_lines=4)
    rounded(d,(84,1372,1156,1454),22,"#F2ECFF")
    d.text((620,1386),"In Israel: 105 for online safety support · 1202 for sexual assault support",font=font(19,True),fill=INK,anchor="ma")
    d.text((620,1422),"Call 100 in immediate danger. General information only; not professional advice.",font=font(18),fill=MUTED,anchor="ma")
    d.text((620,1517),"HerProof   •   www.herproof.org.il",font=font(27,True),fill=INK,anchor="ma")
    d.text((620,1563),"Your truth. Your protection.",font=font(21),fill=MUTED,anchor="ma")
    save_outputs(canvas,"03-cards")

OUT.mkdir(parents=True,exist_ok=True)
design_one()
design_two()
design_three()
print("Created three English PDF and PNG design options in output/pdf")
