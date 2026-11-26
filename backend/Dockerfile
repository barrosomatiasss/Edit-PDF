FROM python:3.11-slim

WORKDIR /app

# Instalar Tesseract OCR con modelos neuronales LSTM (Español, Inglés, Portugués)
# y familias tipográficas TrueType de Debian main (Liberation/Arial/Times, Carlito/Calibri, Caladea/Cambria, DejaVu)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libgl1 \
    libglib2.0-0 \
    tesseract-ocr \
    tesseract-ocr-spa \
    tesseract-ocr-eng \
    tesseract-ocr-por \
    fonts-liberation2 \
    fonts-crosextra-carlito \
    fonts-crosextra-caladea \
    fonts-dejavu-core \
    fontconfig \
    && mkdir -p /usr/share/fonts/truetype/ubuntu \
    && python -c "import urllib.request; base='https://raw.githubusercontent.com/google/fonts/main/ufl/ubuntu/'; [urllib.request.urlretrieve(base+src, '/usr/share/fonts/truetype/ubuntu/'+dst) for src, dst in [('Ubuntu-Regular.ttf','Ubuntu-R.ttf'),('Ubuntu-Bold.ttf','Ubuntu-B.ttf'),('Ubuntu-Italic.ttf','Ubuntu-RI.ttf'),('Ubuntu-BoldItalic.ttf','Ubuntu-BI.ttf')]]" || true \
    && fc-cache -f -v \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
