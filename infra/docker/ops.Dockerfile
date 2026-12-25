# Việc vận hành bản chạy thật: migration, seed, gán vai trò, sao lưu, dọn dữ liệu.
FROM node:24-alpine AS build
WORKDIR /repo
RUN npm install -g pnpm@12.16.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile && pnpm --filter @thayquyt/db deploy --legacy --prod /out

FROM node:24-alpine
# Lấy bản vá của hệ điều hành và bỏ npm, thứ bản chạy không cần mà hay có lỗ hổng.
# NGAY_VA đổi theo ngày để Docker không dùng lại lớp cũ.
ARG NGAY_VA
# Bản pg_dump phải bằng bản PostgreSQL đang chạy. tzdata để lịch chạy theo giờ Việt Nam.
RUN echo "Vá ngày ${NGAY_VA}" && apk upgrade --no-cache \
  && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-* \
  && apk add --no-cache postgresql17-client tzdata \
  && mkdir /sao-luu /so-do && chown node /sao-luu /so-do
ENV NODE_ENV=production BACKUP_DIR=/sao-luu
WORKDIR /app
COPY --from=build /out ./
COPY infra/trien-khai/lich.sh /usr/local/bin/lich
USER node
CMD ["sh", "/usr/local/bin/lich"]
