[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/DJNEUHF/emberwood-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/DJNEUHF/emberwood-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

参赛任务：[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200)

# 烬木林 Emberwood

一场大火烧过这片林子，余烬里又长出了新芽。你是最后的守林人：白天采集、建造，夜里在烬狼的围攻下活到黎明。5 分钟一局的原创 2D 浏览器生存游戏。

## 玩法

- **白天（0–110 秒）**：砍烬松得木材、敲灰岩得石料、摘浆果充饥、割韧草得纤维。森林会慢慢长出新的资源点。
- **黄昏（110–140 秒）**：光线变暗，狼嚎渐近——该生篝火、围木墙了。
- **夜晚（140–250 秒）**：烬狼成群出没。它们不敢走进篝火的光圈，也怕你手里的火把；没有光的地方，狼说了算。击退狼能得到兽肉。
- **黎明（250–300 秒）**：活到 300 秒即获胜。

**资源取舍**：同一份木材，可以造木墙、点火把，也可以锻成烬矛；浆果吃掉回饥饿，但占着背包格子的是未来的篝火。饥饿归零会掉血，靠近篝火能缓慢回血。

## 操作

| 按键 | 作用 |
| --- | --- |
| WASD / 方向键 | 移动 |
| 鼠标 | 瞄准（镜头会略微朝鼠标方向前探） |
| 鼠标左键（点按 / 按住） | 砍树 / 采石 / 摘浆果 / 攻击狼 |
| 1 | 选篝火（5 木 + 3 石）：驱狼、回血 |
| 2 | 选木墙（4 木）：挡住狼群 |
| 3 | 点火把（2 木 + 1 纤维）：随身光源 |
| 4 | 锻烬矛（3 木 + 2 石）：攻击更远更痛 |
| 点击 | 在选中建造后放置建筑 |
| 空格 | 吃浆果 / 兽肉 |
| Esc | 取消建造选择 |
| M | 静音 |
| R | 重开一局 |

## 运行

```bash
node serve.ts   # 打开 http://localhost:8080
```

直接用静态服务器打开 `game/index.html` 即可游玩，无构建步骤，不发任何网络请求。所有画面均为 canvas 手绘，音效由 WebAudio 合成。

## 交卷

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` 把 `game/` 与 `screenshots/` 复制到输出目录，并用 `vendor/makefun-game.ts` 的 `buildDossier` 写出 `dossier.json`。

## 许可

MIT，见 [LICENSE](LICENSE)。
