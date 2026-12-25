#!/bin/sh
# Lịch hằng ngày, chạy trong container `lich`: sao lưu mỗi đêm, dọn dữ liệu hết hạn vào Chủ nhật.
# Hỏng thì 15 phút sau thử lại. Container khởi động lại cũng không bỏ sót và không chạy trùng.
set -u
hour="${BACKUP_HOUR:-2}"
state=/sao-luu/.ngay-da-chay
metrics=/so-do/sao-luu.prom

report() {
  latest=$(ls -1 /sao-luu/thayquyt-*.tqsl 2>/dev/null | tail -n 1)
  at=0
  [ -n "$latest" ] && at=$(stat -c %Y "$latest")
  {
    echo "# HELP thayquyt_backup_last_success_timestamp_seconds Luc co ban sao luu moi nhat"
    echo "# TYPE thayquyt_backup_last_success_timestamp_seconds gauge"
    echo "thayquyt_backup_last_success_timestamp_seconds $at"
    echo "# HELP thayquyt_backup_failed Lan sao luu gan nhat bi hong"
    echo "# TYPE thayquyt_backup_failed gauge"
    echo "thayquyt_backup_failed $1"
  } >"$metrics.tam" && mv "$metrics.tam" "$metrics"
}

failed=0
trap 'exit 0' TERM INT
while true; do
  today=$(date +%F)
  if [ "$(date +%-H)" -ge "$hour" ] && [ "$(cat "$state" 2>/dev/null)" != "$today" ]; then
    if node src/cli/backup.ts; then
      failed=0
      echo "$today" >"$state"
      [ "$(date +%u)" = 7 ] && node src/cli/clean.ts
    else
      failed=1
      echo "Sao lưu hỏng, 15 phút nữa thử lại." >&2
    fi
  fi
  report "$failed"
  sleep 900 &
  wait $!
done
