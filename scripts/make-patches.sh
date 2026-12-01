#!/usr/bin/env bash
# Rebuilds patches/<id>.patch: my changes to third-party mods and layouts, as a diff
# between their pinned commit and what is installed now.
# Usage: scripts/make-patches.sh [id ...]      (default: every source)
set -euo pipefail
source "$(dirname "$0")/lib.sh"
need git jq rsync diff

HOME_DIR=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
ids=("$@")
if [ "${#ids[@]}" -eq 0 ]; then mapfile -t ids < <(source_ids); fi

for id in "${ids[@]}"; do
  mapfile -t targets < <(copy_targets "$id")
  [ "${#targets[@]}" -gt 0 ] || continue
  work=$CACHE/diff/$id
  rm -rf "$work" && mkdir -p "$work/a" "$work/b"
  stage_source "$id" "$work/a"
  for t in "${targets[@]}"; do
    if [ -d "$HOME_DIR/$t" ]; then
      mkdir -p "$work/b/$t"
      rsync -a "${RSYNC_EXCLUDES[@]}" "$HOME_DIR/$t/" "$work/b/$t/"
    elif [ -f "$HOME_DIR/$t" ]; then
      mkdir -p "$(dirname "$work/b/$t")"
      cp "$HOME_DIR/$t" "$work/b/$t"
    else
      warn "$id: $t no está instalado"
    fi
  done
  out=$REPO/patches/$id.patch
  rc=0
  (cd "$work" && diff -ruN "${DIFF_EXCLUDES[@]}" a b) > "$out.tmp" || rc=$?
  case $rc in
    0) rm -f "$out.tmp" "$out" ;;
    1) mv "$out.tmp" "$out"; say "$id: $(grep -c '^+++ ' "$out") archivo(s) con cambios -> patches/$id.patch" ;;
    *) rm -f "$out.tmp"; die "$id: diff falló" ;;
  esac
done
