FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --no-audit --no-fund
COPY src ./src
COPY test ./test
RUN node src/build.mjs

FROM node:22-slim
LABEL org.opencontainers.image.source="https://github.com/romanvrable/mai-decision-xbox-demo"
LABEL org.opencontainers.image.description="Microsoft Ignite 2026 Xbox Research player-feedback classification demo with Microsoft-Decision-1.1 on Microsoft Foundry"
LABEL org.opencontainers.image.licenses="MIT"
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8768
COPY package.json ./
COPY --from=build /app/dist ./dist
COPY web ./web
COPY data ./data
RUN mkdir -p /app/runs && chown -R node:node /app
USER node
EXPOSE 8768
CMD ["node", "dist/src/server.js"]
