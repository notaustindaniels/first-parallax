# ===========================================================================
# Stage 1: Build
# ===========================================================================
FROM node:20-slim AS build

WORKDIR /app

# Copy lockfiles first for Docker layer caching
COPY package.json package-lock.json ./

# Install all dependencies (including devDeps needed for build)
RUN npm ci

# Copy source code and build config
COPY src/ src/
COPY tsconfig.json tsconfig.build.json ./

# Run TypeScript compilation and page bundle build
RUN npm run build

# ===========================================================================
# Stage 2: Production
# ===========================================================================
FROM node:20-slim

# OCI metadata labels
LABEL org.opencontainers.image.authors="depthkit contributors"
LABEL org.opencontainers.image.description="depthkit - 2.5D parallax video rendering engine using Puppeteer, Three.js, and FFmpeg"

# Production environment
ENV NODE_ENV=production

WORKDIR /app

# Install Chromium, FFmpeg, fonts, and required shared libraries in a single
# RUN layer. Clean up apt cache in the same layer to minimize image size.
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-liberation \
    fonts-noto-color-emoji \
    fonts-freefont-ttf \
    libnss3 \
    libatk-bridge2.0-0 \
    libgbm1 \
    libasound2 \
    libxshmfence1 \
    ffmpeg \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Puppeteer environment: use system Chromium instead of downloading bundled one
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Copy lockfiles and install production-only dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy built artifacts from the build stage (dist/ only, no src/)
COPY --from=build /app/dist/ dist/

# Make CLI entry point executable
RUN chmod +x dist/cli.js

# Create a non-root user for running the application
RUN adduser --disabled-password --gecos "" depthkit \
    && chown -R depthkit:depthkit /app \
    && chmod 1777 /tmp

# Switch to non-root user
USER depthkit

# Health check: verify the CLI can start
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
    CMD node dist/cli.js --version || exit 1

# Use exec form for proper signal forwarding (SIGTERM handling)
ENTRYPOINT ["node", "dist/cli.js"]
