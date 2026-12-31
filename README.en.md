<p align="center">
  <img src="docs/showcase/header.jpg" width="100%" alt="Qishi · Eight multiplayer board games in your browser">
</p>
<p align="center">
  <a href="https://github.com/Jerrie425/qishi/releases/tag/v4.1.6"><img src="docs/showcase/badges/release.svg" height="25" alt="Qishi v4.1.6"></a>
  <a href="work/site/package.json"><img src="docs/showcase/badges/node.svg" height="25" alt="Node.js 24+"></a>
  <a href="LICENSE"><img src="docs/showcase/badges/license.svg" height="25" alt="Code · GPL-3.0-or-later"></a>
</p>
<p align="center"><strong>Host a room and invite friends with a link.</strong></p>
<p align="center"><a href="https://jerrie425.github.io/qishi/en.html">Preview</a> · <a href="https://github.com/Jerrie425/qishi/releases/download/v4.1.6/qishi-4.1.6-macos-arm64.zip">Download for Mac v4.1.6</a> · <a href="README.md">中文</a> · <a href="docs/showcase/README.md">Gallery</a></p>

**Qishi** is a self-hosted collection of eight multiplayer board games. Only the host runs a server. Friends join in a browser, explore moves in a private sandbox and review the game when it ends. The game interface is in Chinese.

<table>
  <tr>
    <td width="50%" align="center">
      <a href="docs/showcase/double-cannon.gif"><picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/showcase/double-cannon.png">
        <img width="416" src="docs/showcase/double-cannon.gif" alt="Xiangqi · Double cannon mate">
      </picture></a><br>
      <strong>Xiangqi · Double cannon mate</strong>
    </td>
    <td width="50%" align="center">
      <a href="docs/showcase/five-in-a-row.gif"><picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/showcase/five-in-a-row.png">
        <img width="416" src="docs/showcase/five-in-a-row.gif" alt="Gomoku · Five in a row">
      </picture></a><br>
      <strong>Gomoku · Five in a row</strong>
    </td>
  </tr>
</table>

## Start a room

