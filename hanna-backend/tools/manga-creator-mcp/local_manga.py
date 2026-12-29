"""Local-only creator-owned manga assembly; never calls a model or provider."""
import hashlib
import json
import os
import re
import tempfile
import uuid
import warnings
import zipfile
from io import BytesIO
from pathlib import Path
from xml.etree.ElementTree import Element, SubElement, tostring

from PIL import Image, ImageDraw, ImageFont, ImageOps
from pypdf import PdfWriter

LAYOUTS = {
    "single": (1, 1), "two-horizontal": (2, 1), "two-vertical": (1, 2),
    "three-strip": (3, 1), "four-grid": (2, 2), "six-grid": (3, 2),
}
PAGE_MM = {"B5": (182, 257), "A4": (210, 297), "US-comic": (168, 260)}
MAX_PAGES = 12
MAX_BYTES = 15 * 1024 * 1024
MAX_PIXELS = 20_000_000
ID = re.compile(r"^[a-f0-9]{32}$")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def root():
    # Explicit owner-selected local directory; no network access.
    path = os.environ.get("HANA_MANGA_WORKSPACE")
    if not path:
        raise ValueError("Set HANA_MANGA_WORKSPACE to a private local folder first")
    p = Path(path).expanduser().resolve()
    p.mkdir(parents=True, exist_ok=True)
    for part in ("inbox", "projects", "assets", "exports"):
        (p / part).mkdir(exist_ok=True)
        if (p / part).is_symlink():
            raise ValueError("Workspace subfolders cannot be symlinks")
    return p


def checked_id(value):
    if not isinstance(value, str) or not ID.fullmatch(value):
        raise ValueError("Invalid project/page identifier")
    return value


def atomic(path, data):
    fd, tmp = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def load(manga_id):
    path = root() / "projects" / (checked_id(manga_id) + ".json")
    if not path.is_file() or path.is_symlink():
        raise ValueError("Manga project not found")
    return json.loads(path.read_text(encoding="utf-8"))


def save(project):
    path = root() / "projects" / (checked_id(project["id"]) + ".json")
    atomic(path, json.dumps(project, ensure_ascii=False, indent=2).encode())


def bounded(value, label, limit):
    if not isinstance(value, str) or len(value) > limit:
        raise ValueError(f"{label} must be text of at most {limit} characters")
    return value


def get_page(p, page_id):
    checked_id(page_id)
    for page in p["pages"]:
        if page["id"] == page_id:
            return page
    raise ValueError("Page not found")


def panel_check(page, index):
    if type(index) is not int or not 0 <= index < page["count"]:
        raise ValueError("Panel index is zero-based and must be within the layout")


def create_manga(title, author="AFROMATIONS Studios", reading_direction="rtl", page_size="B5"):
    if reading_direction not in ("rtl", "ltr") or page_size not in PAGE_MM:
        raise ValueError("Unsupported reading direction or page size")
    title = bounded(title, "title", 150).strip()
    if not title:
        raise ValueError("Title is required")
    p = {"schema": 1, "id": uuid.uuid4().hex, "title": title,
         "author": bounded(author, "author", 150), "reading_direction": reading_direction,
         "page_size": page_size, "pages": [], "status": "draft"}
    save(p)
    return {"manga_id": p["id"], "title": title, "reading_direction": reading_direction,
            "status": "draft", "local_only": True}


def add_page(manga_id, layout="four-grid", bleed=True):
    p = load(manga_id)
    if layout not in LAYOUTS:
        raise ValueError("Unsupported layout; select one of " + ", ".join(LAYOUTS))
    if len(p["pages"]) >= MAX_PAGES:
        raise ValueError("Local pilot supports up to 12 pages")
    rows, cols = LAYOUTS[layout]
    page = {"id": uuid.uuid4().hex, "number": len(p["pages"]) + 1, "layout": layout,
            "count": rows * cols, "bleed": bool(bleed), "panels": {}}
    p["pages"].append(page)
    save(p)
    return {"page_id": page["id"], "page_number": page["number"], "panel_count": page["count"],
            "reading_direction": p["reading_direction"]}


