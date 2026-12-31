<p align="center">
  <img src="docs/showcase/header.jpg" width="100%" alt="棋室 Qishi · 八款桌游，好友联机">
</p>
<p align="center">
  <a href="https://github.com/Jerrie425/qishi/releases/tag/v4.1.6"><img src="docs/showcase/badges/release.svg" height="25" alt="Qishi v4.1.6"></a>
  <a href="work/site/package.json"><img src="docs/showcase/badges/node.svg" height="25" alt="Node.js 24+"></a>
  <a href="LICENSE"><img src="docs/showcase/badges/license.svg" height="25" alt="Code · GPL-3.0-or-later"></a>
</p>
<p align="center"><strong>一人开房，好友点链接就能入座。</strong></p>
<p align="center"><a href="https://jerrie425.github.io/qishi/">项目主页</a> · <a href="https://github.com/Jerrie425/qishi/releases/download/v4.1.6/qishi-4.1.6-macos-arm64.zip">下载 Mac 版 v4.1.6</a> · <a href="README.en.md">English</a> · <a href="docs/showcase/README.md">分享素材</a></p>

**棋室**支持手机和电脑同桌玩。房主自己运行服务，其他玩家只需浏览器。对局中可以打开私人沙盘，终局后再看引擎分析。

<table>
  <tr>
    <td width="50%" align="center">
      <a href="docs/showcase/double-cannon.gif"><picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/showcase/double-cannon.png">
        <img width="416" src="docs/showcase/double-cannon.gif" alt="红炮吃掉中卒，黑车平移后，红方炮八平五将死">
      </picture></a><br>
      <strong>象棋 · 重炮绝杀</strong>
    </td>
    <td width="50%" align="center">
      <a href="docs/showcase/five-in-a-row.gif"><picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/showcase/five-in-a-row.png">
        <img width="416" src="docs/showcase/five-in-a-row.gif" alt="黑方做出活四，白方封一端，黑方在另一端连成五子">
      </picture></a><br>
      <strong>五子棋 · 五子连珠</strong>
    </td>
  </tr>
</table>

## 和朋友开一局

