"""Builds the caption, chapter-chip and feature-chip overlays for the Peetu demo, timed to the voiceover.

Run: python overlays.py  ->  writes overlays/*.png and overlays/filter.txt (an ffmpeg filter graph).
"""
import json, os, re
from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "overlays")
FONT = "/System/Library/Fonts/SFNS.ttf"
os.makedirs(OUT, exist_ok=True)

FIX = [(r"\bP2's\b", "Peetu's"), (r"\bP2\b", "Peetu"), (r"in -between", "in-between"), (r"someone's senior", "someone senior"), (r"someone's", "someone"),
       (r"infra -9", "INFRA-9"), (r"\bconfluence\b", "Confluence"), (r"teamwork graph", "Teamwork Graph"), (r"(\d+) %", r"\1%"),
       (r"transmittal and Confluence", "transmittal in Confluence"), (r"pumps and assets", "pumps in Assets"),
       (r"Peetu requests", "Peetu Requests"), (r"and review for", "and Review for"),
       (r"Screener, bid, prep, diagram, calculation, requests, and monitor", "Screener, Bid, Prep, Diagram, Calculation, Requests, and Monitor"),
       (r"status is resolved", "status is Resolved"), (r"Screener, bid, prep, diagram,", "Screener, Bid, Prep, Diagram,"), (r"calculation, requests, and monitor", "Calculation, Requests, and Monitor"), (r"Peetu's review page", "Peetu's Review page"), (r"INFRA-9 is done", "INFRA-9 is Done"), (r"it's under issued", "it's under Issued"), (r"Revision C", "revision C")]

CHAPTERS = [  # start, chapter chip, feature chip
    (0.0, "1 · Peetu", "AI workspace for engineering consultancies"),
    (32.8, "2 · Win the work", "Jira Product Discovery"),
    (43.06, "3 · Answer the client", "Jira Service Management"),
    (70.36, "4 · Do the work", "Jira, Confluence, Assets"),
    (104.68, "5 · Who knows this", "Teamwork Graph: read"),
    (120.1, "6 · Ask Peetu anywhere", "Rovo agents"),
    (146.3, "7 · Reply and resolve", "Jira sync"),
    (172.52, "8 · Sign it off", "Human approval"),
    (209.5, "9 · Knowledge that stays", "Teamwork Graph: write"),
    (236.84, "10 · Built on Forge", "Rovo, MCP, Forge"),
]
END_CARD = 248.3


def chunks(words, limit=64):
    """One caption per sentence; a long sentence splits at the comma nearest its middle, else the middle word."""
    sentences, cur = [], []
    for w in words:
        cur.append(w)
        if w[2].strip()[-1:] in ".!?": sentences.append(cur); cur = []
    if cur: sentences.append(cur)
    text = lambda ws: " ".join(x[2].strip() for x in ws)
    def split(ws):
        if len(text(ws)) <= limit or len(ws) < 6: return [ws]
        half = len(text(ws)) / 2
        cuts = [i for i in range(2, len(ws) - 2) if ws[i - 1][2].strip().endswith(",")] or list(range(3, len(ws) - 2))
        i = min(cuts, key=lambda i: abs(len(text(ws[:i])) - half))
        return split(ws[:i]) + split(ws[i:])
    out = [[p[0][0], p[-1][1], text(p)] for ws in sentences for p in split(ws)]
    for c in out:
        for a, b in FIX:
            c[2] = re.sub(a, b, c[2])
    for i in range(len(out) - 1):  # hold each caption until the next one starts
        out[i][1] = max(out[i][1], min(out[i + 1][0], out[i][1] + 0.6))
    return out


def wrap(draw, text, font, width):
    lines, line = [], ""
    for word in text.split():
        trial = (line + " " + word).strip()
        if draw.textlength(trial, font=font) <= width: line = trial
        else: lines.append(line); line = word
    return lines + [line]


def pill(text, size, fill, color="white", pad=(26, 14), radius=None):
    font = ImageFont.truetype(FONT, size)
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    lines = wrap(probe, text, font, 1100)
    lh = int(size * 1.3)
    tw = max(probe.textlength(l, font=font) for l in lines)
    w, h = int(tw + pad[0] * 2), lh * len(lines) + pad[1] * 2
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=radius or min(h // 2, 18), fill=fill)
    for i, l in enumerate(lines):
        d.text((w / 2, pad[1] + i * lh + lh / 2), l, font=font, fill=color, anchor="mm")
    return img


def main():
    words = json.load(open(os.path.join(HERE, "words.json")))
    caps = chunks(words)
    items = []  # (png, x, y, start, end)
    for i, (a, b, text) in enumerate(caps):
        if a >= END_CARD: continue
        img = pill(text, 40, (24, 26, 30, 236), pad=(34, 18))
        p = f"cap{i:03d}.png"; img.save(os.path.join(OUT, p))
        items.append((p, f"(W-w)/2", f"H-h-70", a, b))
    for i, (a, chip, feature) in enumerate(CHAPTERS):
        b = CHAPTERS[i + 1][0] if i + 1 < len(CHAPTERS) else END_CARD
        c = pill(chip, 30, (24, 26, 30, 236), pad=(24, 12)); p = f"chap{i:02d}.png"; c.save(os.path.join(OUT, p))
        items.append((p, "W-w-36", "30", a, b))
        f = pill(feature, 28, (12, 102, 228, 245), pad=(22, 11), radius=10); p = f"feat{i:02d}.png"; f.save(os.path.join(OUT, p))
        items.append((p, "36", "30", a, b))
    # End card: logo, name, tagline, three facts, as in the sample.
    card = Image.new("RGBA", (W, H), (10, 11, 13, 255)); d = ImageDraw.Draw(card)
    logo = Image.open(os.path.expanduser("~/Desktop/peetu-logo.png")).convert("RGBA").resize((150, 150))
    card.alpha_composite(logo, ((W - 150) // 2, 330))
    d.text((W / 2, 560), "Peetu", font=ImageFont.truetype(FONT, 76), fill="white", anchor="mm")
    d.text((W / 2, 630), "The AI workspace for engineering consultancies.", font=ImageFont.truetype(FONT, 34), fill=(178, 184, 192), anchor="mm")
    d.text((W / 2, 720), "Built on Forge       Teamwork Graph read + write       Rovo agents + MCP", font=ImageFont.truetype(FONT, 26), fill=(140, 148, 158), anchor="mm")
    card.save(os.path.join(OUT, "endcard.png"))
    items.append(("endcard.png", "0", "0", END_CARD, 9999))
    json.dump([[p, x, y, a, b] for p, x, y, a, b in items], open(os.path.join(OUT, "items.json"), "w"))
    json.dump(caps, open(os.path.join(OUT, "captions.json"), "w"), indent=0)
    srt = []
    for n, (a, b, t) in enumerate(caps, 1):
        ts = lambda s: f"{int(s//3600):02d}:{int(s%3600//60):02d}:{int(s%60):02d},{int(s*1000%1000):03d}"
        srt.append(f"{n}\n{ts(a)} --> {ts(b)}\n{t}\n")
    open(os.path.join(HERE, "peetu-demo-captions.srt"), "w").write("\n".join(srt))
    print(len(caps), "captions,", len(items), "overlays")

main()
