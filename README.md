# Edit-PDF Studio (Windows Desktop App `.exe` + Docker Engine)

Aplicación nativa de escritorio para Windows (`.exe`) construida con **Electron + React + TypeScript + Tailwind CSS**, conectada a un motor local en contenedor **Docker con Python (FastAPI + PyMuPDF + pdf2docx + RapidOCR)**.

---

## ¿Cómo funciona la arquitectura de escritorio + Docker?

1. **La Ventana de Escritorio (`.exe` en Windows):** Corre de forma nativa en tu sistema Windows mediante Electron (sin abrir ningún navegador web).
2. **El Motor de Procesamiento PDF (Contenedor Docker):** Corre aislado dentro de Docker en `localhost:8000` con todas las librerías pesadas de Python (`PyMuPDF`, `pdf2docx`, `RapidOCR`) ya instaladas para que nadie tenga que configurar Python ni OCR manualmente en su PC.

---

## Cómo Ejecutar la App de Escritorio en Desarrollo

### Paso 1: Encender el motor Python en Docker
Desde la raíz del proyecto (`Edit-PDF`):

```powershell
docker compose up -d --build
```

### Paso 2: Abrir la Ventana Nativa de Escritorio en Windows
```powershell
cd frontend
npm install
npm run dev
```
*(Esto abrirá automáticamente la ventana nativa de escritorio **Edit-PDF Studio** en tu Windows).*

---

## Cómo Generar el Ejecutable `.exe` para Windows

Para compilar la aplicación y obtener el instalador `.exe` y la versión portable `.exe`:

```powershell
cd frontend
npm run build:win
```

Los archivos `.exe` se generarán automáticamente dentro de la carpeta:
`frontend/release/`
