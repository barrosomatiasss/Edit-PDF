import os
import urllib.request

FONTS = [
    ("Ubuntu-Regular.ttf", "Ubuntu-R.ttf"),
    ("Ubuntu-Bold.ttf", "Ubuntu-B.ttf"),
    ("Ubuntu-Italic.ttf", "Ubuntu-RI.ttf"),
    ("Ubuntu-BoldItalic.ttf", "Ubuntu-BI.ttf"),
]

BASE_URL = "https://raw.githubusercontent.com/google/fonts/main/ufl/ubuntu/"


def ensure_ubuntu_fonts() -> None:
    backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    fonts_dir = os.path.join(backend_dir, "fonts")
    os.makedirs(fonts_dir, exist_ok=True)

    for remote_name, local_name in FONTS:
        dst = os.path.join(fonts_dir, local_name)
        if os.path.exists(dst) and os.path.getsize(dst) > 10_000:
            continue
        url = BASE_URL + remote_name
        print(f"Descargando fuente {local_name}...")
        try:
            urllib.request.urlretrieve(url, dst)
        except Exception as exc:
            print(f"Aviso: No se pudo descargar {local_name}: {exc}")


if __name__ == "__main__":
    ensure_ubuntu_fonts()
    try:
        import cv2
        import numpy as np
        from rapidocr import RapidOCR

        print("Pre-cargando modelos ONNX completos (det + cls + rec) de RapidOCR...")
        ocr = RapidOCR()
        dummy = np.full((120, 420, 3), 255, dtype=np.uint8)
        cv2.putText(dummy, "Edit PDF Test 123", (20, 75), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (0, 0, 0), 2)
        ocr(dummy)
        print("Modelos ONNX de RapidOCR listos.")
    except Exception as exc:
        print(f"Nota sobre pre-carga OCR: {exc}")
    print("Recursos del motor verificados correctamente.")
