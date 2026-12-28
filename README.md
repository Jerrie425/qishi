# 棋室

八款桌游共用一个好友大厅。房主选好玩法、人数、用时和初始优势，发送房间链接或二维码，朋友用浏览器入座即可开局。支持手机和电脑。

[下载 Mac 运行包](https://github.com/Jerrie425/qishi/releases/download/v4.1.0/qishi-4.1.0-macos-arm64.zip) · [版本与校验文件](https://github.com/Jerrie425/qishi/releases/tag/v4.1.0) · [玩法说明](outputs/棋室-使用说明.md) · [引擎与授权](work/engine/来源与构建.md)

![棋室的八款游戏入口](docs/lobby.jpg)

| 游戏 | 玩法 | 赛后分析 |
| --- | --- | --- |
| 象棋 | 普通中国象棋，可让车、马、炮等 | Pikafish |
| 五子棋 | 13、15、19 路，连五或正好五子 | Rapfi |
| 围棋 | 9、13、19 路，贴目、让子、协商死子与数子 | KataGo |
| 国际象棋 | 标准开局或让子，王车易位、吃过路兵、升变 | Stockfish |
| 跳棋 | 2、3、4、6 人，相邻跳、等距跳、逐跳选路 | 入营及路线估算 |
| 军棋 | 双人或四人，明棋和暗棋，四人对家组队 | 赛后战术估算 |
| 飞行棋 | 2 至 4 人，起飞点数可选，同色跳格、飞跃、编队与撞机 | 各机队进度、可行动概率和反击风险 |
| 大富翁 | 2 至 6 人，在云湾市环线购地、拍卖、交易、经营街区 | 净资产走势、租金风险和出价预算 |

![飞行棋航线与大富翁云湾市环线](docs/travel.jpg)

飞行棋默认 6 点起飞。大富翁默认每人 1500，经营到最后一人，短局可改为 20 或 40 轮结算。两款都由房间统一掷骰。沙盘能指定点数，复盘保留实战点数与事件。

对局中可以悔棋、求和、断线回房，或在个人沙盘试走。沙盘会虚化实战画面，实战用时继续计算。结束后可以查历史记录，逐手回放、分析、保存变化和导出棋谱。实战无引擎提示。

每种棋各有五套主题，棋盘与棋子随背景切换。音效和终局特效可调，只有非语言音效。

[查看原六款实战界面](docs/games.jpg)

![国际象棋与琉璃五子棋的五套棋具](docs/pieces.jpg)

## 4.1.0 更新

- 开局前点一次确认即可解散或离房。遇到网络中断会核实座位，若恰好已经开局，则保留对局。没有可分享的地址时，仍能创建和关闭房间。
- 历史记录按每页 30 局读取，支持按房间号、棋种、日期、对手和结果筛选全部记录。大厅只读取当前房间和战绩摘要。
- 长局分析先读已完成的结果，再计算其余局面。遇到限流自动接续。复盘会显示引擎状态，缺少引擎时仍可回放、试走和导出。
- 连续落子只发送本次变化，断线重连、错过版本、悔棋和再战会恢复完整棋局。军棋按每位棋手或观战者能看到的内容分别同步。

## 运行

### 使用 Mac 运行包

在 Apple 芯片 Mac 上安装 Node.js 24 或更新版本。将 [完整包](https://github.com/Jerrie425/qishi/releases/tag/v4.1.0) 解压，保留 `work` 和 `outputs` 的相对位置。双击 `outputs/启动象棋.command`，按终端显示的地址打开。停止服务请使用同一目录下的 `关闭象棋.command`。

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

源码仓库不包含大型引擎二进制和模型。开房和对局可直接运行。需要四个引擎的赛后分析时，可从兼容的 Mac 完整包中复制 `work/engine/`，或参考[构建说明](work/engine/来源与构建.md)配置相应程序。跳棋、军棋、飞行棋和大富翁的评估代码随源码提供。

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

### 可选的浏览器与长局验证

在 `work/site` 下执行。浏览器测试使用独立临时数据库，需让 Node.js 能加载 `playwright` 包。默认使用已安装的 Chrome，设置 `WK=1` 时使用 Playwright WebKit 和手机尺寸。运行前先构建网页，并按需安装对应浏览器。

```sh
for test in exit room history analysis; do node "test/browser/$test.cjs" || exit 1; done
WK=1 node test/browser/exit.cjs
```

在配好 Rapfi 和 KataGo 的主机上，还可执行 `node --test test/long-analysis.mjs`。此测试会实际分析五子棋和围棋长局，重启临时服务后复查缓存，可能耗时数分钟。

## 许可

应用代码按 [GPL-3.0-or-later](LICENSE) 分发。图像和音效独立于程序许可。第三方库、引擎及模型适用各自条款，参见[客户端许可](work/site/public/license.txt)和[引擎说明](work/engine/来源与构建.md)。请特别留意 [Pikafish 权重的使用条件](work/engine/NNUE-License.md)。
