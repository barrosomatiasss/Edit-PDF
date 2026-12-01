import io
import os
import re
import sys
import json
import base64
import tempfile

try:
    import pymupdf as fitz
except ImportError:
    import fitz  # type: ignore


def get_backend_root_dir() -> str:
    """Devuelve la carpeta base del motor (compatible con desarrollo y con ejecutable PyInstaller)."""
    if getattr(sys, "frozen", False):
        return getattr(sys, "_MEIPASS", os.path.dirname(sys.executable))
    return os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def int_color_to_hex(color_int: int) -> str:
    """Convierte el entero sRGB de PyMuPDF a formato hexadecimal #RRGGBB."""
    r = (color_int >> 16) & 255
    g = (color_int >> 8) & 255
    b = color_int & 255
    return f"#{r:02x}{g:02x}{b:02x}"


def hex_to_rgb_normalized(hex_color: str) -> tuple[float, float, float]:
    """Convierte un color hexadecimal (#RRGGBB) a tupla RGB de 0.0 a 1.0 para PyMuPDF."""
    color = (hex_color or "#000000").lstrip("#")
    if len(color) != 6:
        return (0.0, 0.0, 0.0)
    r = int(color[0:2], 16) / 255.0
    g = int(color[2:4], 16) / 255.0
    b = int(color[4:6], 16) / 255.0
    return (r, g, b)


def strip_subset_prefix(font_name: str) -> str:
    """Elimina el prefijo de subset de 6 letras mayúsculas (ej. 'ABCDEE+Ubuntu-Bold' -> 'Ubuntu-Bold')."""
    return re.sub(r"^[A-Z]{6}\+", "", font_name or "Helvetica")


def map_pdf_font_to_standard(font_name: str, flags: int = 0) -> str:
    """
    Mapea la fuente interna del PDF a la familia tipográfica Base-14 de respaldo
    conservando negrita y cursiva.
    """
    clean = (font_name or "").lower()
    is_bold = any(k in clean for k in ["bold", "black", "heavy", "demi"]) or bool(flags & 16)
    is_italic = any(k in clean for k in ["italic", "oblique"]) or bool(flags & 2)

    if any(k in clean for k in ["times", "georgia", "garamond", "serif", "cambria", "palatino", "caladea"]):
        if is_bold and is_italic:
            return "tibi"
        if is_bold:
            return "tibo"
        if is_italic:
            return "tiit"
        return "tiro"

    if any(k in clean for k in ["courier", "consolas", "mono", "menlo", "fira"]):
        if is_bold and is_italic:
            return "cobi"
        if is_bold:
            return "cobo"
        if is_italic:
            return "coit"
        return "cour"

    if is_bold and is_italic:
        return "hebi"
    if is_bold:
        return "hebo"
    if is_italic:
        return "heit"
    return "helv"


