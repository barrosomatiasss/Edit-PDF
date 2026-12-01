<div align="center">
  <img src="frontend/public/icon.svg" alt="Edit-PDF Logo" width="96" height="96" />

  <h1>Edit-PDF</h1>

  <p>
    <strong>Suite de escritorio para Windows para leer, editar, unir, recortar y convertir archivos PDF 100% en tu PC.</strong><br />
    Sin conexión a internet • Sin subir archivos a la nube • Sin marcas de agua • Sin límites
  </p>

  <p>
    <img src="https://img.shields.io/badge/Plataforma-Windows%2010%20%2F%2011%20(x64)-0078D6?style=flat-square&logo=windows" alt="Windows 10/11" />
    <img src="https://img.shields.io/badge/Privacidad-100%25%20Local%20%26%20Offline-10B981?style=flat-square" alt="100% Offline" />
    <img src="https://img.shields.io/badge/Restricciones-Sin%20Marcas%20de%20Agua-F59E0B?style=flat-square" alt="Sin Marcas de Agua" />
    <img src="https://img.shields.io/badge/Versi%C3%B3n-1.0.0-18181B?style=flat-square" alt="Versión 1.0.0" />
  </p>

  <br />

  <a href="../../releases/latest/download/Edit-PDF-Setup.exe">
    <img src="https://img.shields.io/badge/%E2%AC%87%EF%B8%8F%20Descargar%20Instalador%20para%20Windows%20(Edit--PDF--Setup.exe)-18181B?style=for-the-badge" alt="Descargar Edit-PDF para Windows" />
  </a>
  <p>
    <sub>¿Buscas versiones anteriores? Revisa la sección de <a href="../../releases"><strong>Releases</strong></a>.</sub>
  </p>
</div>

---

## ¿Por qué usar Edit-PDF?

La mayoría de las herramientas de PDF gratuitas en internet te obligan a subir tus documentos privados a servidores desconocidos, limitan la cantidad de archivos por hora o agregan marcas de agua. **Edit-PDF** resuelve todo eso directamente en tu computadora:

- **Privacidad Total (100% Offline)**: Tus contratos, recibos, DNI, certificados o libros se procesan íntegramente en la memoria de tu PC. Ningún documento sale jamás a internet.
- **Edición Real sobre el Diseño Original**: Modifica palabras, fechas, importes o títulos haciendo clic sobre el texto sin desarmar la maquetación, conservando los fondos de color, la alineación y las tipografías.
- **Todo en un Solo Programa**: Incluye lector continuo de PDFs, editor de texto, unificador visual, recortador de márgenes, conversor a Word editable y reconocimiento óptico (OCR) para documentos escaneados.
- **Listo para Usar**: El instalador ya trae integrado su propio motor de procesamiento; el usuario no necesita instalar Python, Java ni programas adicionales.

---

## Herramientas Incluidas

| Herramienta | ¿Qué puedes hacer con ella? |
| :--- | :--- |
| **Recientes y Visor** | Guarda en tarjetas visuales con portada los últimos PDFs que abriste. Permite leer documentos largos de corrido con la rueda del mouse, hacer zoom, rotar vistas, saltar entre miniaturas de página y enviar el archivo a cualquier otra herramienta con un clic. |
| **Editar PDF** | Haz clic directamente sobre cualquier línea de texto del PDF para modificar su contenido o color mediante un editor flotante. Incluye **Buscar y Reemplazar** en todo el documento y opción de restaurar el texto original. |
| **Unir PDFs** | Carga dos o más documentos PDF, arrastra y suelta sus tarjetas para definir el orden exacto, rota archivos individuales o indica rangos específicos de páginas (ej. `1-3, 5`) antes de combinarlos en un único PDF. |
| **Recortar PDF** | Ajusta visualmente el área útil de la hoja arrastrando los 8 tiradores interactivos o ingresando porcentajes exactos de margen superior, inferior, izquierdo y derecho (aplicable a una página o a todo el PDF). |
| **PDF a Word (`.docx`)** | Convierte tu PDF en un archivo editable de Microsoft Word conservando párrafos, columnas, tablas e imágenes. Si detecta un PDF escaneado sin texto, aplica OCR automáticamente antes de convertirlo. |
| **Texto OCR (300 DPI)** | Extrae el texto de documentos escaneados, fotocopias o imágenes con limpieza automática de inclinación y contraste (*OpenCV + Motor Neural ONNX*). Permite copiar el texto, bajarlo en `.txt` o descargar un **nuevo PDF Buscable** donde puedes seleccionar y buscar palabras. |

> **Personalización incluida**: Alterna en cualquier momento entre **Modo Oscuro** y **Modo Claro**, oculta el panel lateral para aprovechar toda la pantalla y configura el idioma por defecto del OCR o el sufijo de tus archivos exportados desde **Ajustes**.

---

## Instalación Paso a Paso (Usuarios de Windows)

1. **Descarga el instalador**: Haz clic en el botón de descarga superior para bajar **`Edit-PDF-Setup.exe`** (o descárgalo desde la pestaña **[Releases](../../releases)** a la derecha de esta página).
2. **Ejecuta el instalador**: Abre `Edit-PDF-Setup.exe` con doble clic.
   > **Nota sobre el aviso de Windows SmartScreen**: Al ser una aplicación independiente gratuita sin certificado comercial pago de Microsoft, la primera vez que abras el instalador Windows puede mostrar una ventana azul diciendo *"Windows protegió su PC"*. Simplemente haz clic en **"Más información"** y luego en **"Ejecutar de todas formas"**.
