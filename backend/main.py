"""Local FastAPI server entry point for the Edit-PDF Python engine."""

import io
import os
import sys
import multiprocessing
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import pdf_routes

# Redirigir stdout/stderr cuando el ejecutable corre sin ventana de consola (--noconsole en Windows)
if sys.stdout is None:
    sys.stdout = io.StringIO()
if sys.stderr is None:
    sys.stderr = io.StringIO()

app = FastAPI(
    title="Edit-PDF Local Engine",
    description="Motor local nativo en Python para procesamiento y edición de archivos PDF",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(pdf_routes.router, prefix="/api/pdf", tags=["PDF Operations"])


if __name__ == "__main__":
    multiprocessing.freeze_support()
    import uvicorn

    port = int(os.environ.get("EDITPDF_PORT", "8000"))
    is_frozen = getattr(sys, "frozen", False)

    if is_frozen:
        uvicorn.run(app, host="127.0.0.1", port=port, log_config=None)
    else:
        uvicorn.run(app, host="127.0.0.1", port=port)
