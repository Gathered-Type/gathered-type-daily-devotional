FROM node:24.22.3-bookworm-slim
WORKDIR /app
RUN npm install -g pnpm@10.32.1
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_SERVER_URL
ARG NEXT_PUBLIC_SITE_LOCALE=en
ARG STRAPI_MEDIA_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build && chown -R node:node .next
USER node
ENV NODE_ENV=production
EXPOSE 3460
HEALTHCHECK --interval=30s --timeout=10s --retries=4 \
  CMD node -e "fetch('http://127.0.0.1:3460/api/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","--env-file=/run/reader/tokens.env","node_modules/next/dist/bin/next","start","-H","0.0.0.0","-p","3460"]
