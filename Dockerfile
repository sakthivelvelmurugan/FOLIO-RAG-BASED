FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 folio && mkdir /home/folio/data && chown folio /home/folio/data
WORKDIR /home/folio/app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=folio backend/app ./app
ENV DATA_DIR=/home/folio/data
USER folio
EXPOSE 7860
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","7860"]

