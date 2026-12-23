# Dùng chung cho api và judge-worker: --build-arg APP=api | judge-worker
FROM node:24-alpine AS build
WORKDIR /repo
RUN npm install -g pnpm@12.16.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
ARG APP
RUN pnpm install --offline --frozen-lockfile \
  && pnpm --filter "@thayquyt/${APP}" build \
  && pnpm --filter "@thayquyt/${APP}" deploy --legacy --prod /out

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/dist ./dist
USER node
CMD ["node", "--enable-source-maps", "dist/main.js"]
