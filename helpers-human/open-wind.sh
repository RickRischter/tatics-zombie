#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
dir="$PWD/docs/meadow_ridge/sounds"
files=("$dir"/wind{01,02,03,04,05,06,07,08,09,10}.scd "$dir/wind.scd")
if command -v pw-jack >/dev/null; then
  exec pw-jack scide "${files[@]}"
fi
lib="$HOME/.local/share/tatics-zombie/pipewire-jack"
if [[ ! -f "$lib/libjack.so.0" ]]; then
  echo 'Install pipewire-jack to use this launcher.' >&2
  exit 1
fi
export LD_LIBRARY_PATH="$lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
exec scide "${files[@]}"