def read_art(relative, rights_confirmed):
    if rights_confirmed is not True:
        raise ValueError("Artist must confirm rights for this original artwork")
    if not isinstance(relative, str) or not relative or len(relative) > 250:
        raise ValueError("Provide artwork filename relative to workspace/inbox")
    inbox = root() / "inbox"
    raw = Path(relative)
    if raw.is_absolute() or ".." in raw.parts or raw.suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp"):
        raise ValueError("Only relative PNG/JPEG/WebP inbox paths are allowed")
    path = (inbox / raw).resolve()
    if not path.is_relative_to(inbox.resolve()) or not path.is_file():
        raise ValueError("Art file must exist in the private inbox")
    if path.stat().st_size > MAX_BYTES:
        raise ValueError("Art exceeds 15 MB")
    data = path.read_bytes()
    if len(data) > MAX_BYTES:
        raise ValueError("Art exceeds 15 MB")
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(BytesIO(data)) as image:
            if image.format not in ("PNG", "JPEG", "WEBP") or image.width * image.height > MAX_PIXELS:
                raise ValueError("Unsupported art format or dimensions")
            if getattr(image, "n_frames", 1) != 1:
                raise ValueError("Use a still image")
            image.verify()
    sha = digest(data)
    # Keep exact original bytes; all derivatives strip EXIF.
    target = root() / "assets" / sha
    if target.is_symlink():
        raise ValueError("Invalid stored asset")
    if not target.exists():
        atomic(target, data)
    elif digest(target.read_bytes()) != sha:
        raise ValueError("Stored original integrity mismatch")
    return {"sha256": sha, "filename": raw.name, "rights_confirmed": True}


def add_panel(manga_id, page_id, panel_index, art_prompt="", dialogue="", sfx="", emotion="neutral",
              art_file=None, rights_confirmed=False, fit="contain"):
    p = load(manga_id)
    page = get_page(p, page_id)
    panel_check(page, panel_index)
    if fit not in ("contain", "cover"):
        raise ValueError("Art fit must be contain or cover")
    old = page["panels"].get(str(panel_index), {})
    art = read_art(art_file, rights_confirmed) if art_file else old.get("art")
    page["panels"][str(panel_index)] = {
        "index": panel_index, "art": art, "art_prompt": bounded(art_prompt, "prompt", 2000),
        "dialogue": bounded(dialogue, "dialogue", 240), "sfx": bounded(sfx, "sfx", 40),
        "emotion": bounded(emotion, "emotion", 100), "fit": fit, "bubbles": old.get("bubbles", []),
    }
    save(p)
    return {"page_id": page_id, "panel_index": panel_index, "status": "art_ready" if art else "planned",
            "art_sha256": art["sha256"] if art else None, "image_generated": False}


def add_text_bubble(manga_id, page_id, panel_index, text, bubble_type="speech", position="top-right", language="ja"):
    p = load(manga_id)
    page = get_page(p, page_id)
    panel_check(page, panel_index)
    panel = page["panels"].get(str(panel_index))
    if not panel:
        raise ValueError("Add the panel first")
    if bubble_type not in ("speech", "thought", "narration", "sfx", "whisper", "shout") or position not in (
        "top-right", "top-left", "bottom-right", "bottom-left"
    ) or language not in ("ja", "en", "es"):
        raise ValueError("Unsupported bubble type, position or language")
    if len(panel["bubbles"]) >= 3:
        raise ValueError("At most 3 explicit bubbles per panel")
    if any(b["position"] == position for b in panel["bubbles"]):
        raise ValueError("One bubble per corner; edit the text instead of stacking")
    panel["bubbles"].append({"text": bounded(text, "bubble", 240), "type": bubble_type,
                             "position": position, "language": language})
    save(p)
    return {"status": "saved", "panel_index": panel_index, "position": position}