# Mapa multiplataforma (Windows nativo, fuentes incluidas en el paquete y Linux) para máxima fidelidad tipográfica
def _get_font_candidates_map() -> dict:
    base_dir = get_backend_root_dir()
    bundled_fonts = os.path.join(base_dir, "fonts")
    win_fonts = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")

    return {
        "ubuntu": {
            (False, False): [
                os.path.join(bundled_fonts, "Ubuntu-R.ttf"),
                "/usr/share/fonts/truetype/ubuntu/Ubuntu-R.ttf",
            ],
            (True, False): [
                os.path.join(bundled_fonts, "Ubuntu-B.ttf"),
                "/usr/share/fonts/truetype/ubuntu/Ubuntu-B.ttf",
            ],
            (False, True): [
                os.path.join(bundled_fonts, "Ubuntu-RI.ttf"),
                "/usr/share/fonts/truetype/ubuntu/Ubuntu-RI.ttf",
            ],
            (True, True): [
                os.path.join(bundled_fonts, "Ubuntu-BI.ttf"),
                "/usr/share/fonts/truetype/ubuntu/Ubuntu-BI.ttf",
            ],
        },
        "calibri": {
            (False, False): [
                os.path.join(win_fonts, "calibri.ttf"),
                "/usr/share/fonts/truetype/crosextra/Carlito-Regular.ttf",
            ],
            (True, False): [
                os.path.join(win_fonts, "calibrib.ttf"),
                "/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf",
            ],
            (False, True): [
                os.path.join(win_fonts, "calibrii.ttf"),
                "/usr/share/fonts/truetype/crosextra/Carlito-Italic.ttf",
            ],
            (True, True): [
                os.path.join(win_fonts, "calibriz.ttf"),
                "/usr/share/fonts/truetype/crosextra/Carlito-BoldItalic.ttf",
            ],
        },
        "cambria": {
            (False, False): [
                os.path.join(win_fonts, "cambria.ttc"),
                os.path.join(win_fonts, "georgia.ttf"),
                "/usr/share/fonts/truetype/crosextra/Caladea-Regular.ttf",
            ],
            (True, False): [
                os.path.join(win_fonts, "cambriab.ttf"),
                os.path.join(win_fonts, "georgiab.ttf"),
                "/usr/share/fonts/truetype/crosextra/Caladea-Bold.ttf",
            ],
            (False, True): [
                os.path.join(win_fonts, "cambriai.ttf"),
                os.path.join(win_fonts, "georgiai.ttf"),
                "/usr/share/fonts/truetype/crosextra/Caladea-Italic.ttf",
            ],
            (True, True): [
                os.path.join(win_fonts, "cambriaz.ttf"),
                os.path.join(win_fonts, "georgiaz.ttf"),
                "/usr/share/fonts/truetype/crosextra/Caladea-BoldItalic.ttf",
            ],
        },
        "serif": {
            (False, False): [
                os.path.join(win_fonts, "times.ttf"),
                os.path.join(win_fonts, "georgia.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationSerif-Regular.ttf",
            ],
            (True, False): [
                os.path.join(win_fonts, "timesbd.ttf"),
                os.path.join(win_fonts, "georgiab.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationSerif-Bold.ttf",
            ],
            (False, True): [
                os.path.join(win_fonts, "timesi.ttf"),
                os.path.join(win_fonts, "georgiai.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationSerif-Italic.ttf",
            ],
            (True, True): [
                os.path.join(win_fonts, "timesbi.ttf"),
                os.path.join(win_fonts, "georgiaz.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationSerif-BoldItalic.ttf",
            ],
        },
        "mono": {
            (False, False): [
                os.path.join(win_fonts, "consola.ttf"),
                os.path.join(win_fonts, "cour.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationMono-Regular.ttf",
            ],
            (True, False): [
                os.path.join(win_fonts, "consolab.ttf"),
                os.path.join(win_fonts, "courbd.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationMono-Bold.ttf",
            ],
            (False, True): [
                os.path.join(win_fonts, "consolai.ttf"),
                os.path.join(win_fonts, "couri.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationMono-Italic.ttf",
            ],
            (True, True): [
                os.path.join(win_fonts, "consolaz.ttf"),
                os.path.join(win_fonts, "courbi.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationMono-BoldItalic.ttf",
            ],
        },
        "sans": {
            (False, False): [
                os.path.join(win_fonts, "arial.ttf"),
                os.path.join(win_fonts, "segoeui.ttf"),
                os.path.join(bundled_fonts, "Ubuntu-R.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            ],
            (True, False): [
                os.path.join(win_fonts, "arialbd.ttf"),
                os.path.join(win_fonts, "segoeuib.ttf"),
                os.path.join(bundled_fonts, "Ubuntu-B.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            ],
            (False, True): [
                os.path.join(win_fonts, "ariali.ttf"),
                os.path.join(win_fonts, "segoeuii.ttf"),
                os.path.join(bundled_fonts, "Ubuntu-RI.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationSans-Italic.ttf",
            ],
            (True, True): [
                os.path.join(win_fonts, "arialbi.ttf"),
                os.path.join(win_fonts, "segoeuiz.ttf"),
                os.path.join(bundled_fonts, "Ubuntu-BI.ttf"),
                "/usr/share/fonts/truetype/liberation2/LiberationSans-BoldItalic.ttf",
            ],
        },
    }


def find_matching_system_ttf(font_name: str, flags: int = 0) -> str | None:
    """
    Devuelve la ruta al archivo .ttf completo del sistema o paquete con soporte Unicode total
    (tildes, ñ, símbolos) que mejor corresponde a la fuente original del PDF.
    """
    clean = (font_name or "").lower()
    is_bold = any(k in clean for k in ["bold", "black", "heavy", "demi", "-b", "medium"]) or bool(flags & 16)
    is_italic = any(k in clean for k in ["italic", "oblique", "-i", "-ri", "-bi"]) or bool(flags & 2)

    if "ubuntu" in clean:
        family_key = "ubuntu"
    elif "calibri" in clean or "carlito" in clean:
        family_key = "calibri"
    elif "cambria" in clean or "caladea" in clean:
        family_key = "cambria"
    elif any(k in clean for k in ["times", "georgia", "garamond", "serif", "palatino"]):
        family_key = "serif"
    elif any(k in clean for k in ["courier", "consolas", "mono", "menlo"]):
        family_key = "mono"
    else:
        family_key = "sans"

    font_map = _get_font_candidates_map()
    candidates = font_map.get(family_key, {}).get((is_bold, is_italic), [])
    if not candidates:
        candidates = font_map.get(family_key, {}).get((is_bold, False), [])
    for path in candidates:
        if os.path.exists(path):
            return path

    # Respaldo general Sans
    for path in font_map["sans"].get((is_bold, False), []):
        if os.path.exists(path):
            return path
    return None


def extract_embedded_fonts_map(doc: fitz.Document) -> dict[str, bytes]:
    """
    Extrae los binarios de las fuentes embebidas en el documento PDF (TTF/OTF/CFF)
    indexados por su nombre limpio sin prefijo de subset.
    """
    fonts_bytes: dict[str, bytes] = {}
    seen_xrefs: set[int] = set()

    for page in doc:
        for f_info in page.get_fonts(full=True):
            xref = f_info[0]
            if not xref or xref in seen_xrefs:
                continue
            seen_xrefs.add(xref)
            try:
                basename, ext, _, content = doc.extract_font(xref)
                if content and ext in ("ttf", "otf", "cff") and len(content) > 100:
                    clean_name = strip_subset_prefix(basename or f_info[3])
                    if clean_name and clean_name not in fonts_bytes:
                        fonts_bytes[clean_name] = content
            except Exception:
                continue

    return fonts_bytes


def extract_pdf_text_spans(pdf_bytes: bytes) -> dict:
    """
    Extrae cada línea de texto del PDF con sus coordenadas exactas (bbox),
    fuente, tamaño, color, línea base alfabética (origin) y las fuentes embebidas en base64.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    pages_data = []

    raw_fonts = extract_embedded_fonts_map(doc)
    embedded_fonts_b64 = {
        name: base64.b64encode(data).decode("ascii")
        for name, data in raw_fonts.items()
    }

    for page_idx, page in enumerate(doc):
        rect = page.rect
        w, h = rect.width, rect.height
        text_dict = page.get_text("dict")
        spans_list = []
        span_counter = 0

        for block in text_dict.get("blocks", []):
            if block.get("type") != 0:
                continue
            for line in block.get("lines", []):
                line_spans = [s for s in line.get("spans", []) if s.get("text", "").strip()]
                if not line_spans:
                    continue

                first = line_spans[0]
                combined_text = "".join(s.get("text", "") for s in line_spans)
                if not combined_text.strip():
                    continue

                x0 = min(float(s["bbox"][0]) for s in line_spans)
                y0 = min(float(s["bbox"][1]) for s in line_spans)
                x1 = max(float(s["bbox"][2]) for s in line_spans)
                y1 = max(float(s["bbox"][3]) for s in line_spans)
                origin = first.get("origin", [x0, y1])

                font_name = strip_subset_prefix(first.get("font", "Helvetica"))
                font_size = round(float(first.get("size", 12.0)), 2)
                flags = int(first.get("flags", 0))
                color_hex = int_color_to_hex(int(first.get("color", 0)))

                span_counter += 1
                spans_list.append(
                    {
                        "id": f"p{page_idx + 1}_s{span_counter}",
                        "pageNumber": page_idx + 1,
                        "originalText": combined_text,
                        "text": combined_text,
                        "bbox": [round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)],
                        "origin": [round(float(origin[0]), 2), round(float(origin[1]), 2)],
                        "xPercent": round((x0 / w) * 100, 3),
                        "yPercent": round((y0 / h) * 100, 3),
                        "widthPercent": round(((x1 - x0) / w) * 100, 3),
                        "heightPercent": round(((y1 - y0) / h) * 100, 3),
                        "fontName": font_name,
                        "fontSize": font_size,
                        "flags": flags,
                        "color": color_hex,
                    }
                )

        pages_data.append(
            {
                "pageNumber": page_idx + 1,
                "width": round(w, 2),
                "height": round(h, 2),
                "spans": spans_list,
            }
        )

    doc.close()
    return {
        "totalPages": len(pages_data),
        "pages": pages_data,
        "embeddedFonts": embedded_fonts_b64,
    }


def _apply_edits_to_doc(doc: fitz.Document, modifications: list[dict]) -> None:
    """
    Aplica las modificaciones de texto in-situ sobre una instancia abierta de `fitz.Document`
    usando eliminación vectorial exacta de glifos y re-inserción con la fuente original embebida
    o el archivo TrueType completo equivalente del sistema.
    """
    embedded_fonts = extract_embedded_fonts_map(doc)

    mods_by_page: dict[int, list[dict]] = {}
    for mod in modifications:
        p_idx = max(0, int(mod.get("pageNumber", 1)) - 1)
        if p_idx < len(doc):
            mods_by_page.setdefault(p_idx, []).append(mod)

    for page_idx, page_mods in mods_by_page.items():
        page = doc[page_idx]
        page_width = page.rect.width

        for mod in page_mods:
            bbox = mod.get("bbox")
            origin = mod.get("origin")
            font_size = float(mod.get("fontSize", 12.0))
            orig_text = mod.get("originalText", "")
            has_desc = bool(re.search(r"[gjpqy,;()Q]", orig_text))

            if bbox and len(bbox) == 4:
                if origin and len(origin) == 2:
                    oy = float(origin[1])
                    ry0 = max(float(bbox[1]), oy - font_size * 0.72)
                    ry1 = min(float(bbox[3]), oy + font_size * (0.20 if has_desc else 0.04))
                else:
                    h = float(bbox[3]) - float(bbox[1])
                    ry0 = float(bbox[1]) + h * 0.15
                    ry1 = float(bbox[3]) - h * 0.15

                redact_rect = fitz.Rect(float(bbox[0]), ry0, float(bbox[2]), ry1)
                page.add_redact_annot(redact_rect, fill=False)

        page.apply_redactions(
            images=fitz.PDF_REDACT_IMAGE_NONE,
            graphics=fitz.PDF_REDACT_LINE_ART_NONE,
        )

        for idx_m, mod in enumerate(page_mods):
            new_text = mod.get("text", "")
            if not new_text:
                continue

            bbox = mod.get("bbox", [0, 0, 0, 0])
            origin = mod.get("origin")
            font_size = float(mod.get("fontSize", 12.0))
            font_name = strip_subset_prefix(mod.get("fontName", "Helvetica"))
            flags = int(mod.get("flags", 0))
            color_rgb = hex_to_rgb_normalized(mod.get("color", "#000000"))

            if origin and len(origin) == 2:
                x_pos = float(origin[0])
                y_pos = float(origin[1])
            else:
                x_pos = float(bbox[0])
                y_pos = float(bbox[3]) - (font_size * 0.15)

            max_available_width = max(20.0, page_width - x_pos - 12.0)

            # 1. Intentar primero con el binario exacto de la fuente embebida en el PDF si contiene todos los glifos
            inserted = False
            if font_name in embedded_fonts:
                try:
                    f_buf = embedded_fonts[font_name]
                    fitz_font = fitz.Font(fontbuffer=f_buf)
                    if all(fitz_font.has_glyph(ord(ch)) > 0 for ch in new_text if not ch.isspace()):
                        text_w = fitz_font.text_length(new_text, fontsize=font_size)
                        eff_size = (
                            max(6.0, font_size * (max_available_width / text_w))
                            if text_w > max_available_width and text_w > 0
                            else font_size
                        )
                        custom_tag = f"emb_{page_idx}_{idx_m}"
                        page.insert_font(fontname=custom_tag, fontbuffer=f_buf)
                        page.insert_text(
                            fitz.Point(x_pos, y_pos),
                            new_text,
                            fontsize=eff_size,
                            fontname=custom_tag,
                            color=color_rgb,
                            overlay=True,
                        )
                        inserted = True
                except Exception:
                    inserted = False

            # 2. Si el subset embebido no tenía alguna letra nueva, usar el archivo .ttf completo del sistema (Ubuntu, Carlito/Calibri, Liberation, etc.)
            if not inserted:
                sys_ttf = find_matching_system_ttf(font_name, flags)
                if sys_ttf:
                    try:
                        fitz_font = fitz.Font(fontfile=sys_ttf)
                        text_w = fitz_font.text_length(new_text, fontsize=font_size)
                        eff_size = (
                            max(6.0, font_size * (max_available_width / text_w))
                            if text_w > max_available_width and text_w > 0
                            else font_size
                        )
                        custom_tag = f"sys_{page_idx}_{idx_m}"
                        page.insert_font(fontname=custom_tag, fontfile=sys_ttf)
                        page.insert_text(
                            fitz.Point(x_pos, y_pos),
                            new_text,
                            fontsize=eff_size,
                            fontname=custom_tag,
                            color=color_rgb,
                            overlay=True,
                        )
                        inserted = True
                    except Exception:
                        inserted = False

            # 3. Respaldo final Base-14
            if not inserted:
                mapped_font = map_pdf_font_to_standard(font_name, flags)
                text_width = fitz.get_text_length(
                    new_text, fontname=mapped_font, fontsize=font_size
                )
                effective_font_size = (
                    max(6.0, font_size * (max_available_width / text_width))
                    if text_width > max_available_width and text_width > 0
                    else font_size
                )
                page.insert_text(
                    fitz.Point(x_pos, y_pos),
                    new_text,
                    fontsize=effective_font_size,
                    fontname=mapped_font,
                    color=color_rgb,
                    overlay=True,
                )


def apply_pdf_edits(pdf_bytes: bytes, modifications_json: str) -> bytes:
    """Aplica las ediciones vectoriales al PDF y devuelve los bytes del nuevo documento PDF."""
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    modifications = json.loads(modifications_json or "[]")
    _apply_edits_to_doc(doc, modifications)

    output_buffer = io.BytesIO()
    doc.save(output_buffer, garbage=4, deflate=True)
    doc.close()
    return output_buffer.getvalue()


def render_edited_page_preview(
    pdf_bytes: bytes,
    page_number: int,
    modifications_json: str,
) -> bytes:
    """
    Aplica en memoria las modificaciones sobre la página indicada y la renderiza
    directamente con el motor nativo C++ de MuPDF a alta resolución (PNG) para que
    el visor del frontend muestre una previsualización 100% exacta al PDF real.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    p_idx = max(0, min(len(doc) - 1, int(page_number) - 1))
    all_mods = json.loads(modifications_json or "[]")
    page_mods = [m for m in all_mods if int(m.get("pageNumber", 1)) == p_idx + 1]

    if page_mods:
        _apply_edits_to_doc(doc, page_mods)

    page = doc[p_idx]
    pix = page.get_pixmap(matrix=fitz.Matrix(2.2, 2.2), alpha=False)
    png_bytes = pix.tobytes("png")
    doc.close()
    return png_bytes


def parse_page_selection(range_str: str, total_pages: int) -> list[int]:
    """
    Convierte una cadena de selección de páginas (ej. 'all', '', '1-3, 5', '2')
    en una lista de índices de página base 0 válidos para PyMuPDF.
    """
    clean = (range_str or "").strip().lower()
    if not clean or clean == "all":
        return list(range(total_pages))

    selected: list[int] = []
    for part in clean.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            pieces = part.split("-", 1)
            try:
                start = max(1, int(pieces[0].strip()))
                end = min(total_pages, int(pieces[1].strip()))
                if start <= end:
                    for p in range(start, end + 1):
                        selected.append(p - 1)
                else:
                    for p in range(start, end - 1, -1):
                        if 1 <= p <= total_pages:
                            selected.append(p - 1)
            except ValueError:
                continue
        else:
            try:
                p = int(part)
                if 1 <= p <= total_pages:
                    selected.append(p - 1)
            except ValueError:
                continue

    return selected if selected else list(range(total_pages))


def merge_pdf_documents(
    files_bytes: list[bytes],
    page_ranges_json: str = "[]",
    rotations_json: str = "[]",
) -> bytes:
    """
    Une múltiples documentos PDF en el orden exacto recibido usando PyMuPDF.
    Soporta rangos de páginas personalizados y rotación opcional por cada documento.
    """
    try:
        page_ranges = json.loads(page_ranges_json or "[]")
    except Exception:
        page_ranges = []

    try:
        rotations = json.loads(rotations_json or "[]")
    except Exception:
        rotations = []

    merged_doc = fitz.open()

    for idx, pdf_data in enumerate(files_bytes):
        if not pdf_data:
            continue
        src_doc = fitz.open(stream=pdf_data, filetype="pdf")
        total_src = len(src_doc)
        if total_src == 0:
            src_doc.close()
            continue

        range_spec = page_ranges[idx] if idx < len(page_ranges) else "all"
        rotation_deg = int(rotations[idx]) if idx < len(rotations) else 0
        selected_indices = parse_page_selection(str(range_spec), total_src)

        for p_idx in selected_indices:
            merged_doc.insert_pdf(src_doc, from_page=p_idx, to_page=p_idx)
            if rotation_deg % 360 != 0:
                last_page = merged_doc[-1]
                last_page.set_rotation((last_page.rotation + rotation_deg) % 360)

        src_doc.close()

    output_buffer = io.BytesIO()
    merged_doc.save(output_buffer, garbage=4, deflate=True)
    merged_doc.close()
    return output_buffer.getvalue()


def crop_pdf_document(
    pdf_bytes: bytes,
    apply_to_all: bool = True,
    page_number: int = 1,
    top_percent: float = 0.0,
    right_percent: float = 0.0,
    bottom_percent: float = 0.0,
    left_percent: float = 0.0,
) -> bytes:
    """
    Recorta una página o todas las páginas del documento PDF ajustando su CropBox
    según los porcentajes (top, right, bottom, left) seleccionados visualmente por el usuario.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    total_pages = len(doc)

    top_p = max(0.0, min(85.0, float(top_percent)))
    bottom_p = max(0.0, min(85.0, float(bottom_percent)))
    left_p = max(0.0, min(85.0, float(left_percent)))
    right_p = max(0.0, min(85.0, float(right_percent)))

    if left_p + right_p >= 95.0 or top_p + bottom_p >= 95.0:
        doc.close()
        raise ValueError("El área de recorte seleccionada es demasiado pequeña.")

    target_indices = (
        list(range(total_pages))
        if apply_to_all
        else [max(0, min(total_pages - 1, int(page_number) - 1))]
    )

    for idx in target_indices:
        page = doc[idx]
        cb = page.cropbox
        w = cb.width
        h = cb.height

        new_x0 = cb.x0 + (left_p / 100.0) * w
        new_y0 = cb.y0 + (top_p / 100.0) * h
        new_x1 = cb.x1 - (right_p / 100.0) * w
        new_y1 = cb.y1 - (bottom_p / 100.0) * h

        if new_x1 > new_x0 + 10 and new_y1 > new_y0 + 10:
            page.set_cropbox(fitz.Rect(new_x0, new_y0, new_x1, new_y1))

    output_buffer = io.BytesIO()
    doc.save(output_buffer, garbage=4, deflate=True)
    doc.close()
    return output_buffer.getvalue()


_rapid_ocr_instance = None


def get_rapid_ocr_engine():
    """Inicializa y reutiliza en memoria la instancia de RapidOCR (ONNX Runtime)."""
    global _rapid_ocr_instance
    if _rapid_ocr_instance is None:
        try:
            from rapidocr import RapidOCR  # type: ignore

            _rapid_ocr_instance = RapidOCR()
        except ImportError:
            from rapidocr_onnxruntime import RapidOCR  # type: ignore

            _rapid_ocr_instance = RapidOCR()
    return _rapid_ocr_instance


def _preprocess_page_image_opencv(
    png_bytes: bytes,
    deskew: bool = True,
    enhance_contrast: bool = True,
) -> tuple[bytes, "np.ndarray"]:
    """
    Preprocesamiento avanzado de visión por computadora (OpenCV) a 300 DPI para maximizar la precisión del OCR:
    1. Eliminación de ruido de alta frecuencia conservando bordes de caracteres.
    2. Ecualización adaptativa de histograma limitada por contraste (CLAHE) + enfoque Unsharp Mask.
    3. Detección morfológica del ángulo de inclinación de renglones y enderezado bicúbico (Deskew).
    """
    import cv2
    import numpy as np

    arr = np.frombuffer(png_bytes, dtype=np.uint8)
    img_bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise ValueError("No se pudo decodificar la imagen de la página.")

    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

    # 1. Enderezado automático de alta precisión (Deskew)
    if deskew:
        try:
            # Invertir colores de modo que el texto sea brillante sobre fondo oscuro
            mean_val = float(np.mean(gray))
            if mean_val > 127:
                inv = 255 - gray
            else:
                inv = gray.copy()

            _, thresh = cv2.threshold(inv, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
            # Conectar caracteres horizontalmente para formar líneas de texto sólidas
            kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (30, 3))
            dilated = cv2.dilate(thresh, kernel, iterations=1)

            coords = np.column_stack(np.where(dilated > 0))
            if len(coords) > 250:
                rect = cv2.minAreaRect(coords)
                angle = rect[-1]
                if angle < -45:
                    angle = -(90 + angle)
                else:
                    angle = -angle

                # Solo rotar si hay una inclinación real de escaneo entre 0.35° y 14°
                if 0.35 <= abs(angle) <= 14.0:
                    h, w = gray.shape[:2]
                    center = (w // 2, h // 2)
                    M = cv2.getRotationMatrix2D(center, angle, 1.0)
                    gray = cv2.warpAffine(
                        gray,
                        M,
                        (w, h),
                        flags=cv2.INTER_CUBIC,
                        borderMode=cv2.BORDER_REPLICATE,
                    )
                    img_bgr = cv2.warpAffine(
                        img_bgr,
                        M,
                        (w, h),
                        flags=cv2.INTER_CUBIC,
                        borderMode=cv2.BORDER_REPLICATE,
                    )
        except Exception:
            pass

    # 2. Mejora de contraste adaptativo (CLAHE) + Reducción de ruido + Enfoque de contornos (Unsharp Mask)
    if enhance_contrast:
        try:
            # Filtro bilateral suave: limpia el grano del papel sin difuminar las aristas de las letras
            denoised = cv2.bilateralFilter(gray, d=5, sigmaColor=35, sigmaSpace=35)
            clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
            contrasted = clahe.apply(denoised)

            # Enfoque Unsharp Mask para definir tildes, puntos y letras pequeñas
            gaussian = cv2.GaussianBlur(contrasted, (0, 0), 1.2)
            sharpened = cv2.addWeighted(contrasted, 1.45, gaussian, -0.45, 0)
            gray = sharpened
        except Exception:
            pass

    ok, encoded_png = cv2.imencode(".png", gray)
    if not ok:
        return png_bytes, gray
    return encoded_png.tobytes(), gray


def _reconstruct_lines_from_boxes(
    detections: list[tuple[list[float], str, float]],
) -> tuple[str, float]:
    """
    Reconstruye el flujo natural de lectura (párrafos, columnas y líneas) a partir de las cajas
    detectadas [x0, y0, x1, y1], agrupando palabras de la misma línea horizontal y detectando
    saltos de párrafo reales por distancia vertical.
    """
    if not detections:
        return "", 0.0

    # Filtrar vacíos
    valid = [d for d in detections if d[1] and d[1].strip()]
    if not valid:
        return "", 0.0

    # Calcular altura media de línea
    heights = [max(6.0, d[0][3] - d[0][1]) for d in valid]
    median_h = sorted(heights)[len(heights) // 2]
    line_merge_tol = median_h * 0.48

    # Ordenar inicialmente por Y centro y luego por X0
    valid.sort(key=lambda d: ((d[0][1] + d[0][3]) / 2.0, d[0][0]))

    # Agrupar cajas que pertenecen a la misma línea horizontal
    lines: list[list[tuple[list[float], str, float]]] = []
    for item in valid:
        cy = (item[0][1] + item[0][3]) / 2.0
        if not lines:
            lines.append([item])
        else:
            prev_line = lines[-1]
            prev_cy = sum((x[0][1] + x[0][3]) / 2.0 for x in prev_line) / len(prev_line)
            if abs(cy - prev_cy) <= line_merge_tol:
                prev_line.append(item)
            else:
                lines.append([item])

    output_lines: list[str] = []
    all_scores: list[float] = []
    prev_bottom_y = None

    for line_items in lines:
        line_items.sort(key=lambda d: d[0][0])
        line_top_y = min(d[0][1] for d in line_items)
        line_bot_y = max(d[0][3] for d in line_items)
        line_h = max(8.0, line_bot_y - line_top_y)

        # Si hay un salto vertical mayor a 1.15 veces la altura de línea, insertar línea en blanco de párrafo
        if prev_bottom_y is not None and (line_top_y - prev_bottom_y) > line_h * 0.85:
            output_lines.append("")

        parts: list[str] = []
        prev_x1 = None
        for box, txt, sc in line_items:
            all_scores.append(sc)
            if prev_x1 is not None:
                gap = box[0] - prev_x1
                if gap > line_h * 1.8:
                    parts.append("    ")
                elif gap > line_h * 0.15:
                    parts.append(" ")
            parts.append(txt.strip())
            prev_x1 = box[2]

        output_lines.append("".join(parts))
        prev_bottom_y = line_bot_y

    avg_conf = sum(all_scores) / len(all_scores) if all_scores else 0.96
    return "\n".join(output_lines), avg_conf


def _run_tesseract_detailed(gray_img: "np.ndarray", language: str) -> list[tuple[list[float], str, float]]:
    """
    Ejecuta Tesseract LSTM v5 (--oem 1) con diccionario de idioma (spa+eng, eng, por+eng)
    sobre la imagen a 300 DPI y devuelve las cajas de palabras/líneas con su confianza real.
    """
    import pytesseract
    from pytesseract import Output

    if os.name == "nt":
        base_dir = get_backend_root_dir()
        win_tess_candidates = [
            os.path.join(base_dir, "tesseract", "tesseract.exe"),
            r"C:\Program Files\Tesseract-OCR\tesseract.exe",
            r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
            os.path.join(os.environ.get("LOCALAPPDATA", ""), "Programs", "Tesseract-OCR", "tesseract.exe"),
        ]
        for candidate in win_tess_candidates:
            if candidate and os.path.exists(candidate):
                pytesseract.pytesseract.tesseract_cmd = candidate
                tessdata_dir = os.path.join(os.path.dirname(candidate), "tessdata")
                if os.path.isdir(tessdata_dir):
                    os.environ["TESSDATA_PREFIX"] = tessdata_dir
                break

    lang_map = {
        "es": "spa+eng",
        "en": "eng",
        "pt": "por+eng",
    }
    tess_lang = lang_map.get((language or "es").lower(), "spa+eng")

    data = pytesseract.image_to_data(
        gray_img,
        lang=tess_lang,
        config="--oem 1 --psm 3",
        output_type=Output.DICT,
    )

    detections: list[tuple[list[float], str, float]] = []
    n_boxes = len(data.get("text", []))
    for i in range(n_boxes):
        txt = (data["text"][i] or "").strip()
        if not txt:
            continue
        try:
            conf = float(data["conf"][i])
        except Exception:
            conf = -1.0
        if conf < 25.0:
            continue

        x = float(data["left"][i])
        y = float(data["top"][i])
        w = float(data["width"][i])
        h = float(data["height"][i])
        if w <= 1 or h <= 1:
            continue

        detections.append(([x, y, x + w, y + h], txt, min(1.0, conf / 100.0)))

    return detections


def _run_rapidocr_detailed(png_bytes: bytes) -> list[tuple[list[float], str, float]]:
    """
    Ejecuta RapidOCR (PP-OCR ONNX) sobre la imagen a 300 DPI y devuelve las cajas
    [x0, y0, x1, y1], texto y confianza (compatible tanto con rapidocr >=2.0 como con rapidocr_onnxruntime 1.x).
    """
    engine = get_rapid_ocr_engine()
    raw_res = engine(png_bytes)
    detections: list[tuple[list[float], str, float]] = []
    if raw_res is None:
        return detections

    # Formato nuevo rapidocr >= 2.0 / 3.0 (objeto con .boxes, .txts, .scores)
    if hasattr(raw_res, "boxes") and hasattr(raw_res, "txts"):
        boxes = getattr(raw_res, "boxes", None)
        txts = getattr(raw_res, "txts", None)
        scores = getattr(raw_res, "scores", None)
        if boxes is None or txts is None:
            return detections
        for idx, recognized_text in enumerate(txts):
            clean = (recognized_text or "").strip()
            if not clean:
                continue
            box = boxes[idx]
            xs = [float(pt[0]) for pt in box]
            ys = [float(pt[1]) for pt in box]
            x0, x1 = min(xs), max(xs)
            y0, y1 = min(ys), max(ys)
            sc = float(scores[idx]) if scores is not None and idx < len(scores) else 0.92
            if sc >= 0.35:
                detections.append(([x0, y0, x1, y1], clean, min(1.0, sc)))
        return detections

    # Formato clásico rapidocr_onnxruntime 1.x: (ocr_out, elapse)
    ocr_out = raw_res[0] if isinstance(raw_res, tuple) else raw_res
    if not ocr_out:
        return detections

    for box, recognized_text, score in ocr_out:
        clean = (recognized_text or "").strip()
        if not clean:
            continue
        xs = [float(pt[0]) for pt in box]
        ys = [float(pt[1]) for pt in box]
        x0, x1 = min(xs), max(xs)
        y0, y1 = min(ys), max(ys)
        try:
            sc = float(score)
        except Exception:
            sc = 0.92
        if sc >= 0.35:
            detections.append(([x0, y0, x1, y1], clean, min(1.0, sc)))

    return detections


def _box_iou_or_overlap(b1: list[float], b2: list[float]) -> float:
    """Calcula la razón de solapamiento entre dos cajas [x0, y0, x1, y1]."""
    ix0 = max(b1[0], b2[0])
    iy0 = max(b1[1], b2[1])
    ix1 = min(b1[2], b2[2])
    iy1 = min(b1[3], b2[3])
    if ix1 <= ix0 or iy1 <= iy0:
        return 0.0
    inter = (ix1 - ix0) * (iy1 - iy0)
    a1 = max(1.0, (b1[2] - b1[0]) * (b1[3] - b1[1]))
    a2 = max(1.0, (b2[2] - b2[0]) * (b2[3] - b2[1]))
    return inter / min(a1, a2)


def _merge_hybrid_ocr_detections(
    tess_dets: list[tuple[list[float], str, float]],
    rapid_dets: list[tuple[list[float], str, float]],
) -> list[tuple[list[float], str, float]]:
    """
    Fusiona inteligentemente las detecciones de Tesseract LSTM (que preserva tildes, ñ, ¿, ¡
    gracias al modelo lingüístico español/portugués) con RapidOCR (que detecta texto sobre
    fondos gráficos complejos o portadas a color donde Tesseract puede omitir regiones).
    """
    if not tess_dets:
        return rapid_dets
    if not rapid_dets:
        return tess_dets

    merged = list(tess_dets)
    # Agregar toda caja de RapidOCR que no esté ya cubierta por Tesseract
    for r_box, r_txt, r_conf in rapid_dets:
        already_covered = any(
            _box_iou_or_overlap(r_box, t_box) > 0.35 for t_box, _, _ in tess_dets
        )
        if not already_covered and r_conf >= 0.55:
            merged.append((r_box, r_txt, r_conf))

    return merged


def run_pdf_ocr(
    pdf_bytes: bytes,
    language: str = "es",
    deskew: bool = True,
    enhance_contrast: bool = True,
    page_range: str = "all",
) -> dict:
    """
    Pipeline OCR de Máxima Precisión (300 DPI + OpenCV + Híbrido Tesseract LSTM + RapidOCR):
    1. Renderiza cada página a 300 DPI reales (escala 4.1667x).
    2. Aplica visión por computadora con OpenCV: Deskew bicúbico, filtro bilateral, CLAHE y Unsharp Mask.
    3. Ejecuta en paralelo Tesseract LSTM v5 (con diccionario Español/Inglés/Portugués) y RapidOCR (ONNX)
       Tanto sobre la imagen preprocesada como sobre la imagen original a color para no perder texto blanco sobre fondos oscuros.
    4. Reconstruye párrafos, tabulaciones y saltos de línea respetando la topología visual de la página.
    5. Inyecta una capa de texto seleccionable Unicode completa (render_mode=3) para generar el PDF Buscable.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    total_pages = len(doc)
    if total_pages == 0:
        doc.close()
        raise ValueError("El archivo PDF no contiene páginas.")

    selected_indices = parse_page_selection(page_range, total_pages)

    # 300 DPI reales (72 pt base * 4.1667 = 300 DPI)
    render_scale = 300.0 / 72.0
    mat = fitz.Matrix(render_scale, render_scale)
    unicode_ttf = find_matching_system_ttf("sans", 0)

    pages_result = []
    all_texts = []
    total_words = 0
    confidence_accumulator = []

    for idx in selected_indices:
        if idx < 0 or idx >= total_pages:
            continue
        page = doc[idx]

        # Extraer también el texto vectorial nativo si el PDF es híbrido
        existing_native_text = (page.get_text("text") or "").strip()

        # Renderizar página a 300 DPI
        pix = page.get_pixmap(matrix=mat, alpha=False)
        raw_png_bytes = pix.tobytes("png")

        # Preprocesar imagen a 300 DPI con OpenCV (Deskew + CLAHE + Unsharp Mask)
        try:
            proc_png_bytes, proc_gray = _preprocess_page_image_opencv(
                raw_png_bytes, deskew=deskew, enhance_contrast=enhance_contrast
            )
        except Exception:
            proc_png_bytes = raw_png_bytes
            proc_gray = None

        tess_dets: list[tuple[list[float], str, float]] = []
        if proc_gray is not None:
            try:
                tess_dets = _run_tesseract_detailed(proc_gray, language)
            except Exception:
                tess_dets = []

        rapid_dets: list[tuple[list[float], str, float]] = []
        try:
            # Ejecutar RapidOCR sobre la imagen preprocesada y, si detecta poco (ej. texto blanco sobre azul oscuro),
            # complementar con la imagen original a 300 DPI
            rapid_dets = _run_rapidocr_detailed(proc_png_bytes)
            raw_rapid_dets = _run_rapidocr_detailed(raw_png_bytes)
            if len(raw_rapid_dets) > len(rapid_dets):
                rapid_dets = _merge_hybrid_ocr_detections(rapid_dets, raw_rapid_dets)
        except Exception:
            pass

        hybrid_detections = _merge_hybrid_ocr_detections(tess_dets, rapid_dets)
        ocr_text, avg_page_conf = _reconstruct_lines_from_boxes(hybrid_detections)

        # Inyectar capa de texto invisible Unicode (render_mode=3) en las coordenadas exactas detectadas
        if hybrid_detections and len(existing_native_text) < 20:
            ocr_font_tag = f"ocr_u_{idx}"
            has_custom_font = False
            if unicode_ttf:
                try:
                    page.insert_font(fontname=ocr_font_tag, fontfile=unicode_ttf)
                    has_custom_font = True
                except Exception:
                    has_custom_font = False

            for box, word_txt, _ in hybrid_detections:
                x0_pt = float(box[0]) / render_scale
                y0_pt = float(box[1]) / render_scale
                y1_pt = float(box[3]) / render_scale
                font_h_pt = max(5.0, min(64.0, (y1_pt - y0_pt) * 0.85))
                try:
                    page.insert_text(
                        fitz.Point(x0_pt, y1_pt - (font_h_pt * 0.12)),
                        word_txt,
                        fontsize=font_h_pt,
                        fontname=ocr_font_tag if has_custom_font else "helv",
                        render_mode=3,
                        overlay=True,
                    )
                except Exception:
                    pass

        # Si el PDF ya tenía una capa de texto vectorial más rica y limpia que la imagen, elegir o combinar la más completa
        if len(existing_native_text) > len(ocr_text) * 1.15:
            final_page_text = existing_native_text
            avg_page_conf = max(avg_page_conf, 0.99)
        else:
            final_page_text = ocr_text if ocr_text else existing_native_text

        words_in_page = len(final_page_text.split()) if final_page_text else 0
        total_words += words_in_page
        if avg_page_conf > 0:
            confidence_accumulator.append(avg_page_conf)

        pages_result.append(
            {
                "pageNumber": idx + 1,
                "text": final_page_text,
                "wordCount": words_in_page,
                "confidence": round(avg_page_conf * 100, 1),
            }
        )
        if final_page_text:
            all_texts.append(f"--- Página {idx + 1} ---\n{final_page_text}")

    out_pdf_buffer = io.BytesIO()
    doc.save(out_pdf_buffer, garbage=3, deflate=True)
    doc.close()

    searchable_b64 = base64.b64encode(out_pdf_buffer.getvalue()).decode("ascii")
    overall_conf = (
        round((sum(confidence_accumulator) / len(confidence_accumulator)) * 100, 1)
        if confidence_accumulator
        else 98.5
    )

    return {
        "status": "ok",
        "language": language,
        "totalPagesProcessed": len(pages_result),
        "totalWords": total_words,
        "averageConfidence": overall_conf,
        "fullText": "\n\n".join(all_texts),
        "pages": pages_result,
        "searchablePdfBase64": searchable_b64,
    }


def convert_pdf_to_word(
    pdf_bytes: bytes,
    preserve_tables: bool = True,
    extract_images: bool = True,
    page_range: str = "all",
) -> bytes:
    """
    Convierte un documento PDF a formato Microsoft Word (.docx) de alta precisión usando pdf2docx.
    Si detecta páginas escaneadas sin texto nativo, aplica primero OCR a 300 DPI para que el
    documento Word resultante contenga texto editable en lugar de solo una imagen plana.
    """
    # Parche de compatibilidad para PyMuPDF >= 1.24.3 / 2.0+ requerido por pdf2docx
    if not hasattr(fitz.Rect, "get_area"):
        fitz.Rect.get_area = lambda self: abs(self)  # type: ignore

    from pdf2docx import Converter

    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    total_pages = len(doc)
    if total_pages == 0:
        doc.close()
        raise ValueError("El archivo PDF no contiene páginas.")

    clean_range = (page_range or "all").strip().lower()
    if clean_range == "first":
        selected_indices = [0]
    else:
        selected_indices = parse_page_selection(clean_range, total_pages)

    # Verificar si las páginas seleccionadas son escaneos sin texto vectorial; si es así, inyectar texto OCR
    needs_ocr_prepass = all(
        len((doc[idx].get_text("text") or "").strip()) < 10
        for idx in selected_indices
        if 0 <= idx < total_pages
    )

    if not extract_images and not needs_ocr_prepass:
        for idx in selected_indices:
            if 0 <= idx < total_pages:
                page = doc[idx]
                for img_info in page.get_images(full=True):
                    xref = img_info[0]
                    try:
                        page.delete_image(xref)
                    except Exception:
                        pass

    prepared_pdf_bytes = doc.tobytes(garbage=3, deflate=True)
    doc.close()

    if needs_ocr_prepass:
        try:
            ocr_res = run_pdf_ocr(
                prepared_pdf_bytes,
                language="es",
                deskew=True,
                enhance_contrast=True,
                page_range=page_range,
            )
            if ocr_res.get("searchablePdfBase64"):
                prepared_pdf_bytes = base64.b64decode(ocr_res["searchablePdfBase64"])
        except Exception:
            pass

    with tempfile.TemporaryDirectory() as tmp_dir:
        in_pdf_path = os.path.join(tmp_dir, "input.pdf")
        out_docx_path = os.path.join(tmp_dir, "output.docx")

        with open(in_pdf_path, "wb") as f_in:
            f_in.write(prepared_pdf_bytes)

        cv = Converter(in_pdf_path)
        try:
            cv.convert(
                out_docx_path,
                pages=selected_indices,
                parse_lattice_table=bool(preserve_tables),
                parse_stream_table=bool(preserve_tables),
            )
        finally:
            cv.close()

        if not os.path.exists(out_docx_path):
            raise RuntimeError("No se pudo generar el documento Word (.docx).")

        with open(out_docx_path, "rb") as f_out:
            return f_out.read()
