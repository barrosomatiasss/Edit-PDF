# Edit-PDF (Windows Desktop App `.exe` + Docker Engine)

Aplicación nativa de escritorio para Windows (`.exe`) construida con **Electron + React + TypeScript + Tailwind CSS**, conectada a un motor local en contenedor **Docker con Python (FastAPI + PyMuPDF + pdf2docx + Tesseract LSTM + RapidOCR + OpenCV)**.

---

## Estructura del Proyecto

```text
Edit-PDF/
├── Edit-PDF.exe              # Ejecutable nativo para Windows (inicia Docker y abre la app)
├── docker-compose.yml        # Orquestación del contenedor del motor Python
├── package.json              # Scripts rápidos desde la raíz (npm start, npm run build:win)
├── backend/                  # Motor local en Python (FastAPI + PyMuPDF + pdf2docx + OCR 300 DPI)
│   ├── Dockerfile
│   ├── app/
│   │   ├── routers/          # Endpoints (/api/pdf/edit, /merge, /crop, /to-word, /ocr)
│   │   └── services/         # Lógica de edición vectorial, unión, recorte, Word y OCR
│   ├── main.py
│   └── requirements.txt
└── frontend/                 # Interfaz de escritorio (Electron + React + TypeScript + Tailwind)
    ├── electron/             # Proceso principal de Electron
    ├── scripts/              # Sincronización del paquete de producción
    ├── src/
    │   ├── components/       # Sidebar (panel izquierdo) y FileDropzone
    │   ├── features/         # Vistas: edit, merge, crop, to-word, ocr, settings
    │   └── services/         # Cliente HTTP hacia el motor Python
    └── package.json
```

---

## Ejecución Rápida

### Opción 1: Desde el ejecutable `Edit-PDF.exe`
Haz doble clic en **`Edit-PDF.exe`** en la raíz del proyecto (con Docker Desktop abierto).

### Opción 2: Desde la terminal en modo desarrollo
```powershell
npm start
```

### Actualizar el ejecutable tras hacer cambios en el código
```powershell
npm run build:win
```
