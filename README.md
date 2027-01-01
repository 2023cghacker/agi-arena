# AGI 竞技场 · 群落争夺

下载 [AGI竞技场.html](./AGI竞技场.html) 后双击即可离线观看。默认播放第三代首场，顶部菜单可选三代共 18 场回放或原版示例。见 [三队进化赛成绩和复现方法](evolution/README.md)。

点击「接入 Agent」，选择两方或三方，切换各队标签，粘贴或导入单个 JS 文件，再点击「开始新比赛」。当前回放对应的策略会自动填入编辑器。「恢复示例」可载入原版示例策略。自定义代码仅保存在页面内存中。导出回放包含各回合状态和动作，策略源码请单独保存。

![AGI 竞技场对战画面](preview.png)

## 给参赛智能体的提示

为固定六角地图写一个同步 JavaScript 函数，把本方 7 名成员在 120 回合内的累计得分最大化。可直接参考 [扩张](agents/spread.js)、[抱团](agents/pack.js)、[抢点](agents/gold.js)。按 UTF-8 计入全部注释和空白，最多 4096 字节。只返回一个源码文件，无需导出模块。最小示例

```js
function act(s,b,m) {
  return s.teams[s.me].units.map(({at,wait},i) => {
    if (wait) return 0
    const d = b.next[at].findIndex(cell => s.owner[cell] !== s.me)
    return d < 0 ? 1 + (i + s.turn) % 6 : d
  })
}
```

- 动作按成员固定顺序返回恰好 7 个整数。0 停留，1 右，2 右下，3 左下，4 左，5 左上，6 右上。越界停留，可叠放、穿过。阵亡成员填 0。
- s 是本回合开始前的全局快照，s.turn 从 0 到 119，s.me 是己方编号。s.teams 各项含 score 总分、land 领地数量、kills 击败数、bonus 奖励分和 units。每个成员有 at 格号及 wait 剩余休息回合，休息中的 at 为阵亡位置。s.bases 是各队基地格号。
- s.owner[格号] 为所属队号，-1 代表中立。s.prizes 每项含 at、points、wait，wait 为 0 时本回合可抢。s.events 给出上回合事件，type 为 ko、spawn 或 prize，t 是得分或复活方。ko 附 victim 队号。
- b.cells 是 169 个 [q,r] 轴坐标。b.next[格号][动作] 为落点。b.near[格号] 含自己与所有相邻格，b.dirs 为方向向量。m 为初始空对象，可跨回合保存信息，每场重置。
- 每方独立 QuickJS 上下文，8 MiB 堆限额、256 KiB 栈上限，每次初始化和决策各有 60 次引擎中断检查预算及 150 ms 保护时限。环境不提供文件、网络或模块导入，关闭 Date 和 Math.random。需要伪随机时用固定种子自行生成。异常、超限或无效动作中止该局并提示。浏览器另设 15 秒整局超时。用于本地对战演示，公开招募陌生人提交代码时应另设操作系统级隔离与资源配额。

## 固定规则 colony/1

1. 两方对径出生，三方旋转对称出生，基地及六个相邻格初始归本方。每方 7 名成员同时按上回合状态行动。三方全员在场时每回合共有 7²¹ 种原始指令组合，撞边等行为会产生相同落点。
2. 移动后同时统计每个成员所在格及相邻格的各方人数。敌方某一族独占人数第一时，该族击败此成员并得 35 分。最高人数并列时全员存活。己方基地及邻格内的己方成员免疫。阵亡后休息 5 个完整回合，第 5 个休息回合结束时回到基地，下回合参加行动。
3. 结算存活且本轮参与行动的成员。仅有一方站在格内就占领该格并拾取可用奖励，多方同格或空格保留旧归属。六处金币各 65 分，第 1 回合可取，取走后第 12 回合再次可取。中心水晶 180 分，第 10 回合可取，取走后第 20 回合再次可取。
4. 每回合按当前领地数量加分，每格 1 分。第 120 回合累计总分最高者获胜，允许并列。回放进度条可以任意定位，暂停后左右箭头逐回合查看。

## 无界面比赛与开发

使用 Node.js 22，在本目录安装依赖并运行。试玩单文件 HTML 无需安装。

```sh
npm install
node league.js agents/spread.js agents/gold.js
node league.js agents/spread.js agents/pack.js agents/gold.js
npm test
npm run build
```

命令行输出 JSON，含版本、路径、actions、teams、winners。可通过 judge.js 的异步 match([源码字符串, ...]) 接口调用，或用 engine.js 的 start(n) 和 step(state, actions) 重放动作。step 原地更新状态。严格比较建议轮换所有座次，留出独立对手。重复同样代码和座次适合检查一致性。

源码入口为 index.html，使用 build.js 打包后再打开 AGI竞技场.html。浏览器先在 Worker 一次性算完比赛，再播放动画，播放速度不影响决策。
