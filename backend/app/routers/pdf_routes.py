from typing import List
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import Response
from app.services import pdf_service

router = APIRouter()


@router.get("/health")
async def health_check():
    """Verifica que el motor local de procesamiento PDF está activo."""
    return {"status": "ok"}


@router.post("/extract-text")
async def extract_text_spans(file: UploadFile = File(...)):
    """Extrae todos los bloques/líneas de texto del PDF con su fuente, tamaño, color y posición."""
    try:
        pdf_bytes = await file.read()
        return pdf_service.extract_pdf_text_spans(pdf_bytes)
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error al extraer el texto del PDF: {str(e)}"
        )


@router.post("/edit")
async def edit_pdf(
    file: UploadFile = File(...),
    modifications: str = Form("[]"),
):
    """Reemplaza el texto original del PDF por el texto modificado manteniendo fuente, tamaño y posición."""
    try:
        pdf_bytes = await file.read()
        edited_bytes = pdf_service.apply_pdf_edits(pdf_bytes, modifications)
        base_name = (file.filename or "documento.pdf").rsplit(".pdf", 1)[0]
        download_name = f"{base_name}_editado.pdf"

        return Response(
            content=edited_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{download_name}"'
            },
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al editar el PDF: {str(e)}")


@router.post("/preview-edit-page")
async def preview_edited_page(
    file: UploadFile = File(...),
    page_number: int = Form(1),
    modifications: str = Form("[]"),
):
    """Renderiza en alta definición con MuPDF (C++) la página con las ediciones aplicadas para previsualización exacta."""
    try:
        pdf_bytes = await file.read()
        png_bytes = pdf_service.render_edited_page_preview(
            pdf_bytes, page_number, modifications
        )
        return Response(content=png_bytes, media_type="image/png")
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error al generar vista previa: {str(e)}"
        )


@router.post("/merge")
async def merge_pdfs(
    files: List[UploadFile] = File(...),
    page_ranges: str = Form("[]"),
    rotations: str = Form("[]"),
):
    """Combina múltiples archivos PDF en uno solo respetando orden, rangos de página y rotación."""
    if len(files) < 2:
        raise HTTPException(
            status_code=400,
            detail="Debes enviar al menos 2 archivos PDF para unir.",
        )
    try:
        files_bytes = [await f.read() for f in files]
        merged_bytes = pdf_service.merge_pdf_documents(
            files_bytes, page_ranges, rotations
        )
        return Response(
            content=merged_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": 'attachment; filename="documento_unido.pdf"'
            },
        )
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error al unir los archivos PDF: {str(e)}"
        )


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
    """Aplica el recorte de márgenes (CropBox) sobre una o todas las páginas del PDF y devuelve el archivo resultante."""
    try:
        pdf_bytes = await file.read()
        cropped_bytes = pdf_service.crop_pdf_document(
            pdf_bytes=pdf_bytes,
            apply_to_all=apply_to_all,
            page_number=page_number,
            top_percent=top_percent,
            right_percent=right_percent,
            bottom_percent=bottom_percent,
            left_percent=left_percent,
        )
        base_name = (file.filename or "documento.pdf").rsplit(".pdf", 1)[0]
        download_name = f"{base_name}_recortado.pdf"

        return Response(
            content=cropped_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{download_name}"'
            },
        )
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error al recortar el PDF: {str(e)}"
        )


@router.post("/to-word")
async def convert_to_word(
    file: UploadFile = File(...),
    preserve_tables: bool = Form(True),
    extract_images: bool = Form(True),
    page_range: str = Form("all"),
):
    """Convierte el documento PDF a formato Microsoft Word (.docx) mediante pdf2docx y devuelve el archivo resultante."""
    try:
        pdf_bytes = await file.read()
        docx_bytes = pdf_service.convert_pdf_to_word(
            pdf_bytes=pdf_bytes,
            preserve_tables=preserve_tables,
            extract_images=extract_images,
            page_range=page_range,
        )
        base_name = (file.filename or "documento.pdf").rsplit(".pdf", 1)[0]
        download_name = f"{base_name}.docx"

        return Response(
            content=docx_bytes,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={
                "Content-Disposition": f'attachment; filename="{download_name}"'
            },
        )
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error al convertir PDF a Word: {str(e)}"
        )


@router.post("/ocr")
async def run_ocr(
    file: UploadFile = File(...),
    language: str = Form("es"),
    deskew: bool = Form(True),
    enhance_contrast: bool = Form(True),
    page_range: str = Form("all"),
):
    """Ejecuta OCR con RapidOCR + PyMuPDF sobre el PDF, extrayendo el texto e inyectando una capa buscable."""
    try:
        pdf_bytes = await file.read()
        return pdf_service.run_pdf_ocr(
            pdf_bytes=pdf_bytes,
            language=language,
            deskew=deskew,
            enhance_contrast=enhance_contrast,
            page_range=page_range,
        )
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error al ejecutar OCR en el PDF: {str(e)}"
        )
