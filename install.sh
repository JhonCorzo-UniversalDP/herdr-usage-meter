#!/usr/bin/env sh
# Copies the mod into herdr-app (it reloads on save) and checks it.
set -e
here="$(cd "$(dirname "$0")" && pwd)"
dest="$HOME/.config/herdr-app/mods/usage-meter"
mkdir -p "$dest"
cp "$here/usage-meter/main.js" "$here/usage-meter/rule.js" "$here/usage-meter/mod.json" "$dest/"
herdr-app check "$dest"
