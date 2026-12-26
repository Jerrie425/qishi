#!/bin/bash
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
here=$(cd "$(dirname "$0")" && pwd -P)
base=$(cd "$here/.." && pwd -P)/work
if launchctl list local.nues.chess.web >/dev/null 2>&1 && ! launchctl list local.nues.chess.web |grep -qF "$base/run/";then
 echo '另一个目录正在运行棋室，请使用对应目录的关闭脚本。'
 exit 1
fi
status=0
if [[ -f "$base/run/xiangqi-pin" ]] && ! node "$base/site/funnel.mjs" stop;then
 echo '无法确认固定入口已断开，将继续关闭本地棋室。请在恢复联网后再次运行本脚本。'
 status=1
fi
for service in local.nues.chess.tunnel local.nues.chess.friends local.nues.chess.web;do
 if launchctl list "$service" 2>/dev/null|grep -qF "$base/run/";then
  launchctl remove "$service"
  for i in {1..30}; do if ! launchctl list "$service" >/dev/null 2>&1;then break;fi;sleep .25;done
  if launchctl list "$service" >/dev/null 2>&1;then echo '服务仍在退出，请稍后检查。';status=1;fi
 fi
done
if [[ -f "$base/run/public-url" ]];then : > "$base/run/public-url";fi
if [[ "$status" == 0 ]];then echo '棋室服务已关闭，固定网址与棋局记录已保留。';fi
exit "$status"
