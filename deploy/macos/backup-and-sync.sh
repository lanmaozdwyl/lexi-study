#!/usr/bin/env bash
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${LEXI_APP_DIR:-$(cd "$SCRIPT_DIR/../.." && pwd)}"
DATA_DIR="${LEXI_DATA_DIR:-$APP_DIR/data}"
KEEP_COUNT="${LEXI_BACKUP_KEEP:-14}"
OFFSITE_DIR="${LEXI_OFFSITE_BACKUP_DIR:-}"

log() {
  printf '[%s] %s\n' "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "$*"
}

fail() {
  printf '[%s] 错误：%s\n' "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" "$*" >&2
  exit 1
}

if [[ -z "$APP_DIR" || ! -d "$APP_DIR" || -L "$APP_DIR" ]]; then
  fail "LEXI_APP_DIR 无效或为符号链接：$APP_DIR"
fi

if [[ ! -f "$APP_DIR/scripts/backup.mts" || ! -f "$APP_DIR/scripts/verify-backup.mts" ]]; then
  fail "在 LEXI_APP_DIR 中找不到备份或校验脚本：$APP_DIR"
fi

if [[ ! "$KEEP_COUNT" =~ ^[1-9][0-9]*$ ]]; then
  fail "LEXI_BACKUP_KEEP 必须为正整数，当前为：$KEEP_COUNT"
fi

if [[ -z "$DATA_DIR" || ! -d "$DATA_DIR" || -L "$DATA_DIR" ]]; then
  fail "LEXI_DATA_DIR 不存在或为符号链接：$DATA_DIR"
fi

SOURCE_DB="$DATA_DIR/lexi.sqlite"
if [[ ! -f "$SOURCE_DB" || -L "$SOURCE_DB" ]]; then
  fail "源数据库不存在或为符号链接：$SOURCE_DB"
fi

NODE_BIN="${NODE_BIN:-}"
if [[ -z "$NODE_BIN" ]]; then
  if command -v node >/dev/null 2>&1; then
    NODE_BIN="$(command -v node)"
  elif [[ -x "/opt/homebrew/bin/node" ]]; then
    NODE_BIN="/opt/homebrew/bin/node"
  elif [[ -x "/usr/local/bin/node" ]]; then
    NODE_BIN="/usr/local/bin/node"
  elif [[ -x "/usr/bin/node" ]]; then
    NODE_BIN="/usr/bin/node"
  else
    fail "找不到可执行 Node.js（需要 22.6+）"
  fi
fi

if [[ ! -x "$NODE_BIN" ]]; then
  fail "指定的 NODE_BIN 不可执行：$NODE_BIN"
fi

BACKUP_DIR="$DATA_DIR/backups"

log "开始执行在线备份（目录：$DATA_DIR，保留最新 $KEEP_COUNT 份）"
LEXI_DATA_DIR="$DATA_DIR" \
LEXI_BACKUP_CHECKSUM=1 \
LEXI_BACKUP_KEEP="$KEEP_COUNT" \
  "$NODE_BIN" --experimental-strip-types "$APP_DIR/scripts/backup.mts"

if [[ ! -d "$BACKUP_DIR" || -L "$BACKUP_DIR" ]]; then
  fail "备份目录不存在或为符号链接：$BACKUP_DIR"
fi

latest_name=""
while IFS= read -r entry; do
  if [[ "$entry" =~ ^lexi-[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}-[0-9]{2}-[0-9]{2}\.[0-9]{3}Z\.sqlite$ ]]; then
    if [[ -f "$BACKUP_DIR/$entry" && ! -L "$BACKUP_DIR/$entry" ]]; then
      if [[ -z "$latest_name" || "$entry" > "$latest_name" ]]; then
        latest_name="$entry"
      fi
    fi
  fi
done < <(LC_ALL=C ls -1 "$BACKUP_DIR")

if [[ -z "$latest_name" ]]; then
  fail "未在 $BACKUP_DIR 找到符合规范的最新备份文件"
fi

latest_backup="$BACKUP_DIR/$latest_name"
latest_checksum="$latest_backup.sha256"

if [[ ! -f "$latest_checksum" || -L "$latest_checksum" ]]; then
  fail "缺少最新的 SHA-256 校验文件：$latest_checksum"
fi

log "正在只读核验最新备份：$latest_backup"
"$NODE_BIN" --experimental-default-type=module --experimental-strip-types \
  "$APP_DIR/scripts/verify-backup.mts" --require-checksum "$latest_backup"

copy_if_missing() {
  local src="$1"
  local dst="$2"
  if [[ -L "$dst" ]]; then
    fail "异地备份目标存在符号链接，已拒绝：$dst"
  fi
  if [[ -e "$dst" ]]; then
    log "异地归档已存在，保持不覆盖：$dst"
    return 0
  fi
  cp -np "$src" "$dst"
  chmod 600 "$dst"
}

if [[ -n "$OFFSITE_DIR" ]]; then
  if [[ -L "$OFFSITE_DIR" ]]; then
    fail "LEXI_OFFSITE_BACKUP_DIR 不能是符号链接：$OFFSITE_DIR"
  fi
  mkdir -p -m 700 "$OFFSITE_DIR"

  offsite_backup="$OFFSITE_DIR/$latest_name"
  offsite_checksum="$OFFSITE_DIR/$latest_name.sha256"

  if [[ -L "$offsite_backup" || -L "$offsite_checksum" ]]; then
    fail "异地备份目录内目标文件为符号链接，已拒绝同步"
  fi

  log "正在同步最新备份到异地目录：$OFFSITE_DIR"
  backup_existed=0
  checksum_existed=0
  if [[ -e "$offsite_backup" ]]; then backup_existed=1; fi
  if [[ -e "$offsite_checksum" ]]; then checksum_existed=1; fi

  if command -v rsync >/dev/null 2>&1; then
    rsync -a --ignore-existing "$latest_backup" "$latest_checksum" "$OFFSITE_DIR/"
    if [[ "$backup_existed" -eq 0 ]]; then chmod 600 "$offsite_backup"; fi
    if [[ "$checksum_existed" -eq 0 ]]; then chmod 600 "$offsite_checksum"; fi
  else
    copy_if_missing "$latest_backup" "$offsite_backup"
    copy_if_missing "$latest_checksum" "$offsite_checksum"
  fi

  log "正在复验异地备份副本：$offsite_backup"
  "$NODE_BIN" --experimental-default-type=module --experimental-strip-types \
    "$APP_DIR/scripts/verify-backup.mts" --require-checksum "$offsite_backup"
fi

log "备份、校验与同步流程全部完成。"
