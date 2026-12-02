FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    TZ=Asia/Kolkata \
    PORT=8000 \
    SAATHI_PRODUCTION=1

# Build tools and MySQL client headers for mysqlclient
RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential pkg-config default-libmysqlclient-dev tzdata tesseract-ocr tesseract-ocr-eng tesseract-ocr-hin \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements_updated.txt .
RUN pip install --no-cache-dir -r requirements_updated.txt

COPY . .

EXPOSE 8000
CMD ["python", "wsgi.py"]