1. **Host on a Mac.** Install Node.js 24 or later. Extract the [Apple silicon bundle](https://github.com/Jerrie425/qishi/releases/download/v4.1.6/qishi-4.1.6-macos-arm64.zip) and open `outputs/启动象棋.command`. Keep the `outputs` and `work` folders together. For other platforms, [run from source](#run-from-source).
2. **Invite friends.** Pick a name, game and time control. Set a password or allow spectators if you like. Send the room link or QR code, or ask friends to enter the six-digit code under **加入房间** in the same lobby.
3. **Play.** Each player selects **准备** to start. To reconnect, open the lobby in the same browser and return to the active game.

Keep the host online. A new Mac installation starts locally and on the LAN. Friends outside that network need a reachable server address. To stop the bundled service, open `outputs/关闭象棋.command`.

## Eight games

Select a screenshot to see the full board. Each game has five matching board and piece themes. Sound and visual effects can be adjusted. There is no voice commentary.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/xiangqi.jpg"><img width="700" src="docs/showcase/xiangqi.jpg" alt="Xiangqi · 2 players · Piece and clock odds"></a><br>
      <strong>Xiangqi</strong><br>2 players · Piece and clock odds
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/gobang.jpg"><img width="700" src="docs/showcase/gobang.jpg" alt="Gomoku · 2 players · Five or more, or exactly five"></a><br>
      <strong>Gomoku</strong><br>2 players · Five or more, or exactly five
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/go.jpg"><img width="700" src="docs/showcase/go.jpg" alt="Go · 2 players · 9×9, 13×13 or 19×19"></a><br>
      <strong>Go</strong><br>2 players · 9×9, 13×13 or 19×19
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/chess.jpg"><img width="700" src="docs/showcase/chess.jpg" alt="Chess · 2 players · Standard setup or odds"></a><br>
      <strong>Chess</strong><br>2 players · Standard setup or odds
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/star.jpg"><img width="700" src="docs/showcase/star.jpg" alt="Chinese checkers · 2, 3, 4 or 6 players · Chain jumps"></a><br>
      <strong>Chinese checkers</strong><br>2, 3, 4 or 6 players · Chain jumps
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/army.jpg"><img width="700" src="docs/showcase/army.jpg" alt="Junqi · 2 or 4 players · Open or hidden ranks"></a><br>
      <strong>Junqi</strong><br>2 or 4 players · Open or hidden ranks
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/flight.jpg"><img width="700" src="docs/showcase/flight.jpg" alt="Aeroplane chess · 2–4 players · Formations and captures"></a><br>
      <strong>Aeroplane chess</strong><br>2–4 players · Formations and captures
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/estate.jpg"><img width="700" src="docs/showcase/estate.jpg" alt="Yunwan property game · 2–6 players · Auctions, trades and rent"></a><br>
      <strong>Yunwan property game</strong><br>2–6 players · Auctions, trades and rent
    </td>
  </tr>
</table>

[All eight games in the lobby](docs/lobby.jpg) · [Piece designs](docs/pieces.jpg) · [Game rules in Chinese](outputs/棋室-使用说明.md)

## Try a line, then review the game

The two views below come from the double cannon game above. Only you can see your sandbox, and the live clock keeps running. After the game, search by date, opponent, game, room or result. Step through the moves, save variations or export the record.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/showcase/sandbox.jpg"><img width="700" src="docs/showcase/sandbox.jpg" alt="Private sandbox · Explore two moves from ply 12 without changing the game."></a><br>
      <strong>Private sandbox</strong><br>Explore two moves from ply 12 without changing the game.
    </td>
    <td width="50%" valign="top">
      <a href="docs/showcase/review.jpg"><img width="700" src="docs/showcase/review.jpg" alt="Post-game review · At ply 14, Pikafish finds mate in one."></a><br>
      <strong>Post-game review</strong><br>At ply 14, Pikafish finds mate in one.
    </td>
  </tr>
</table>

Pikafish, Rapfi, KataGo and Stockfish analyze Xiangqi, Gomoku, Go and chess respectively. The other games use local estimates. Both dice games preserve actual rolls and events. Engine suggestions are only available after play.

[Full-game report](docs/showcase/report.jpg) · [Engine setup and licensing](work/engine/来源与构建.md)

## Go scoring and chess draw claims

These changes are on `main` and aren't included in the v4.1.6 Mac bundle. The host can [run from source](#run-from-source). Friends join in a browser as usual.

### Go · Resigning during scoring

Scoring starts after both players pass in succession (**停一手**). If Black resigns during scoring, the replay shows that White won (**白方胜**) and the final analysis gives resignation (**认输**) as the reason. Unconfirmed dead stone markings do not affect the result.

### Chess · Claiming a draw before moving

On your turn, you can claim a draw directly if the position already qualifies under threefold repetition or the 50-move rule. If you need one more move to qualify, Qishi prompts you before playing it.

- Select **申请和棋** (claim a draw) to end the game once the server confirms the claim. The move stays out of the game record.
- Select **继续走棋** (play the move) to make the move and pass the turn to your opponent.
- Close the prompt or press `Esc` to keep the position unchanged and choose another move.

## Run from source

Use Node.js 24 or later and npm. The web client is already built.

```sh
git clone https://github.com/Jerrie425/qishi.git
cd qishi/work/site
npm ci
HOST=127.0.0.1 PORT=8319 npm start
```

Open the [local lobby](http://127.0.0.1:8319/). For a trusted LAN, start with `HOST=0.0.0.0 PORT=8319 npm start` and share the server's LAN address and port.

The source checkout runs rooms, games and replays without an external engine. Configure engine binaries and models separately for analysis. The Apple silicon bundle includes the four engines and their weights. The bundled builds of Rapfi and KataGo target macOS 26.6 and later.

Stop the service before backing up `work/state`. Transfer that folder to the new `work` directory to keep records. Retain the original server address and browser identity.

## Development and license

From the repository root, run the following commands with Bash, npm, zip and unzip installed.

```sh
(cd work/site && npm ci)
bash work/bundle-web.sh
(cd work/site && npm test)
```

With Chrome and the `playwright` package installed, run `node test/browser/timing.cjs go chess` from `work/site` to check Go resignations during scoring and chess draw claims before a move.

The original application code is licensed under [GPL-3.0-or-later](LICENSE). Artwork, audio, third-party libraries, engines and models have separate terms. See the [client notices](work/site/public/license.txt), [engine notes](work/engine/来源与构建.md) and [Pikafish weight terms](work/engine/NNUE-License.md).

[Release notes and checksums](https://github.com/Jerrie425/qishi/releases/tag/v4.1.6) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/Jerrie425/qishi/issues)
