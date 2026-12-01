#!/usr/bin/env bash
# Shared by export.sh, make-patches.sh and install.sh. Source it, don't run it.

REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
MANIFEST=$REPO/third-party.json
CACHE=${HERDR_PROFILE_CACHE:-${XDG_CACHE_HOME:-$HOME/.cache}/herdr-profile}

# What is mine, relative to the Herdr home. Everything else is Herdr's or a third party's.
OWN_PATHS=(
  layouts/nordic.json layouts/nordic.svg themes/nordic.json keys.json settings.json
  mods/clawd-party mods/nordic-toast mods/projects mods/sessions mods/urgent mods/usage
)

# Generated inside mods by Herdr or by installers: never copied into the repo, never diffed.
RSYNC_EXCLUDES=(--exclude=gpui-kit.d.ts --exclude=herdr.d.ts --exclude=jsconfig.json --exclude=/bin/ --exclude='.*')
DIFF_EXCLUDES=(-x gpui-kit.d.ts -x herdr.d.ts -x jsconfig.json -x bin -x '.*')

say()  { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!!\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31mxx\033[0m %s\n' "$*" >&2; exit 1; }
need() { local c; for c in "$@"; do command -v "$c" >/dev/null 2>&1 || die "falta el programa: $c"; done; }

field() { jq -r --arg id "$1" --arg f "$2" '.sources[] | select(.id == $id) | .[$f] // empty' "$MANIFEST"; }
source_ids() { jq -r '.sources[].id' "$MANIFEST"; }

# The pinned commit of a source, checked out in the cache. Prints its path.
fetch_source() {
  local id=$1 repo commit dir
  repo=$(field "$id" repo); commit=$(field "$id" commit)
  [ -n "$repo" ] && [ -n "$commit" ] || die "third-party.json: $id sin repo o commit"
  dir=$CACHE/src/$id
  if [ "$(git -C "$dir" rev-parse HEAD 2>/dev/null)" != "$commit" ]; then
    rm -rf "$dir" && mkdir -p "$dir"
    git -C "$dir" init -q
    git -C "$dir" fetch -q --depth 1 "$repo" "$commit" || die "no pude descargar $repo @ $commit"
    git -C "$dir" -c advice.detachedHead=false checkout -q FETCH_HEAD
  fi
  printf '%s\n' "$dir"
}

# Copies a source's folders and files, pristine, into a home-shaped tree.
# rsync --delete restores upstream before a patch; excluded files (bin/, *.d.ts) survive.
stage_source() {
  local id=$1 home=$2 src from to
  src=$(fetch_source "$id")
  while IFS=$'\t' read -r from to; do
    [ -n "$from" ] || continue
    [ -e "$src/$from" ] || die "$id: no existe $from en el commit fijado"
    if [ -d "$src/$from" ]; then
      mkdir -p "$home/$to"
      rsync -a --delete "${RSYNC_EXCLUDES[@]}" "$src/$from/" "$home/$to/"
    else
      mkdir -p "$(dirname "$home/$to")"
      cp "$src/$from" "$home/$to"
    fi
  done < <(jq -r --arg id "$id" '.sources[] | select(.id == $id) | .copy | to_entries[] | "\(.key)\t\(.value)"' "$MANIFEST")
}

copy_targets() { jq -r --arg id "$1" '.sources[] | select(.id == $id) | .copy | to_entries[].value' "$MANIFEST"; }
provided_mods() { jq -r '.sources[] | (.provides // [])[]' "$MANIFEST"; }
