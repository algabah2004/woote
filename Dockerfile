FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY outils/installer-wolof.mjs outils/
ARG WOOTE_TRANSCRIPTION=0
RUN if [ "$WOOTE_TRANSCRIPTION" = "1" ]; then \
      ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci --omit=dev --no-audit --no-fund && \
      npm cache clean --force && \
      node outils/installer-wolof.mjs && node outils/installer-wolof.mjs --fr; \
    fi
COPY serveur/ serveur/
COPY src/ src/
COPY medias/ medias/
COPY maplibre/ maplibre/
COPY polices/ polices/
COPY *.css *.html hors-ligne.js ./
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "serveur/en-ligne.js"]
