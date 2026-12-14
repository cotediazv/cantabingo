#!/usr/bin/env bash
# Copias livianas de las historias de un mes para las pantallas verticales (14 dic).
# Uso: scripts/historias-livianas.sh 2026-12
# Lee public/flyers/<mes>/*_historia.jpg (de Code 2, 2160×3840) y deja public/historias/<mes>/<fecha>_<local>_<show>.jpg
# en 1080×1920 (unos 200 KB) y fuente.json con la huella de cada original: si después Code 2 corrige una historia,
# la Sala entrega la original hasta que se vuelva a correr este guion. Necesita ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."
mes="${1:?Falta el mes, ej. 2026-12}"
src="public/flyers/$mes"; dst="public/historias/$mes"
mkdir -p "$dst"
echo "{" > "$dst/fuente.json.tmp"; first=1
for f in "$src"/*_historia.jpg; do
  name="$(basename "$f")"
  [[ "$name" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}_ ]] || continue # solo las de un día (no la cartelera del mes)
  base="${name%_historia.jpg}"
  ffmpeg -loglevel error -y -i "$f" -vf "scale=1080:1920:flags=lanczos" -q:v 5 "$dst/$base.jpg"
  h="$(sha1sum "$f" | cut -d' ' -f1)"
  [ $first = 1 ] || echo "," >> "$dst/fuente.json.tmp"; first=0
  printf '  "%s": "%s"' "$base" "$h" >> "$dst/fuente.json.tmp"
done
printf '\n}\n' >> "$dst/fuente.json.tmp"; mv "$dst/fuente.json.tmp" "$dst/fuente.json"
ls -la "$dst"
