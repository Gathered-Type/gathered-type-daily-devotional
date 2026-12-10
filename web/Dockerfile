# syntax=docker/dockerfile:1.7
# One image serves any site. The build is given no settings and reaches no CMS;
# every setting is read from the environment when the container starts.
FROM node:24.22.3-bookworm-slim AS base
WORKDIR /opt/app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global --no-audit --no-fund pnpm@10.32.1

FROM base AS dependencies
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=gtdd-web-pnpm,target=/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

FROM dependencies AS builder
COPY . .
RUN pnpm build && rm -rf .next/cache

FROM base AS production-dependencies
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=gtdd-web-pnpm,target=/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile --prod --store-dir /pnpm/store \
    # Only `next build` uses the compiler; the started server never loads it.
    && rm -rf node_modules/.pnpm/@next+swc-*

FROM node:24.22.3-bookworm-slim AS runtime
WORKDIR /opt/app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3460

COPY --from=production-dependencies --chown=node:node /opt/app/node_modules ./node_modules
COPY --from=builder --chown=node:node /opt/app/package.json /opt/app/next.config.mjs ./
# next.config.mjs reads the allowed image origins from the environment at start.
COPY --from=builder --chown=node:node /opt/app/lib/image-origins.mjs ./lib/image-origins.mjs
COPY --from=builder --chown=node:node /opt/app/public ./public
COPY --from=builder --chown=node:node /opt/app/licenses ./licenses
COPY --from=builder --chown=node:node /opt/app/.next ./.next
USER node
EXPOSE 3460

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3460)+'/api/health').then(r => process.exit(r.status === 200 ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0"]
