#!/bin/bash
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
here=$(cd "$(dirname "$0")" && pwd -P)
base=$(cd "$here/.." && pwd -P)/work
web=local.nues.chess.web
localurl=http://127.0.0.1:8319
if [[ ! -f "$base/site/server.mjs" ]]; then
  echo '没有找到棋室目录，请在原项目内运行，或将完整运行包解压后再启动。'
  exit 1
fi
cd "$base"
mkdir -p run
nodebin=$(command -v node || true)
if [[ -z "$nodebin" ]]; then echo '启动棋室需要 Node.js 24 或更高版本。'; exit 1;fi
if ! "$nodebin" -p 'Number(process.versions.node.split(".")[0])>=24' | grep -q true; then echo '请安装 Node.js 24 或更高版本。';exit 1;fi
function loadedService() { launchctl list "$1" >/dev/null 2>&1; }
function verifyOwner() {
 if loadedService "$1" && ! launchctl list "$1" | grep -qF "$base/run/";then
  echo '已有其他目录启动了同名服务。请先使用原目录的关闭脚本。'
  exit 1
 fi
}
function webReady() { curl --noproxy '*' -fsS --max-time 2 "$localurl/health" 2>/dev/null |grep -q '"service":"xiangqi"'; }
verifyOwner "$web"
if ! loadedService "$web";then
 if lsof -nP -iTCP:8319 -sTCP:LISTEN >/dev/null 2>&1; then echo '端口 8319 已被占用，请先检查运行中的服务。';exit 1;fi
 launchctl submit -l "$web" -o "$base/run/server.log" -e "$base/run/server.err" -- "$nodebin" "$base/site/server.mjs"
fi
for k in {1..15};do if webReady; then break;fi;sleep 1;done
if ! webReady; then echo '棋室尚未就绪，请检查 work/run/server.err。';exit 1;fi
echo '棋室 · 六棋合集'
echo "本机入口  $localurl/"
wifi=$(ipconfig getifaddr en0 2>/dev/null || true)
if [[ -n "$wifi" ]]; then echo "同一局域网  http://$wifi:8319/";fi

if ! "$nodebin" "$base/site/funnel.mjs" start; then
 echo '本机和局域网入口仍可用。请检查 Tailscale 连接后再次双击启动，不会更换分享地址。'
fi
echo '请保持 Mac 唤醒和联网。可关闭终端窗口，结束共享请双击「关闭象棋.command」。'
