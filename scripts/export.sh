#!/usr/bin/env bash
# Copies my Herdr profile from the live config into this repo, ready to commit.
# Usage: scripts/export.sh            (then: git add -A && git commit)
set -euo pipefail
source "$(dirname "$0")/lib.sh"
need rsync jq

HOME_DIR=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
[ -d "$HOME_DIR" ] || die "no existe $HOME_DIR"
OUT=$REPO/herdr-app

say "Lo mío: $HOME_DIR -> herdr-app/"
for p in "${OWN_PATHS[@]}"; do
  if [ -d "$HOME_DIR/$p" ]; then
    mkdir -p "$OUT/$p"
    rsync -a --delete "${RSYNC_EXCLUDES[@]}" "$HOME_DIR/$p/" "$OUT/$p/"
  elif [ -f "$HOME_DIR/$p" ]; then
    mkdir -p "$(dirname "$OUT/$p")"
    cp "$HOME_DIR/$p" "$OUT/$p"
  else
    warn "falta $p en $HOME_DIR"
  fi
done

say "Extras fuera de Herdr -> extras/"
mkdir -p "$REPO/extras/herdr-core/templates" "$REPO/extras/claude"
if [ -d "$HOME/.config/herdr-core/templates" ]; then
  rsync -a --delete "$HOME/.config/herdr-core/templates/" "$REPO/extras/herdr-core/templates/"
fi
if [ -f "$HOME/.claude/skills/herdr-core/SKILL.md" ]; then
  mkdir -p "$REPO/extras/claude/skills/herdr-core"
  cp "$HOME/.claude/skills/herdr-core/SKILL.md" "$REPO/extras/claude/skills/herdr-core/"
fi
if [ -f "$HOME/.claude/claude-usage-writer.sh" ]; then
  cp "$HOME/.claude/claude-usage-writer.sh" "$REPO/extras/claude/"
fi

# Mods nobody accounts for: not Herdr's, not mine, not in third-party.json.
known=$( { jq -r 'keys[]' "$HOME_DIR/installed.json" 2>/dev/null || true
           for p in "${OWN_PATHS[@]}"; do echo "${p#mods/}"; done
           for id in $(source_ids); do copy_targets "$id" | sed -n 's#^mods/##p'; done
           provided_mods; } | sort -u)
unknown=()
for d in "$HOME_DIR"/mods/*/; do
  m=$(basename "$d")
  grep -qxF "$m" <<<"$known" || unknown+=("$m")
done
if [ "${#unknown[@]}" -gt 0 ]; then
  warn "Mods sin dueño (no son de Herdr, ni tuyos, ni están en third-party.json): ${unknown[*]}"
  warn "Si es tuyo, añádelo a OWN_PATHS en scripts/lib.sh; si es de otro, a third-party.json."
fi

say "Listo. Revisa con: git -C $REPO status"
