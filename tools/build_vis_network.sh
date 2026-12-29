#!/bin/sh
# Build src/lib/vis-network.js from the "esnext" builds of vis-network and vis-data,
# which include no core-js polyfills (the store reviewers flag the polyfills as obfuscated code).
# The output is bundled with esbuild and is not minified.
# Usage: tools/build_vis_network.sh [vis-network version]
set -e
VERSION="${1:-10.3.18}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
cd "$WORK"
npm init -y >/dev/null
npm install --silent "vis-network@$VERSION" vis-data vis-util @egjs/hammerjs component-emitter keycharm uuid esbuild
cat > entry.mjs <<'EOF'
export { Network } from "vis-network/esnext/esm/vis-network.js";
export { DataSet, DataView } from "vis-data/esnext/esm/vis-data.js";
EOF
BANNER="/**
 * vis-network $VERSION and vis-data $(node -p 'require("vis-data/package.json").version'), unmodified
 * Sources: https://github.com/visjs/vis-network https://github.com/visjs/vis-data
 * Built from the npm packages' esnext builds with tools/build_vis_network.sh (esbuild, not minified)
 * Licensed under Apache-2.0 or MIT
 */"
npx esbuild entry.mjs --bundle --format=iife --global-name=vis --target=es2020 \
    --legal-comments=inline --banner:js="$BANNER" --outfile="$ROOT/src/lib/vis-network.js"
