from app.schemas.pdf_schemas import (
    MergeRequest,
    CropRequest,
    EditRequest,
    ConvertWordRequest,
    OcrRequest,
)


def merge_pdfs(payload: MergeRequest):
    """Une múltiples archivos PDF en uno solo usando PyMuPDF (fitz)."""
    # TODO: Implementar lógica con fitz.open() e insert_pdf()
    return {"status": "pending_implementation", "action": "merge", "output": payload.output_path}


def crop_pdf(payload: CropRequest):
    """Recorta los márgenes de una o todas las páginas del PDF."""
    # TODO: Implementar lógica con page.set_cropbox(fitz.Rect(x0, y0, x1, y1))
    return {"status": "pending_implementation", "action": "crop", "output": payload.output_path}


def edit_pdf(payload: EditRequest):
    """Agrega texto, imágenes o anotaciones vectoriales sobre el PDF."""
    # TODO: Implementar lógica con page.insert_text() / page.insert_image()
    return {"status": "pending_implementation", "action": "edit", "output": payload.output_path}


def convert_to_word(payload: ConvertWordRequest):
    """Convierte un archivo PDF a formato Word (.docx) manteniendo el diseño."""
    # TODO: Implementar lógica con pdf2docx.Converter
    return {"status": "pending_implementation", "action": "to-word", "output": payload.output_path}


def run_ocr(payload: OcrRequest):
    """Aplica reconocimiento óptico de caracteres (OCR) para hacer el PDF buscable."""
    # TODO: Implementar lógica con RapidOCR + PyMuPDF
    return {"status": "pending_implementation", "action": "ocr", "output": payload.output_path}
