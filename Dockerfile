FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m club && chown club /app
COPY . .
USER club
ENV HOST=0.0.0.0
CMD ["python","server.py"]
