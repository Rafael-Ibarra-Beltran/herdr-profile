#!/bin/sh
# Guarda los rate_limits que Claude Code pasa a la statusline, para la barra de uso de Herdr.
# Recibe el JSON de la statusline en stdin. No imprime nada.
dir="$HOME/.cache/claude-usage"
mkdir -p "$dir" || exit 0
tmp=$(mktemp "$dir/.usage.XXXXXX") || exit 0
jq -c 'select(.rate_limits != null) | {rate_limits, at: now}' > "$tmp" 2>/dev/null
if [ -s "$tmp" ]; then mv -f "$tmp" "$dir/usage.json"; else rm -f "$tmp"; fi
exit 0
