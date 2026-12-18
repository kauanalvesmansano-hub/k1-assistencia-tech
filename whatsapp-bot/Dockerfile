# Robô do WhatsApp da K1 com voz local (Vosk para ouvir, Piper para falar) — tudo grátis
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pip ffmpeg wget unzip ca-certificates fonts-dejavu-core fontconfig \
  && rm -rf /var/lib/apt/lists/*
RUN pip3 install --no-cache-dir --break-system-packages vosk==0.3.45 piper-tts==1.3.0 edge-tts==7.4.2
WORKDIR /app
# modelos de voz em português (baixados uma vez, na instalação)
RUN mkdir -p modelos \
  && wget -q https://alphacephei.com/vosk/models/vosk-model-small-pt-0.3.zip -O /tmp/v.zip \
  && unzip -q /tmp/v.zip -d /tmp && mv /tmp/vosk-model-small-pt-0.3 modelos/vosk && rm /tmp/v.zip \
  && wget -q https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx -O modelos/voz.onnx \
  && wget -q https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx.json -O modelos/voz.onnx.json
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
CMD ["node", "index.js"]
