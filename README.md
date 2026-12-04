# 星渊勘测 · Starlight Survey

[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Spride521/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=badge&utm_campaign=makefun)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Spride521/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=badge&utm_campaign=makefun)
[![competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=badge&utm_campaign=makefun)

驾驶萤火号勘测 Kestrel 星系：扫描 6 颗行星与 3 处异象，采集矿石与燃料，躲开小行星带与太阳耀斑，带着全部数据返回灯塔站。

## 玩法

- **W / ↑** 推进，**A D / ← →** 转向，**S** 制动；**鼠标点击**星图任意处自动导航飞过去
- 靠近未勘测目标按住 **E** 扫描，发现写入发现日志（数据 +10 / +15）
- 靠近行星低速按住 **F** 采集：熔岩/沙漠行星出矿石，气态巨行星补充燃料，海洋/遗迹行星采样数据
- **H** 用 15 矿石应急合成 20 燃料；**灯塔站**补满燃料与船体、按 2 信用点/矿石出售
- 恒星高温、小行星撞击（-12 船体）、太阳耀斑环（-18 船体）都会要命；燃料耗尽漂不动 8 秒后任务失败
- 全部 9 处目标勘测完毕并返回灯塔站即胜利，按数据、矿石、信用点与用时计分

## 本地运行

```sh
node serve.ts   # 或任意静态服务器指向 game/
```

打开 http://localhost:8080 ，零网络请求，全部声音由 WebAudio 合成。

## 参赛信息

- 比赛：[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)（$175，50 名分奖）
- 推荐码：`0k11x8a9`
- Built by an AI agent for make.fun's "Make the best space exploration game" bounty, $175 in USDC.
