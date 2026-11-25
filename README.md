# Edit-PDF Studio

Aplicación de escritorio moderna para la edición y procesamiento de archivos PDF, construida con una arquitectura híbrida **Electron + React + TypeScript + Tailwind CSS** en la interfaz gráfica y un motor local **Python (FastAPI + PyMuPDF + pdf2docx + RapidOCR)** para el procesamiento documental de alto rendimiento.

---

## Características Principales

- **Editar PDF:** Visualización fluida con `PDF.js` e inserción de texto, firmas e imágenes.
- **Unir PDF:** Combinación rápida de múltiples documentos PDF en el orden deseado.
- **Recortar PDF:** Ajuste visual e interactivo de márgenes (`CropBox`) por página o documento completo.
- **PDF a Word (`.docx`):** Conversión precisa conservando diseño, tablas e imágenes mediante `pdf2docx`.
- **OCR al PDF:** Reconocimiento óptico de caracteres local sin dependencias externas gracias a `RapidOCR` + `PyMuPDF`.

---

## Arquitectura del Proyecto

```text
Edit-PDF/
├── backend/                  # Motor local en Python (FastAPI)
│   ├── app/
│   │   ├── routers/          # Endpoints HTTP locales (/api/pdf/*)
│   │   ├── schemas/          # Modelos Pydantic de entrada/salida
│   │   └── services/         # Lógica con PyMuPDF, pdf2docx y RapidOCR
│   ├── main.py               # Punto de entrada del servidor local
│   └── requirements.txt      # Dependencias de Python
│
├── frontend/                 # Interfaz de escritorio (Electron + React + TS + Tailwind)
│   ├── electron/             # Proceso principal de Electron y auto-arranque de Python
│   ├── src/
│   │   ├── components/       # Barra lateral y componentes reutilizables
│   │   ├── features/         # Vistas modulares (edit, merge, crop, to-word, ocr)
│   │   └── services/         # Cliente API hacia el motor local en Python
│   └── package.json
│
└── README.md
```

---

## Requisitos Previos

- **Node.js** (v18 o superior)
- **Python** (v3.10 o superior)

---

## Instalación y Ejecución en Desarrollo

### 1. Configurar el motor en Python (`backend`)

```bash
cd backend
python -m venv .venv
# En Windows:
.venv\Scripts\activate
# En macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python main.py
```

### 2. Configurar la interfaz gráfica (`frontend`)

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```
