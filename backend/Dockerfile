FROM node:24-trixie-slim

ENV NODE_ENV=production HOST=0.0.0.0
WORKDIR /app/backend

RUN apt-get -o Acquire::Retries=3 update --error-on=any \
    && apt-get -o Acquire::Retries=3 install --yes --no-install-recommends \
        ca-certificates \
        imagemagick-7.q16 \
        poppler-data \
        poppler-utils \
        python3 \
    && rm -rf /var/lib/apt/lists/* \
    && python3 --version \
    && pdftotext -v \
    && magick -version | grep -E '^Version: ImageMagick 7\.' \
    && for format in JPEG PNG WEBP; do \
        magick -list format | grep -E "^[[:space:]]+${format}\\*?[[:space:]]+[[:alnum:]]+[[:space:]]+rw" || exit 1; \
    done

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund \
    && npm cache clean --force

COPY --chown=node:node src/ ./src/
COPY --chown=node:node database/ ./database/
COPY --chown=node:node scripts/ ./scripts/
USER node

EXPOSE 3000
CMD ["node", "src/server.js"]
