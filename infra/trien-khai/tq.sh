#!/usr/bin/env bash
# Mọi việc vận hành bản chạy thật. Gõ ./tq.sh để xem danh sách lệnh.
set -euo pipefail
cd "$(dirname "$0")"

die() { echo "Dừng: $*" >&2; exit 1; }
say() { echo; echo "== $*"; }
running_tag() { cat .tag 2>/dev/null || die "chưa triển khai lần nào"; }
dc() { TAG="${TAG:-$(running_tag)}" docker compose "$@"; }
# Bỏ qua lịch chạy, chỉ mượn image và mạng của `lich`. -T để dùng được cả trong script.
ops() { dc run --rm -T --no-deps lich node "src/cli/$1.ts" "${@:2}"; }

start() {
  dc up -d --remove-orphans --wait --wait-timeout 180 || return 1
  # nginx nhớ địa chỉ của API từ lúc khởi động; API vừa thay thì địa chỉ có thể đã đổi.
  dc exec -T web nginx -s reload
}

check_env() {
  [ -f .env ] || die "chưa có .env. Chạy ./tq.sh khoi-tao trước"
  docker compose version >/dev/null || die "chưa cài Docker Compose"
}

cmd_khoi_tao() {
  [ ! -e .env ] || die ".env đã có. Không ghi đè vì mất khoá cũ là mất dữ liệu"
  (
    umask 077
    while IFS= read -r line; do
      case "$line" in
        BACKUP_KEY=) echo "BACKUP_KEY=$(openssl rand -base64 32)" ;;
        POSTGRES_PASSWORD= | REDIS_PASSWORD= | STORAGE_SECRET_KEY= | AUTH_TOKEN_SECRET= | METRICS_TOKEN=)
          echo "$line$(openssl rand -hex 32)" ;;
        *) echo "$line" ;;
      esac
    done <mau.env >.env
  )
  echo "Đã tạo $(pwd)/.env với các khoá mới."
  echo "Việc tiếp: điền phần đầu của tệp, rồi chép BACKUP_KEY ra hai nơi khác máy chủ này."
}

cmd_trien_khai() {
  check_env
  [ -z "$(git status --porcelain)" ] || die "có tệp sửa dở. Bản chạy thật phải đúng một commit"
  local old
  old=$(cat .tag 2>/dev/null || true)
  TAG=$(git rev-parse --short=12 HEAD)
  export TAG
  dc config --quiet
  say "Dựng image cho commit $TAG"
  dc build --pull --build-arg "NGAY_VA=$(date +%F)"
  say "Bật PostgreSQL, Redis và kho tệp"
  dc up -d --wait postgres redis storage
  if [ -n "$old" ]; then
    say "Sao lưu trước khi đổi"
    ops backup
  fi
  say "Migration và dữ liệu gốc"
  ops migrate
  ops seed
  say "Bật bản mới"
  if ! start; then
    dc ps -a
    [ -z "$old" ] || echo "Muốn quay lại bản cũ: ./tq.sh quay-lui $old" >&2
    die "bản mới không khoẻ. Xem log: ./tq.sh nhat-ky api"
  fi
  # Triển khai lại đúng commit cũ thì giữ nguyên bản để quay lui.
  if [ -n "$old" ] && [ "$old" != "$TAG" ]; then echo "$old" >.tag-truoc; fi
  echo "$TAG" >.tag
  say "Xong. Đang chạy $TAG"
}

cmd_quay_lui() {
  check_env
  local old to
  old=$(running_tag)
  to=${1:-$(cat .tag-truoc 2>/dev/null || true)}
  [ -n "$to" ] || die "không có bản trước. Nêu tag: ./tq.sh quay-lui <tag>"
  for app in web api ops; do
    docker image inspect "thayquyt-$app:$to" >/dev/null 2>&1 || die "không còn image thayquyt-$app:$to"
  done
  TAG=$to start
  echo "$old" >.tag-truoc
  echo "$to" >.tag
  say "Đã quay về $to. Database giữ nguyên"
}

cmd_sao_luu() { check_env; ops backup; }

cmd_lay_sao_luu() {
  check_env
  local to=${1:?Nêu thư mục nhận: ./tq.sh lay-sao-luu <thư mục>} name
  mkdir -p "$to"
  name=$(dc exec -T lich sh -c 'ls -1 /sao-luu/thayquyt-*.tqsl | tail -n 1') || die "chưa có bản nào"
  dc cp "lich:$name" "$to/"
  echo "Đã chép $(basename "$name") vào $to"
}

cmd_dien_tap() {
  check_env
  local db=thayquyt_dien_tap
  psql() { dc exec -T postgres psql -q -v ON_ERROR_STOP=1 -U thayquyt -d postgres -c "$1"; }
  psql "drop database if exists $db"
  psql "create database $db"
  # Khôi phục hỏng thì vẫn phải dọn database tạm.
  local ok=0
  dc run --rm -T --no-deps lich sh -c '
    file=$(ls -1 /sao-luu/thayquyt-*.tqsl | tail -n 1) || exit 1
    echo "Tệp: $file"
    RESTORE_DATABASE_URL="${DATABASE_URL%/*}/'"$db"'" node src/cli/restore.ts "$file"' || ok=1
  psql "drop database $db"
  [ "$ok" = 0 ] || die "bản sao lưu mới nhất KHÔNG khôi phục được"
}

cmd_vai_tro() { check_env; ops role "$@"; }
cmd_trang_thai() { check_env; echo "Đang chạy: $(running_tag)"; dc ps -a; }
cmd_nhat_ky() { check_env; dc logs --tail 200 "$@"; }
cmd_tat() { check_env; dc down; echo "Đã tắt. Dữ liệu còn nguyên, bật lại bằng ./tq.sh bat"; }
cmd_bat() { check_env; start; }

usage() {
  cat <<'TEXT'
./tq.sh khoi-tao              Tạo .env và tự sinh khoá (một lần)
./tq.sh trien-khai            Đưa commit đang có lên chạy: dựng, sao lưu, migration, thay bản mới
./tq.sh quay-lui [tag]        Chạy lại bản trước, không đụng database
./tq.sh trang-thai            Phần nào đang chạy
./tq.sh nhat-ky [phần]        Log gần nhất: api, worker, web, lich...
./tq.sh sao-luu               Sao lưu ngay
./tq.sh lay-sao-luu <thư mục> Chép bản sao lưu mới nhất ra ngoài
./tq.sh dien-tap              Khôi phục thử bản mới nhất vào database tạm rồi bỏ
./tq.sh vai-tro <email> +admin Gán vai trò
./tq.sh tat | bat             Tắt, bật cả hệ thống, giữ dữ liệu
TEXT
}

case "${1:-}" in
  khoi-tao | trien-khai | quay-lui | trang-thai | nhat-ky | sao-luu | lay-sao-luu | dien-tap | vai-tro | tat | bat)
    "cmd_${1//-/_}" "${@:2}" ;;
  *) usage ;;
esac
