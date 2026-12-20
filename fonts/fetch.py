"""Refresh the companion fonts. Run with python3 and fonttools[woff] installed."""
from pathlib import Path
from subprocess import run
from urllib.parse import quote

from fontTools.ttLib import TTFont

ROOT = Path(__file__).parent
ALLO = "joshpuckett/allo/966975b4ea954dcdbb8eabd15e4fbfa313433775"
GOOGLE = "google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl"


def fetch(source, name, target):
    url = f"https://raw.githubusercontent.com/{source}/{quote(name)}"
    run(["curl", "-fsSL", "--retry", "3", url, "-o", target], check=True)


dest = ROOT / "allo"
dest.mkdir(exist_ok=True)
fetch(ALLO, "OFL.txt", dest / "OFL.txt")
for folder, ext in [("variable", "ttf"), ("webfonts", "woff2")]:
    fetch(ALLO, f"fonts/{folder}/AlloVariable.{ext}", dest / f"AlloVariable.{ext}")

def companion(family, filename, output):
    dest = ROOT / family.lower()
    dest.mkdir(exist_ok=True)
    source = f"{GOOGLE}/{family.lower()}"
    if not (dest / "OFL.txt").exists():
        fetch(source, "OFL.txt", dest / "OFL.txt")
    file = dest / f"{output}.ttf"
    fetch(source, f"{filename}.ttf", file)
    font = TTFont(file, recalcTimestamp=False)
    font.flavor = "woff2"
    font.save(file.with_suffix(".woff2"))


for family in ("Inter", "Newsreader"):
    for style in ("", "-Italic"):
        companion(family, f"{family}{style}[opsz,wght]", f"{family}{style}-Variable")
for style in ("Regular", "Medium", "Italic", "MediumItalic"):
    companion("IBMPlexMono", f"IBMPlexMono-{style}", f"IBMPlexMono-{style}")
