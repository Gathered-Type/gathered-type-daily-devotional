# syntax=docker/dockerfile:1.7
FROM node:26.14.0-bookworm-slim AS dependencies
WORKDIR /opt/app

COPY package.json package-lock.json ./
COPY patches ./patches
RUN --mount=type=cache,id=gtdd-cms-npm,target=/root/.npm,sharing=locked \
    npm ci --no-audit --no-fund

FROM dependencies AS builder
COPY . .
ARG STRAPI_ADMIN_CKEDITOR_LICENSE_KEY=GPL
ENV NODE_ENV=production STRAPI_TELEMETRY_DISABLED=true
RUN NODE_OPTIONS=--max-old-space-size=4096 npm run build

FROM node:26.14.0-bookworm-slim AS runtime
WORKDIR /opt/app
ENV NODE_ENV=production HOST=0.0.0.0 STRAPI_TELEMETRY_DISABLED=true

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ARG PG_CLIENT_VERSION=19
ADD --checksum=sha256:0144068502a1eddd2a0280ede10ef607d1ec592ce819940991203941564e8e76 --chmod=0644 https://www.postgresql.org/media/keys/ACCC4CF8.asc /etc/apt/keyrings/postgresql.asc
RUN . /etc/os-release \
  && printf 'deb [signed-by=/etc/apt/keyrings/postgresql.asc] https://apt.postgresql.org/pub/repos/apt %s-pgdg main\n' "$VERSION_CODENAME" > /etc/apt/sources.list.d/pgdg.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends "postgresql-client-${PG_CLIENT_VERSION}" \
  && rm -rf /var/lib/apt/lists/*

COPY --from=builder --chown=node:node /opt/app/package*.json ./
COPY --from=builder --chown=node:node /opt/app/node_modules ./node_modules
COPY --from=builder --chown=node:node /opt/app/build ./build
COPY --from=builder --chown=node:node /opt/app/config ./config
COPY --from=builder --chown=node:node /opt/app/database ./database
COPY --from=builder --chown=node:node /opt/app/public ./public
COPY --from=builder --chown=node:node /opt/app/scripts ./scripts
COPY --from=builder --chown=node:node /opt/app/src ./src
COPY --from=builder --chown=node:node /opt/app/favicon.png /opt/app/THIRD_PARTY_NOTICES.md ./
RUN mkdir -p /run/reader /opt/app/public/uploads \
  && chown node:node /run/reader /opt/app/public/uploads
USER node
EXPOSE 1340

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||1340)+'/_health').then(r => process.exit(r.status === 204 ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "run", "start"]
