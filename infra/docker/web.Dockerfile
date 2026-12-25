FROM node:24-alpine AS build
WORKDIR /repo
RUN npm install -g pnpm@12.16.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile && pnpm --filter @thayquyt/web build

# nginx lấy từ kho của Alpine chứ không dùng image nginx dựng sẵn: image đó có lúc nhiều tháng không vá.
FROM alpine:3.24
# NGAY_VA đổi theo ngày để Docker không dùng lại lớp cũ.
ARG NGAY_VA
RUN echo "Vá ngày ${NGAY_VA}" && apk upgrade --no-cache && apk add --no-cache nginx envsubst \
  && chown nginx /etc/nginx/http.d /etc/nginx/http.d/default.conf /run/nginx \
  && ln -sf /dev/stdout /var/log/nginx/access.log && ln -sf /dev/stderr /var/log/nginx/error.log
# Địa chỉ kho tệp mà trình duyệt tải ảnh, ví dụ https://tep.thayquyt.vn. Trống là không có kho.
ENV STORAGE_ORIGIN=""
COPY infra/docker/nginx.conf.template /etc/nginx/
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
USER nginx
EXPOSE 8080
STOPSIGNAL SIGQUIT
# Chỉ thay hai biến này, để $host và các biến của nginx còn nguyên.
CMD ["sh", "-c", "envsubst '$API_URL $STORAGE_ORIGIN' < /etc/nginx/nginx.conf.template > /etc/nginx/http.d/default.conf && exec nginx -g 'daemon off;'"]
