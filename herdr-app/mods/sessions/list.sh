#!/bin/sh
# Sesiones de Claude Code, más recientes primero, una línea JSON por sesión.
# Uso: list.sh dir <carpeta-del-proyecto> | list.sh all
# Lee solo el final de cada .jsonl (tac | grep -m1) y la primera cwd: nunca el archivo entero.
base="$HOME/.claude/projects"
if [ "$1" = dir ]; then
  enc=$(printf '%s' "$2" | sed 's/[^A-Za-z0-9]/-/g')
  [ -d "$base/$enc" ] || exit 0
  find "$base/$enc" -maxdepth 1 -name '*.jsonl' -printf '%T@\t%p\n' | sort -rn | head -30
else
  find "$base" -mindepth 2 -maxdepth 2 -name '*.jsonl' -printf '%T@\t%p\n' | sort -rn | head -50
fi |
while IFS="$(printf '\t')" read -r t f; do
  title=$(tac "$f" 2>/dev/null | grep -m1 '"type":"ai-title"' | jq -r '.aiTitle // empty' 2>/dev/null)
  prompt=$(tac "$f" 2>/dev/null | grep -m1 '"type":"last-prompt"' | jq -r '.lastPrompt // empty' 2>/dev/null)
  cwd=$(grep -m1 -o '"cwd":"[^"]*"' "$f" 2>/dev/null | head -1 | jq -Rr 'sub("^\"cwd\":";"") | fromjson? // empty' 2>/dev/null)
  [ -z "$title$prompt" ] && continue
  jq -cn --arg id "$(basename "$f" .jsonl)" --arg t "$t" --arg title "$title" --arg prompt "$prompt" --arg cwd "$cwd" \
    '{id: $id, t: ($t | tonumber | floor), title: $title, prompt: $prompt, cwd: $cwd}'
done
