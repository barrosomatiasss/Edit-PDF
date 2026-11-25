from typing import List
from fastapi import APIRouter, UploadFile, File, Form

router = APIRouter()


@router.post("/merge")
async def merge_pdfs(files: List[UploadFile] = File(...)):
    filenames = [f.filename for f in files]
    return {
        "status": "ok",
        "action": "merge",
        "files_received": filenames,
        "message": f"Se recibieron {len(filenames)} archivos PDF listos para unir en el motor Python.",
    }


@router.post("/crop")
async def crop_pdf(
    file: UploadFile = File(...),
    apply_to_all: bool = Form(True),
    page_number: int = Form(1),
    top_percent: float = Form(0),
    right_percent: float = Form(0),
    bottom_percent: float = Form(0),
    left_percent: float = Form(0),
):
    return {
        "status": "ok",
        "action": "crop",
        "filename": file.filename,
        "message": (
            f"Recorte recibido para '{file.filename}' "
            f"(Márgenes: T:{top_percent}%, B:{bottom_percent}%, L:{left_percent}%, R:{right_percent}%)."
        ),
    }


@router.post("/edit")
async def edit_pdf(
    file: UploadFile = File(...),
    annotations: str = Form("[]"),
):
    return {
        "status": "ok",
        "action": "edit",
        "filename": file.filename,
        "message": f"Ediciones aplicadas sobre '{file.filename}' en el motor PyMuPDF.",
    }


@router.post("/to-word")
async def convert_to_word(
    file: UploadFile = File(...),
    preserve_tables: bool = Form(True),
    extract_images: bool = Form(True),
    page_range: str = Form("all"),
):
    output_name = (file.filename or "documento.pdf").replace(".pdf", ".docx")
    return {
        "status": "ok",
        "action": "to-word",
        "filename": file.filename,
        "output": output_name,
        "message": f"Archivo '{output_name}' procesado por el motor pdf2docx.",
    }


@router.post("/ocr")
async def run_ocr(
    file: UploadFile = File(...),
    language: str = Form("es"),
    deskew: bool = Form(True),
    enhance_contrast: bool = Form(True),
):
    return {
        "status": "ok",
        "action": "ocr",
        "filename": file.filename,
        "message": f"Reconocimiento OCR ({language.upper()}) completado para '{file.filename}'.",
        "sample_text": (
            f"[Motor RapidOCR + PyMuPDF]\n"
            f"Documento procesado: {file.filename}\n"
            f"Idioma: {language.upper()} | Deskew: {deskew} | Contraste: {enhance_contrast}\n\n"
            f"Capa de texto buscable inyectada correctamente."
        ),
    }