def panel_boxes(page, direction, width, height):
    rows, cols = LAYOUTS[page["layout"]]
    pad = max(12, width // 35)
    gutter = max(8, width // 75)
    pw = (width - 2 * pad - (cols - 1) * gutter) // cols
    ph = (height - 2 * pad - (rows - 1) * gutter) // rows
    for row in range(rows):
        columns = range(cols - 1, -1, -1) if direction == "rtl" else range(cols)
        for col in columns:
            x = pad + col * (pw + gutter)
            y = pad + row * (ph + gutter)
            yield x, y, x + pw, y + ph


def draw_text(draw, text, box, side, size):
    if not text:
        return
    # Pilot has Latin-script lettering. Never silently output missing Japanese glyphs.
    if any(ord(c) > 255 and c not in "’‘“”—–…" for c in text):
        raise ValueError("Pilot lettering supports English/Spanish. Japanese vertical lettering requires a separate verified font workflow.")
    try:
        font = ImageFont.truetype("DejaVuSans.ttf", size)
    except OSError:
        font = ImageFont.load_default(size=size)
    x0, y0, x1, y1 = box
    max_width = (x1 - x0) * 0.72
    words = text.split()
    lines = []
    line = ""
    for word in words:
        candidate = (line + " " + word).strip()
        if draw.textlength(word, font=font) > max_width:
            raise ValueError("Lettering is too long for the panel; shorten the word or use a larger panel")
        if line and draw.textlength(candidate, font=font) > max_width:
            lines.append(line)
            line = word
        else:
            line = candidate
    if line:
        lines.append(line)
    wrapped = "\n".join(lines)
    bounds = draw.multiline_textbbox((0, 0), wrapped, font=font, spacing=size // 4)
    bw, bh = bounds[2] - bounds[0] + size, bounds[3] - bounds[1] + size
    if bw >= x1-x0 or bh >= (y1-y0) * 0.42:
        raise ValueError("Lettering does not fit; shorten the line or change layout")
    bx = x1 - bw - size // 2 if "right" in side else x0 + size // 2
    by = y1 - bh - size // 2 if "bottom" in side else y0 + size // 2
    draw.rounded_rectangle((bx, by, bx+bw, by+bh), radius=size//2, fill="white", outline="black", width=max(1,size//12))
    draw.multiline_text((bx+size//2, by+size//2-bounds[1]), wrapped, fill="black", font=font, spacing=size//4)


def page_image(project, page, dpi=300):
    if type(dpi) is not int or not 72 <= dpi <= 300:
        raise ValueError("DPI must be an integer between 72 and 300")
    missing = [i for i in range(page["count"]) if not page["panels"].get(str(i), {}).get("art")]
    if missing:
        raise ValueError(f"Missing actual artwork for panel(s) {missing}; no render was made")
    wmm, hmm = PAGE_MM[project["page_size"]]
    w, h = round(wmm * dpi / 25.4), round(hmm * dpi / 25.4)
    output = Image.new("RGB", (w, h), "white")
    draw = ImageDraw.Draw(output)
    for i, box in enumerate(panel_boxes(page, project["reading_direction"], w, h)):
        panel = page["panels"][str(i)]
        sha = panel["art"]["sha256"]
        if not re.fullmatch(r"[a-f0-9]{64}", sha):
            raise ValueError("Invalid art hash")
        asset = root() / "assets" / sha
        if asset.is_symlink():
            raise ValueError("Invalid stored asset")
        data = asset.read_bytes()
        if digest(data) != sha:
            raise ValueError("Stored artwork failed checksum")
        x0, y0, x1, y1 = box
        with Image.open(BytesIO(data)) as im:
            src = ImageOps.exif_transpose(im).convert("RGBA")
            if panel.get("fit") == "cover":
                contained = ImageOps.fit(src, (x1-x0, y1-y0), method=Image.Resampling.LANCZOS)
            else:
                contained = ImageOps.contain(src, (x1-x0, y1-y0), method=Image.Resampling.LANCZOS)
            output.paste(contained, (x0+(x1-x0-contained.width)//2, y0+(y1-y0-contained.height)//2), contained)
        draw.rectangle(box, outline="black", width=max(2, w//500))
        entries = [(panel.get("dialogue"), "top-right" if project["reading_direction"]=="rtl" else "top-left"),
                   (panel.get("sfx"), "bottom-left")]
        entries += [(b["text"], b["position"]) for b in panel.get("bubbles", [])]
        occupied = set()
        for text, side in entries:
            if text:
                if side in occupied:
                    raise ValueError("Two lettering elements overlap; choose another corner")
                occupied.add(side)
                draw_text(draw, text, box, side, max(12, w//65))
    return output


def output_dir(manga_id):
    path = root() / "exports" / checked_id(manga_id)
    path.mkdir(exist_ok=True)
    if path.is_symlink():
        raise ValueError("Invalid export directory")
    return path


def render_page(manga_id, page_id, output_format="png", dpi=300):
    if output_format not in ("png", "jpeg"):
        raise ValueError("Page output must be PNG or JPEG")
    p = load(manga_id)
    page = get_page(p, page_id)
    im = page_image(p, page, dpi)
    data = BytesIO()
    im.save(data, format=output_format.upper(), dpi=(dpi, dpi))
    path = output_dir(manga_id) / f"page_{page['number']:03d}.{output_format}"
    atomic(path, data.getvalue())
    return {"status": "rendered", "output": str(path), "sha256": digest(data.getvalue()),
            "width": im.width, "height": im.height, "reading_direction": p["reading_direction"]}


def export_manga(manga_id, output_format="pdf"):
    if output_format not in ("pdf", "cbz"):
        raise ValueError("Export must be PDF or CBZ")
    p = load(manga_id)
    if not p["pages"]:
        raise ValueError("Add a page first")
    # No claim of export until all pages have rendered and bytes are saved.
    filename = "chapter." + output_format
    dest = output_dir(manga_id) / filename
    with tempfile.TemporaryDirectory(dir=dest.parent) as stage:
        temp = Path(stage) / filename
        if output_format == "cbz":
            with zipfile.ZipFile(temp, "w", zipfile.ZIP_DEFLATED) as archive:
                for page in p["pages"]:
                    buf = BytesIO()
                    page_image(p, page).save(buf, format="PNG", dpi=(300,300))
                    archive.writestr(f"page_{page['number']:03d}.png", buf.getvalue())
                info = Element("ComicInfo")
                SubElement(info, "Title").text = p["title"]
                SubElement(info, "Writer").text = p["author"]
                SubElement(info, "Manga").text = "YesAndRightToLeft" if p["reading_direction"]=="rtl" else "No"
                archive.writestr("ComicInfo.xml", tostring(info, encoding="utf-8", xml_declaration=True))
        else:
            writer = PdfWriter()
            writer.add_metadata({"/Title": p["title"], "/Author": p["author"]})
            prefs = writer.create_viewer_preferences()
            prefs.direction = "/R2L" if p["reading_direction"] == "rtl" else "/L2R"
            # PDF page numbers remain chronological; reading direction controls binding.
            writer.page_layout = "/TwoPageRight" if p["reading_direction"] == "rtl" else "/TwoPageLeft"
            for page in p["pages"]:
                part = Path(stage) / f"{page['number']:03d}.pdf"
                page_image(p, page).save(part, "PDF", resolution=300)
                writer.append(str(part))
            with temp.open("wb") as file:
                writer.write(file)
            writer.close()
        os.replace(temp, dest)
    sha = digest(dest.read_bytes())
    return {"status": "exported", "output": str(dest), "sha256": sha, "pages": len(p["pages"]),
            "reading_direction": p["reading_direction"], "binding": "right" if p["reading_direction"]=="rtl" else "left",
            "published": False, "spend": 0}
