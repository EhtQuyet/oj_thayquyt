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
# Lấy bản vá của hệ điều hành và bỏ npm, thứ bản chạy không cần mà hay có lỗ hổng.
# NGAY_VA đổi theo ngày để Docker không dùng lại lớp cũ.
ARG NGAY_VA
RUN echo "Vá ngày ${NGAY_VA}" && apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-*
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/dist ./dist
USER node
CMD ["node", "--enable-source-maps", "dist/main.js"]
