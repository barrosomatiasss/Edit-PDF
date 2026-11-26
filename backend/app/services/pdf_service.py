import io
import re
import json
import base64
import fitz  # PyMuPDF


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
    Mapea la fuente interna del PDF a la familia tipográfica estándar compatible con PyMuPDF
    conservando negrita y cursiva.
    """
    clean = (font_name or "").lower()
    is_bold = "bold" in clean or "black" in clean or "heavy" in clean or bool(flags & 16)
    is_italic = "italic" in clean or "oblique" in clean or bool(flags & 2)

    if any(k in clean for k in ["times", "georgia", "garamond", "serif", "cambria", "palatino"]):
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


def apply_pdf_edits(pdf_bytes: bytes, modifications_json: str) -> bytes:
    """
    Reemplaza de forma nativa el texto original del PDF por el nuevo texto editado:
    1. Usa un rectángulo de redacción ajustado a la línea base (origin) de cada línea modificada
       para que PyMuPDF elimine el 100% de los glifos de esa línea sin tocar jamás líneas vecinas
       ni fondos de color vectoriales.
    2. Escribe el nuevo texto exactamente en la coordenada base (origin), intentando usar primero
       el buffer de la fuente original embebida si contiene todos los caracteres del nuevo texto.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    embedded_fonts = extract_embedded_fonts_map(doc)
    modifications = json.loads(modifications_json or "[]")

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

            # Intentar usar la fuente original embebida si tiene glifos válidos para todo el nuevo texto
            used_embedded = False
            if font_name in embedded_fonts:
                try:
                    f_buf = embedded_fonts[font_name]
                    fitz_font = fitz.Font(fontbuffer=f_buf)
                    # Verificar que todos los caracteres tengan un glyph válido (> 0) en el subset embebido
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
                        used_embedded = True
                except Exception:
                    used_embedded = False

            if not used_embedded:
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

    output_buffer = io.BytesIO()
    doc.save(output_buffer, garbage=4, deflate=True)
    doc.close()
    return output_buffer.getvalue()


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


def convert_pdf_to_word(
    pdf_bytes: bytes,
    preserve_tables: bool = True,
    extract_images: bool = True,
    page_range: str = "all",
) -> bytes:
    """
    Convierte un documento PDF a formato Microsoft Word (.docx) usando pdf2docx.
    Soporta selección de páginas (ej. 'all', 'first', '1-5', '2, 4-6'), reconstrucción
    de tablas editables y filtrado opcional de imágenes.
    """
    import os
    import tempfile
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

    # Si el usuario desactivó la extracción de imágenes, limpiamos las imágenes del PDF temporal
    if not extract_images:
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



