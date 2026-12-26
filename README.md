# 棋室

六种棋共用一个好友大厅。房主选好棋种、人数、用时和让子，发送房间链接或二维码，朋友用浏览器入座即可开局。支持手机和电脑。

[下载 Mac 运行包](https://github.com/Jerrie425/qishi/releases/download/v3.0.2/qishi-3.0.2-macos-arm64.zip) · [版本与校验文件](https://github.com/Jerrie425/qishi/releases/tag/v3.0.2) · [玩法说明](outputs/棋室-使用说明.md) · [引擎与授权](work/engine/来源与构建.md)

![六种棋的实战界面](docs/games.jpg)

| 棋种 | 玩法 | 赛后分析 |
| --- | --- | --- |
| 象棋 | 普通中国象棋，可让车、马、炮等 | Pikafish |
| 五子棋 | 13、15、19 路，连五或正好五子 | Rapfi |
| 围棋 | 9、13、19 路，贴目、让子、协商死子与数子 | KataGo |
| 国际象棋 | 标准开局或让子，王车易位、吃过路兵、升变 | Stockfish |
| 跳棋 | 2、3、4、6 人，相邻跳、等距跳、逐跳选路 | 入营及路线估算 |
| 军棋 | 双人或四人，明棋和暗棋，四人对家组队 | 赛后战术估算 |

对局中可以悔棋、求和、断线回房，或在个人沙盘试走。沙盘会虚化实战画面，实战用时继续计算。结束后可以查历史记录，逐手回放、分析、保存变化和导出棋谱。实战无引擎提示。

每种棋各有五套主题，棋盘与棋子随背景切换。音效和终局特效可调，只有非语言音效。

![国际象棋与琉璃五子棋的五套棋具](docs/pieces.jpg)

## 运行

### 使用 Mac 运行包

在 Apple 芯片 Mac 上安装 Node.js 24 或更新版本。将 [完整包](https://github.com/Jerrie425/qishi/releases/tag/v3.0.2) 解压，保留 `work` 和 `outputs` 的相对位置。双击 `outputs/启动象棋.command`，按终端显示的地址打开。停止服务请使用同一目录下的 `关闭象棋.command`。

运行包包含四个分析引擎、所需权重和对应的第三方许可、源码。包内的 Rapfi 和 KataGo 面向 macOS 26.6 及以上。其他平台需另行准备匹配的引擎。

### 从源码启动

安装 Node.js 24 或更新版本及 npm。仓库已有构建好的网页，首次运行只需安装依赖。

```sh
git clone https://github.com/Jerrie425/qishi.git
cd qishi/work/site
npm ci
HOST=127.0.0.1 PORT=8319 npm start
```

打开 [本机大厅](http://127.0.0.1:8319/)。如需同一局域网内的朋友访问，在可信网络中改用 `HOST=0.0.0.0 PORT=8319 npm start`，再分享主机的局域网地址和端口。服务使用 Node.js 和 SQLite，需保持主机运行。

源码仓库不包含大型引擎二进制和模型。开房和对局可直接运行。需要四个引擎的赛后分析时，可从兼容的 Mac 完整包中复制 `work/engine/`，或参考[构建说明](work/engine/来源与构建.md)配置相应程序。跳棋和军棋的评估代码随源码提供。

## 开发与测试

在仓库根目录执行以下命令。构建脚本依赖 Bash 和 zip。

```sh
(cd work/site && npm ci)
bash work/bundle-web.sh
(cd work/site && npm test)
```

- `work/site/server.mjs` 和 `work/site/club.mjs` 负责房间、计时、裁判、断线恢复及棋谱。
- `work/site/src/` 包含前端、棋规、棋盘绘制、沙盘和复盘。`work/site/public/` 提供网页与素材。
- `work/site/test/` 包含规则、联机、计时、素材和复盘测试。部分真实引擎测试需先安装对应引擎。
- `work/state/` 保存棋手和棋谱，`work/run/` 保存本机运行信息。两者不随仓库和运行包分发。如需手动备份，请先停服，再复制整个数据目录。
- `work/art/` 和[美术说明](outputs/棋室-美术提示词.md)记录新棋具与背景的生成提示词。

## 许可

应用代码按 [GPL-3.0-or-later](LICENSE) 分发。图像和音效独立于程序许可。第三方库、引擎及模型适用各自条款，参见[客户端许可](work/site/public/license.txt)和[引擎说明](work/engine/来源与构建.md)。请特别留意 [Pikafish 权重的使用条件](work/engine/NNUE-License.md)。
