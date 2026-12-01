#!/usr/bin/env bash
# Installs this Herdr profile: third-party mods and layouts at their pinned commits plus
# my patches, my own layout/keys/mods, the installers that build or download binaries,
# and the extras outside Herdr.
#
# Usage: scripts/install.sh [--home DIR] [--test] [--skip-installers] [--skip-extras]
#   --home DIR         Herdr home to install into (default: $HERDR_APP_HOME or ~/.config/herdr-app)
#   --test             trial install into DIR: touches nothing outside it (no window commands,
#                      no gitview/auto-title installers, no extras, no backup)
#   --skip-installers  skip gitview, auto-title's service and the Branch PR/Issue helpers
#   --skip-extras      skip ~/.config/herdr-core/templates and ~/.claude/claude-usage-writer.sh
set -euo pipefail
source "$(dirname "$0")/lib.sh"

HOME_DIR=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
TEST=0 SKIP_INSTALLERS=0 SKIP_EXTRAS=0
while [ $# -gt 0 ]; do
  case $1 in
    --home) HOME_DIR=$2; shift ;;
    --test) TEST=1 ;;
    --skip-installers) SKIP_INSTALLERS=1 ;;
    --skip-extras) SKIP_EXTRAS=1 ;;
    -h|--help) sed -n '2,13p' "$0"; exit 0 ;;
    *) die "argumento desconocido: $1" ;;
  esac
  shift
done
need git curl jq rsync patch
mkdir -p "$HOME_DIR"
HOME_DIR=$(cd "$HOME_DIR" && pwd)
export HERDR_APP_HOME=$HOME_DIR
# Claude Code often runs inside a Herdr terminal; some installers "hc kill" their own terminal.
unset HC_TERMINAL_ID

app_up() { [ "$TEST" = 0 ] && command -v herdr-app >/dev/null && herdr-app status >/dev/null 2>&1; }

# 0. Backup of what is there now.
if [ "$TEST" = 0 ] && [ -n "$(ls -A "$HOME_DIR" 2>/dev/null)" ]; then
  bk=$HOME/.local/share/herdr-app-backups/$(date +%F-%H%M%S)-pre-profile
  base=$(basename "$HOME_DIR")
  mkdir -p "$bk"
  tar -C "$(dirname "$HOME_DIR")" -czf "$bk/herdr-app.tgz" --exclude="$base/herdr-app.sock" \
    --exclude="$base/frame" --exclude="$base/update-notes-media" "$base"
  say "Backup: $bk/herdr-app.tgz"
fi

# 1. Third parties at their pinned commit, then my patches on top.
for id in $(source_ids); do
  [ -n "$(copy_targets "$id")" ] || continue
  say "Terceros: $id"
  stage_source "$id" "$HOME_DIR"
  if [ -f "$REPO/patches/$id.patch" ]; then
    patch -p1 --forward --batch --no-backup-if-mismatch -r - -s -d "$HOME_DIR" < "$REPO/patches/$id.patch" \
      || die "$id: el parche no aplica (¿cambió el commit fijado?)"
  fi
done

# 2. Mine.
copy_own() {
  local p
  for p in "$@"; do
    if [ -d "$REPO/herdr-app/$p" ]; then
      mkdir -p "$HOME_DIR/$p"
      rsync -a --delete "${RSYNC_EXCLUDES[@]}" "$REPO/herdr-app/$p/" "$HOME_DIR/$p/"
    elif [ -f "$REPO/herdr-app/$p" ]; then
      mkdir -p "$(dirname "$HOME_DIR/$p")"
      cp "$REPO/herdr-app/$p" "$HOME_DIR/$p"
    fi
  done
}
say "Lo mío: layout Nordic, tema, teclas, ajustes y mods propios"
copy_own "${OWN_PATHS[@]}"

# 3. Show Nordic before installers that patch "the shown layout" (else gitview makes main-copy).
if app_up; then
  herdr-app do layout.switch '{"name":"nordic"}' >/dev/null || warn "no pude cambiar a nordic"
  sleep 1
fi

