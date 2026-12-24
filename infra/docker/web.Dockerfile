FROM node:24-alpine AS build
WORKDIR /repo
RUN npm install -g pnpm@12.16.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile && pnpm --filter @thayquyt/web build

FROM nginxinc/nginx-unprivileged:stable-alpine
# Địa chỉ kho tệp mà trình duyệt tải ảnh, ví dụ https://tep.thayquyt.vn. Trống là không có kho.
ENV STORAGE_ORIGIN=""
COPY infra/docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
