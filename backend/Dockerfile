FROM node:22.12.0-bookworm-slim AS imagemagick-build

ARG IMAGEMAGICK_VERSION=7.1.2-34
ARG IMAGEMAGICK_SOURCE_SHA256=f5163a573a1c1bff16358d0a592b2fb168ad0fd3b9dc5ff57dc7820eebc5cf79

RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        build-essential \
        ca-certificates \
        curl \
        libjpeg62-turbo-dev \
        libpng-dev \
        libwebp-dev \
        pkg-config \
    && rm -rf /var/lib/apt/lists/*

RUN curl --fail --location --silent --show-error \
        "https://github.com/ImageMagick/ImageMagick/archive/refs/tags/${IMAGEMAGICK_VERSION}.tar.gz" \
        --output /tmp/imagemagick.tar.gz \
    && echo "${IMAGEMAGICK_SOURCE_SHA256}  /tmp/imagemagick.tar.gz" | sha256sum --check --status \
    && tar -xzf /tmp/imagemagick.tar.gz -C /tmp \
    && cd "/tmp/ImageMagick-${IMAGEMAGICK_VERSION}" \
    && ./configure \
        --prefix=/usr/local \
        --with-jpeg=yes \
        --with-png=yes \
        --with-webp=yes \
        --with-modules=no \
        --without-magick-plus-plus \
        --with-perl=no \
        --disable-openmp \
    && make -j2 \
    && make install \
    && ldconfig

RUN magick -version | grep -F "ImageMagick ${IMAGEMAGICK_VERSION}" \
    && magick -list format | grep -E '^[[:space:]]*(JPEG|PNG|WEBP)\*?[[:space:]]'

FROM node:22.12.0-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app/backend

RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        ca-certificates \
        libjpeg62-turbo \
        libpng16-16 \
        libwebp7 \
        libwebpdemux2 \
        libwebpmux3 \
        poppler-utils \
        python3 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=imagemagick-build /usr/local /usr/local
RUN ldconfig \
    && python3 --version \
    && pdftotext -v 2>&1 | head -n 1 \
    && magick -version | grep -F 'ImageMagick 7.1.2-34' \
    && magick -list format | grep -E '^[[:space:]]*(JPEG|PNG|WEBP)\*?[[:space:]]'

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --chown=node:node . ./
USER node

EXPOSE 10000
CMD ["npm", "start"]
