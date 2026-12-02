# Edit-PDF

Suite de escritorio moderna, rápida y 100% offline para visualizar, editar, unir, recortar y convertir documentos PDF construida en **Electron + React + TypeScript**, con un motor local de procesamiento vectorial y visión artificial en **Python (FastAPI + PyMuPDF + OpenCV + RapidOCR)**.

## Características principales

- **Biblioteca de recientes y Visor continuo**: Importación de archivos `.pdf` (también mediante **Abrir con → Edit-PDF** desde el Explorador de Windows) con generación automática de portada, conteo de páginas y tamaño persistidos localmente en `IndexedDB`. Lectura fluida con la rueda del mouse, control de zoom, rotación de 90°, panel lateral desplegable de miniaturas (`Páginas`) y envío en un clic hacia cualquier herramienta.
- **Edición de texto in-situ (`Ctrl+F` / `Ctrl+Z`)**:
  - Selección directa sobre cualquier línea de texto de la hoja con menú contextual flotante.
  - Reemplazo quirúrgico preservando fondos de color, alineación de línea base alfabética (`origin`), tamaño en `pt`, color hexadecimal y tipografía embebida o equivalente del sistema.
  - Búsqueda y reemplazo masivo en todo el documento y restauración individual o total al texto original.
- **Unión y Recorte interactivo**:
  - **Unir PDFs**: Cola visual de tarjetas reordenables mediante *drag & drop*, rotación individual de 90°, duplicación y filtrado por rangos personalizados de páginas (`1-3, 5`).
  - **Recortar PDF**: Recuadro interactivo de 8 tiradores directamente sobre el lienzo con guías de proporción y ajuste numérico de márgenes (`%`), aplicable a la página actual o a todo el documento (`CropBox`).
- **Conversión a Word (`.docx`) y Texto OCR (300 DPI)**:
  - **PDF a Word**: Reconstrucción editable de párrafos, columnas, tablas e imágenes mediante `pdf2docx`, con pre-procesamiento OCR automático cuando detecta documentos escaneados sin capa de texto.
  - **Motor OCR de alta precisión**: Limpieza de imagen a 300 DPI con `OpenCV` (*Deskew* bicúbico + Filtro Bilateral + ecualización *CLAHE* + enfoque *Unsharp Mask*) combinada con inferencia neural `ONNX` (`RapidOCR` / `Tesseract LSTM`).
  - Exportación a `.txt`, copiado rápido y generación de **PDF Buscable** inyectando una capa invisible de texto seleccionable Unicode (`render_mode=3`).
- **Interfaz adaptable y autónoma**:
  - Temas **Modo Oscuro** y **Modo Claro** integrados con controles nativos de ventana sin bordes, barra lateral ocultable (`Ctrl+B`) y notificaciones flotantes.
  - Ejecución 100% local sin conexión a internet: Electron inicia y detiene automáticamente el motor interno al abrir y cerrar la aplicación.

## Vistas

### Inicio y Documentos Recientes · Visor continuo y panel de páginas

![Inicio, Recientes y Visor continuo](docs/screenshots/vista-01-inicio-visor.png)

### Edición vectorial in-situ · Unir múltiples PDFs

![Editar PDF y Unir PDFs](docs/screenshots/vista-02-editar-unir.png)

### Recortar márgenes de PDF · Conversión a Word (`.docx`)

![Recortar PDF y PDF a Word](docs/screenshots/vista-03-recortar-word.png)

### Texto OCR (300 DPI) y PDF Buscable · Interfaz en Modo Claro

![Texto OCR y Modo Claro](docs/screenshots/vista-04-ocr-claro.png)

## Atajos de teclado

| Atajo | Acción |
| :--- | :--- |
| `←` / `→` | Página anterior / siguiente |
| `Ctrl + S` | Guardar / exportar el archivo en la herramienta activa |
| `Ctrl + Z` | Deshacer el último cambio de texto en *Editar PDF* |
| `Ctrl + F` | Abrir/cerrar buscador y reemplazo en *Editar PDF* |
| `Ctrl + B` | Mostrar/ocultar barra lateral principal |
| `Esc` | Cerrar editor flotante de texto o volver desde el visor a *Recientes* |

## Descarga (Releases)

Podés descargar el instalador compilado directamente desde la pestaña [Releases](https://github.com/barrosomatiasss/Edit-PDF/releases) de GitHub:

- **Windows (x86_64)**: descargá `Edit-PDF-Setup.exe`, ejecutalo y abrí **Edit-PDF** desde el Escritorio o el Menú Inicio *(no requiere instalar Python, Node.js ni Docker; si Windows SmartScreen muestra un aviso la primera vez, elegí "Más información" → "Ejecutar de todas formas")*.

## Compilar desde el código fuente

### Requisitos previos

- **Windows 10 / 11 (x64)**
- **Node.js 18+**
- **Python 3.11+**

### Instalar, ejecutar y empaquetar

```powershell
# Clonar el repositorio e instalar automáticamente el entorno (.venv, modelos ONNX, fuentes y node_modules)
git clone https://github.com/barrosomatiasss/Edit-PDF.git
cd Edit-PDF
npm run setup

# Ejecutar en modo desarrollo
npm run dev

# Compilar el motor nativo y generar el instalador en frontend/release/Edit-PDF-Setup.exe
npm run dist
```

## Estructura del proyecto

```text
Edit-PDF/
├── backend/                  # Motor local en Python (FastAPI + PyMuPDF + pdf2docx + RapidOCR + OpenCV)
│   ├── app/
│   │   ├── routers/          # Endpoints HTTP locales (/api/pdf/...)
│   │   └── services/         # Edición vectorial, unión, recorte, Word y OCR 300 DPI
│   ├── fonts/                # Fuentes TrueType base incluidas en el paquete
│   ├── scripts/              # Descarga de recursos y compilación PyInstaller
│   ├── main.py               # Entrada del servidor local
│   └── requirements.txt      # Dependencias de Python
├── docs/
│   └── screenshots/          # Capturas de pantalla de la aplicación
├── frontend/                 # Aplicación de escritorio (Electron + React + TypeScript + Tailwind)
│   ├── electron/             # Proceso principal, controles de ventana y gestión del motor Python
│   ├── public/               # Íconos de la aplicación (.svg, .ico)
│   ├── scripts/              # Sincronización de recursos de compilación
│   └── src/                  # Componentes y vistas de cada herramienta
├── scripts/                  # Automatización de setup, compilación de motor y lanzador
└── package.json              # Comandos unificados (setup, dev, dist)
```
