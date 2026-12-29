#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/site"
npm run build
{
  echo "棋室  |  网站客户端源代码与构建方式见 /source.zip"
  echo "JavaScript source code under GPL-3.0-or-later. Media assets are separate."
  echo "elephantops 0.1.1 by Luca Ferranti and Niklas Fiekas (original chessops)"
  for f in node_modules/elephantops/LICENSE node_modules/@badrap/result/LICENSE node_modules/qrcode/license node_modules/dijkstrajs/LICENSE.md node_modules/chess.js/LICENSE; do
    echo
    echo "$f"
    cat "$f"
    echo
  done
} > public/license.txt
cat > BUILD.txt <<'END'
棋室 4.1.3
Use Node.js 24+ with npm. From this directory run
    npm ci
    npx --no-install esbuild src/main.js --bundle --target=es2020 --format=esm --outfile=public/app.js --minify
    npx --no-install esbuild src/club/main.js --bundle --target=es2020 --format=esm --outfile=public/club.js --minify
npm run build also rebuilds packs from original MP3s in the full distribution.
The two entry pages are public/club.html (/) and public/index.html (/xiangqi).
CSS is in public/club.css and public/style.css. The optional resumable delivery layer uses client-delivery.mjs, public/arrival.css and src/club/arrival.js.
Media can be loaded separately from the /audio, /club and /assets paths of this site.
The two inline preview sheets in src/club/mini.js are artwork, separate from the software license.
This browser source package contains no user data or server configuration.
END
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
zip -qrX "$tmp/client.zip" pack.mjs client-delivery.mjs src public/{index.html,club.html,style.css,club.css,arrival.css,license.txt} package.json package-lock.json BUILD.txt node_modules/elephantops/{src,dist/esm,package.json,LICENSE} node_modules/dijkstrajs/{dijkstra.js,LICENSE.md,package.json} node_modules/qrcode/{lib,license,package.json} node_modules/@badrap/result/{src,dist,package.json,LICENSE} node_modules/chess.js/{src,dist/esm,package.json,LICENSE} -x '*.DS_Store'
unzip -tq "$tmp/client.zip"
mv "$tmp/client.zip" public/source.zip