# 4. Installers.
if [ "$SKIP_INSTALLERS" = 0 ]; then
  need go
  munza=$(fetch_source munza)
  for m in branch-pr branch-issue; do
    say "Compilando $m"
    flag=()
    if [ -d "$HOME_DIR/mods/$m" ]; then flag=(--update); fi
    (cd "$munza/$m" && go -C helper run ./install "${flag[@]}") || die "$m: falló su instalador"
  done
  if [ "$TEST" = 0 ]; then
    if app_up; then
      say "gitview $(field gitview release)"
      gv=$(fetch_source gitview)
      sh "$gv/install.sh" --app --version "$(field gitview release)" || warn "gitview: falló su instalador"
      # Tracing (local logs) off, as I have it. The command toggles, so only when not off yet.
      if ! grep -q '"gitview.trace":false' "$HOME_DIR/shared.json" 2>/dev/null; then
        herdr-app do mod.open --name gitview-tracing >/dev/null 2>&1 || warn "gitview: no pude apagar el tracing"
      fi
    else
      warn "Herdr no está abierto: gitview no se instaló (ábrelo y vuelve a correr el script)"
    fi
    ver=$(field auto-title release); ver=${ver#v}
    say "auto-title $ver (servicio systemd de usuario)"
    tmp=$(mktemp -d)
    url=https://github.com/kryptamine/herdr-auto-title/releases/download/v$ver
    asset=herdr-auto-title-linux-amd64
    curl -fsSL -o "$tmp/$asset" "$url/$asset" && curl -fsSL -o "$tmp/SHA256SUMS" "$url/SHA256SUMS" \
      || die "auto-title: no pude descargar v$ver"
    want=$(awk -v a="$asset" '$2 == a || $2 == "*" a { print $1; exit }' "$tmp/SHA256SUMS")
    have=$(sha256sum "$tmp/$asset" | cut -d' ' -f1)
    { [ -n "$want" ] && [ "$want" = "$have" ]; } || die "auto-title: el checksum no coincide"
    chmod 755 "$tmp/$asset"
    "$tmp/$asset" desktop install
    rm -rf "$tmp"
  fi
fi

# 5. The installers edit keys.json and the shown layout: mine win.
copy_own keys.json layouts/nordic.json

# 6. Extras outside Herdr.
if [ "$TEST" = 0 ] && [ "$SKIP_EXTRAS" = 0 ]; then
  say "Extras: plantillas de herdr-core y el escritor de uso de Claude"
  mkdir -p "$HOME/.config/herdr-core/templates" "$HOME/.claude"
  cp --backup=numbered "$REPO"/extras/herdr-core/templates/*.md "$HOME/.config/herdr-core/templates/"
  if [ -f "$REPO/extras/claude/skills/herdr-core/SKILL.md" ] && [ ! -f "$HOME/.claude/skills/herdr-core/SKILL.md" ]; then
    mkdir -p "$HOME/.claude/skills/herdr-core"
    cp "$REPO/extras/claude/skills/herdr-core/SKILL.md" "$HOME/.claude/skills/herdr-core/"
  fi
  if [ ! -f "$HOME/.claude/claude-usage-writer.sh" ]; then
    cp "$REPO/extras/claude/claude-usage-writer.sh" "$HOME/.claude/"
    chmod 755 "$HOME/.claude/claude-usage-writer.sh"
  fi
fi

# 7. Check every mod this profile puts in place.
if command -v herdr-app >/dev/null; then
  say "Comprobando mods"
  fails=0
  mods=$( { for p in "${OWN_PATHS[@]}"; do echo "$p"; done
            for id in $(source_ids); do copy_targets "$id"; done
            provided_mods | sed 's#^#mods/#'; } | grep '^mods/' | sort -u)
  for m in $mods; do
    if [ ! -d "$HOME_DIR/$m" ]; then
      [ "$TEST" = 1 ] || warn "no está: $m"
      continue
    fi
    herdr-app check "$HOME_DIR/$m" >/dev/null 2>&1 || { warn "falla: herdr-app check $HOME_DIR/$m"; fails=$((fails + 1)); }
  done
  if [ "$fails" = 0 ]; then say "Todos los mods pasan herdr-app check"; else warn "$fails mod(s) con errores"; fi
fi

cat <<EOF

Hecho. A mano, si es una máquina nueva:
  - Si un layout alternativo no aparece, cierra y abre Herdr una vez (temas nuevos).
  - Barra de uso: añade el escritor a tu statusLine de Claude Code (ver README).
  - GitHub (issues, PRs, Branch PR): gh auth login
EOF
