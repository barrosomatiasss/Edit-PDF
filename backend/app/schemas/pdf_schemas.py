from pydantic import BaseModel
from typing import List, Optional


class MergeRequest(BaseModel):
    input_paths: List[str]
    output_path: str


class CropRequest(BaseModel):
    input_path: str
    output_path: str
    page_number: Optional[int] = None  # None = aplicar a todas las páginas
    x0: float
    y0: float
    x1: float
    y1: float


class TextAnnotation(BaseModel):
    page_number: int
    x: float
    y: float
    text: str
    font_size: float = 12.0
    color: tuple[float, float, float] = (0.0, 0.0, 0.0)


class EditRequest(BaseModel):
    input_path: str
    output_path: str
    annotations: List[TextAnnotation] = []


class ConvertWordRequest(BaseModel):
    input_path: str
    output_path: str


class OcrRequest(BaseModel):
    input_path: str
    output_path: str
    language: str = "es"
