#!/bin/sh
# npm install --no-save assemblyscript@0.28.8, then run this script from the repo root
set -eu
src=$(mktemp --suffix=.ts)
trap 'rm -f "$src"' EXIT
cp tools/sky-render/raster.as "$src"
asc "$src" --runtime stub --noAssert --optimizeLevel 3 --shrinkLevel 0 --initialMemory 2 -o public/poker/three/render.wasm