3. **Finaliza y usa la app**: Elige la carpeta donde deseas instalarlo (o deja la predeterminada) y abre **Edit-PDF** desde el acceso directo creado en tu **Escritorio** o en el **Menú Inicio**.

---

## Atajos de Teclado

| Atajo | Acción |
| :--- | :--- |
| `Ctrl + S` | Guardar / Exportar el documento en la herramienta activa |
| `Ctrl + Z` | Deshacer el último cambio de texto (en *Editar PDF*) |
| `Ctrl + F` | Abrir o cerrar la barra de *Buscar y Reemplazar* (en *Editar PDF*) |
| `Ctrl + B` | Ocultar o volver a mostrar el panel lateral izquierdo |
| `Flecha Izq.` / `Flecha Der.` | Ir a la página anterior o siguiente del documento |
| `Esc` | Cerrar el editor flotante de texto o volver desde el Visor a *Recientes* |

---

## Preguntas Frecuentes (FAQ)

<details>
<summary><strong>¿Necesito estar conectado a internet para usar Edit-PDF?</strong></summary>
<br />
No. Todas las herramientas (incluida la conversión a Word y el reconocimiento de texto OCR) funcionan <strong>100% sin conexión a internet</strong>.
</details>

<details>
<summary><strong>¿Necesito instalar Python, Docker o Microsoft Word en mi computadora?</strong></summary>
<br />
No. El instalador <code>Edit-PDF-Setup.exe</code> es completamente autónomo y ya empaqueta internamente todo lo necesario para funcionar en Windows 10 y Windows 11 (64 bits).
</details>

<details>
<summary><strong>¿Puedo editar un PDF que fue escaneado como imagen?</strong></summary>
<br />
Los PDFs escaneados son fotografías de papel y no tienen texto seleccionable de fábrica. Para trabajar con ellos, pásalos primero por la herramienta <strong>Texto OCR</strong> (para extraer su texto o generar un <em>PDF Buscable</em>) o por <strong>PDF a Word</strong> para obtener un documento <code>.docx</code> editable.
</details>

<details>
<summary><strong>¿Dónde se guardan mis documentos recientes?</strong></summary>
<br />
El historial de tarjetas recientes se guarda únicamente de forma local en tu propia computadora para que puedas retomar la lectura rápido, y puedes quitar tarjetas individuales o vaciar todo el historial con un clic en <em>"Limpiar historial"</em>.
</details>

---

## Para Desarrolladores (Compilar desde Código Fuente)

Si eres programador y deseas modificar el proyecto o compilarlo desde cero en tu entorno local:

### Tecnologías Utilizadas
- **Interfaz de Escritorio**: Electron 33 + React 18 + TypeScript + Vite + Tailwind CSS + PDF.js.
- **Motor Local de Procesamiento**: Python + FastAPI + Uvicorn + PyMuPDF (`pymupdf`) + `pdf2docx` + OpenCV + RapidOCR (`onnxruntime`), empaquetado como binario nativo con `PyInstaller` y gestionado automáticamente en segundo plano por Electron.

### Requisitos de Desarrollo
- **Windows 10 / 11 (x64)**
- **Node.js 18+**
- **Python 3.11+**

### Comandos Principales

1. **Clonar e instalar todo el entorno automáticamente** *(crea `backend/.venv`, instala dependencias Python, descarga fuentes base, pre-carga modelos ONNX y ejecuta `npm install` en `frontend`)*:
   ```powershell
   git clone <URL_DEL_REPOSITORIO>
   cd Edit-PDF
   npm run setup
   ```

2. **Ejecutar en modo desarrollo** *(abre la ventana de Electron conectada en caliente a Vite e inicia automáticamente el motor Python local)*:
   ```powershell
   npm run dev
   ```

3. **Compilar el instalador independiente de producción (`Edit-PDF-Setup.exe`)**:
   ```powershell
   npm run dist
   ```
   El instalador final quedará generado en `frontend/release/Edit-PDF-Setup.exe`.

### Estructura del Proyecto

```text
Edit-PDF/
├── backend/                  # Motor local en Python (FastAPI + PyMuPDF + pdf2docx + RapidOCR + OpenCV)
│   ├── app/
│   │   ├── routers/          # Endpoints locales (/api/pdf/edit, /merge, /crop, /to-word, /ocr)
│   │   └── services/         # Lógica vectorial de edición, unión, recorte, Word y OCR 300 DPI
│   ├── fonts/                # Fuentes TrueType base incluidas junto al motor
│   ├── scripts/              # Preparación de fuentes/modelos y empaquetado PyInstaller
│   ├── main.py               # Servidor local autogestionado
│   └── requirements.txt      # Dependencias de Python
├── frontend/                 # Aplicación de escritorio (Electron + React + TypeScript + Tailwind)
│   ├── electron/             # Proceso principal, controles de ventana e inicio/apagado del motor
│   ├── public/               # Íconos de la aplicación (.svg, .png, .ico)
│   ├── scripts/              # Sincronización de recursos de compilación
│   └── src/                  # Componentes, vistas de herramientas y almacenamiento local
├── scripts/                  # Scripts maestros de automatización (setup, build-engine, launcher)
└── package.json              # Comandos unificados en la raíz (setup, dev, dist)
```
