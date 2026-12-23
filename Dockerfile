FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home tiq && chown tiq:tiq /app
COPY app.py test.py ./
COPY backend backend
COPY migrations migrations
COPY public public
COPY vendor vendor
COPY setup_assets.py .
RUN python setup_assets.py
USER tiq
HEALTHCHECK --interval=5s --timeout=3s --retries=12 CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2)"
CMD ["python","-m","uvicorn","app:app","--host","0.0.0.0","--port","8000","--no-proxy-headers"]
