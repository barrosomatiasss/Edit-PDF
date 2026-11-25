from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import pdf_routes

app = FastAPI(
    title="Edit-PDF Local Engine",
    description="Motor local en Python para procesamiento y edición de archivos PDF",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(pdf_routes.router, prefix="/api/pdf", tags=["PDF Operations"])


@app.get("/health")
def health_check():
    return {"status": "ok", "engine": "PyMuPDF + pdf2docx + RapidOCR"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