1. **启动棋室。** 房主在 Apple 芯片 Mac 上安装 Node.js 24 或更新版本，解压[完整运行包](https://github.com/Jerrie425/qishi/releases/download/v4.1.6/qishi-4.1.6-macos-arm64.zip)，双击 `outputs/启动象棋.command`。其他平台可[从源码启动](#从源码启动)。
2. **邀请好友。** 取个棋名，选游戏、人数和计时，按需设置密码与观战。发送邀请链接或二维码，也可以让好友在同一大厅输入六位房号。
3. **准备开局。** 全员入座并点「准备」后开始。断线时用原浏览器回到大厅，就能找回仍在进行的对局。

游戏需要房主的电脑保持运行。新解压的 Mac 版默认提供本机和局域网入口。异地好友需要能访问房主的服务器，局域网地址只能在相应网络内使用。要停止服务，双击 `outputs/关闭象棋.command`。

## 八款桌游

点图查看完整实战界面。每款游戏都有五套主题，棋盘与棋子会一起切换。音效和终局特效可调，没有人声。

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/xiangqi.jpg"><img width="700" src="docs/showcase/xiangqi.jpg" alt="象棋 · 2 人 · 自选让子与用时"></a><br>
      <strong>象棋</strong><br>2 人 · 自选让子与用时
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/gobang.jpg"><img width="700" src="docs/showcase/gobang.jpg" alt="五子棋 · 2 人 · 连五或正好五子"></a><br>
      <strong>五子棋</strong><br>2 人 · 连五或正好五子
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/go.jpg"><img width="700" src="docs/showcase/go.jpg" alt="围棋 · 2 人 · 9、13、19 路，协商死子"></a><br>
      <strong>围棋</strong><br>2 人 · 9、13、19 路，协商死子
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/chess.jpg"><img width="700" src="docs/showcase/chess.jpg" alt="国际象棋 · 2 人 · 标准开局或让子"></a><br>
      <strong>国际象棋</strong><br>2 人 · 标准开局或让子
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/star.jpg"><img width="700" src="docs/showcase/star.jpg" alt="跳棋 · 2、3、4 或 6 人 · 连跳时自选路径"></a><br>
      <strong>跳棋</strong><br>2、3、4 或 6 人 · 连跳时自选路径
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/army.jpg"><img width="700" src="docs/showcase/army.jpg" alt="军棋 · 2 或 4 人 · 明棋、暗棋与对家组队"></a><br>
      <strong>军棋</strong><br>2 或 4 人 · 明棋、暗棋与对家组队
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/flight.jpg"><img width="700" src="docs/showcase/flight.jpg" alt="飞行棋 · 2 至 4 人 · 同色跳格、编队和撞机"></a><br>
      <strong>飞行棋</strong><br>2 至 4 人 · 同色跳格、编队和撞机
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/estate.jpg"><img width="700" src="docs/showcase/estate.jpg" alt="大富翁 · 2 至 6 人 · 购地、拍卖、交易与收租"></a><br>
      <strong>大富翁</strong><br>2 至 6 人 · 购地、拍卖、交易与收租
    </td>
  </tr>
</table>

[查看八款游戏大厅](docs/lobby.jpg) · [棋具与主题细节](docs/pieces.jpg) · [完整玩法和房间设置](outputs/棋室-使用说明.md)

## 沙盘与复盘

下面两张图来自上面的重炮对局。**沙盘只对自己可见，实战继续计时。** 对局结束后，可以按对手、日期、棋种、房号或胜负查找棋谱，逐手回放、分析、保存变化或导出。

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/sandbox.jpg"><img width="700" src="docs/showcase/sandbox.jpg" alt="私人沙盘 · 第 12 手后试走两手，原局仍停在第 12 手。"></a><br>
      <strong>私人沙盘</strong><br>第 12 手后试走两手，原局仍停在第 12 手。
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/review.jpg"><img width="700" src="docs/showcase/review.jpg" alt="赛后复盘 · 回到第 14 手，查看皮卡鱼给出的一步杀。"></a><br>
      <strong>赛后复盘</strong><br>回到第 14 手，查看皮卡鱼给出的一步杀。
    </td>
  </tr>
</table>

象棋、五子棋、围棋和国际象棋分别使用 Pikafish、Rapfi、KataGo 与 Stockfish。跳棋和军棋提供路线或战术估算，飞行棋和大富翁可回看真实骰点、事件和局势变化。实战不提供引擎提示。

[查看整局总结截图](docs/showcase/report.jpg) · [引擎与模型配置](work/engine/来源与构建.md)

## 围棋数子与国际象棋和棋

以下两项更新已合入 `main`，Mac 版 v4.1.6 尚未包含。房主可以[从源码启动](#从源码启动)，好友照常用浏览器加入。

### 围棋 · 数子时认输

双方连续选择「停一手」后进入数子。此时若黑方认输，复盘到终局会显示「白方胜」，终局分析会注明「认输」。尚未确认的死子标记不影响胜负。

### 国际象棋 · 落子前申请和棋

轮到你时，如果当前局面已满足三次重复或 50 回合规则，可以直接申请和棋。如果走出选中的这一步才满足条件，棋室会在落子前提示「可申请和棋」。

- 选「申请和棋」，服务器确认后本局以和棋结束，这一步不记入棋谱。
- 选「继续走棋」，这一步照常落子，轮到对方。
- 关闭提示或按 `Esc`，棋盘保持原样，可以重新选择走法。

## 从源码启动

安装 Node.js 24 或更新版本和 npm。仓库已包含构建好的网页。

```sh
git clone https://github.com/Jerrie425/qishi.git
cd qishi/work/site
npm ci
HOST=127.0.0.1 PORT=8319 npm start
```

打开[本机大厅](http://127.0.0.1:8319/)。要让同一局域网的朋友加入，可在可信网络中用 `HOST=0.0.0.0 PORT=8319 npm start` 启动，分享主机的局域网地址和端口。

- **源码版**可以直接开房、对局和回放。大型引擎与模型需[另行配置](work/engine/来源与构建.md)。跳棋、军棋、飞行棋和大富翁的评估代码随源码提供。
- **Mac 完整包**含四款引擎、所需权重、第三方许可与对应源码。随包的 Rapfi 和 KataGo 面向 macOS 26.6 及以上。请保留 `outputs` 与 `work` 两个目录的相对位置。
- **升级与备份**请先停服，备份整份 `work/state`，再迁移到新版本的 `work` 目录中。保留原访问地址和浏览器身份。

<details>
<summary><strong>开发、测试与目录说明</strong></summary>

在仓库根目录执行以下命令。构建脚本依赖 Bash、zip 和 unzip。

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

在 `work/site` 下执行。浏览器测试默认静音，使用独立临时数据库，需让 Node.js 能加载 `playwright` 包。默认使用已安装的 Chrome，设置 `WK=1` 时使用 Playwright WebKit 和手机尺寸。运行前先构建网页，并按需安装对应浏览器。

```sh
for test in conflicts transitions continuity timing join recovery exit room history analysis; do node "test/browser/$test.cjs" || exit 1; done
WK=1 node test/browser/exit.cjs
```

要验证围棋数子时认输的复盘结果和国际象棋落子前的和棋选项，可运行 `node test/browser/timing.cjs go chess`。

在配好 Rapfi 和 KataGo 的主机上，还可执行 `node --test test/long-analysis.mjs`。此测试会实际分析五子棋和围棋长局，重启临时服务后复查缓存，可能耗时数分钟。

</details>

## 版本与许可

[4.1.6 发行说明与校验](https://github.com/Jerrie425/qishi/releases/tag/v4.1.6) · [更新记录](CHANGELOG.md) · [反馈问题](https://github.com/Jerrie425/qishi/issues)

应用代码按 [GPL-3.0-or-later](LICENSE) 分发。图像和音效独立于程序许可。第三方库、引擎及模型适用各自条款，参见[客户端许可](work/site/public/license.txt)和[引擎说明](work/engine/来源与构建.md)。请特别留意 [Pikafish 权重的使用条件](work/engine/NNUE-License.md)。
