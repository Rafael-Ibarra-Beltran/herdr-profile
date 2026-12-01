#!/bin/sh
# Una línea TSV por proyecto: ruta, git (0/1), último uso (epoch s: sesión de Claude más reciente, o mtime de la carpeta).
for root in "$@"; do [ -d "$root" ] && find "$root" -mindepth 1 -maxdepth 1 -type d ! -name '.*'; done |
while IFS= read -r d; do
  enc=$(printf '%s' "$d" | sed 's/[^A-Za-z0-9]/-/g')
  c="$HOME/.claude/projects/$enc"; t=""
  [ -d "$c" ] && t=$(find "$c" -maxdepth 1 -name '*.jsonl' -printf '%T@\n' | sort -rn | head -1)
  [ -z "$t" ] && t=$(stat -c %Y "$d")
  g=0; [ -e "$d/.git" ] && g=1
  printf '%s\t%s\t%s\n' "$d" "$g" "${t%.*}"
done
