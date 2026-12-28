# 测试文档 · 地铁跑酷 3D

> 版本 v1.4.2 ｜ 最后更新 2026-12-28
> 配套文档：[需求文档](./requirements.md) ｜ [设计文档](./design.md) ｜ [多轮对话记录](./collaboration.md)

本文档说明**怎么验证这个游戏是对的**：测试策略、调试钩子、自动化用例、历史缺陷回归记录。

---

## 1. 测试策略

游戏没有使用 Jest / Playwright 之类的测试框架 —— 它是零依赖、零构建的纯前端项目，再引一套 `node_modules` 与项目定位冲突。取而代之的是一套**「URL 参数 → `document.title` → 无头浏览器读回」**的自验证机制：`src/debug/hooks.js` 里每个钩子都把关键不变量写进标题，`tests/regression.py` 用 Chrome headless 跑一遍并断言。

分三层：

| 层级 | 手段 | 覆盖 | 执行方式 |
|---|---|---|---|
| L1 静态检查 | `node --check` 逐模块语法检查；**模块引用图可达性**；HTTP 探活关键资源 | 模块语法、孤立模块（副作用模块漏 import）、路径引用、MIME 类型 | `modules` / `assets` 用例 |
| L2 自动化回归 | `tests/regression.py`：无头 Chrome + 调试钩子 + 标题断言 | 启动、生成器不变量、碰撞、坡道轨迹、抓捕状态机、商店链路 | `python tests/regression.py` |
| L3 视觉与手感 | 截图对照本地录屏、人工试玩 | 建模比例、配色、动画手感、UI 布局 | 发布前手工 |

**测试原则**

1. **断言可复现**：钩子里都用固定步长 `update(1 / 60)` 空跑，不用真实时间，同一参数每次结果一致（生成器用固定种子的伪随机不保证完全一致，所以断言只检查「不变量」而不是「具体布局」）。
2. **只测不变量**：例如「坡道不与同车道障碍重叠」「已在车顶时不得判撞」「第一次被抓进入追捕而非结束」，不锁定随机生成的具体关卡。
3. **故障先固化再修**：每个线上 bug 修复前，先用钩子量出可复现的数字（见 §5），修完同一个钩子要归零。

---

## 2. 测试环境

| 项 | 值 |
|---|---|
| 浏览器 | Chrome / Edge 120+（`--headless=new`，无头模式） |
| 视口 | 1280×720 |
| 服务 | `python server/serve.py <port> --no-open`（Python 3.7+ 标准库） |
| 操作系统 | Windows 10/11 实测；脚本本身跨平台 |
| 用例数 | 13（自动）+ 6（手工） |

手动跑单个钩子：

```bash
# 起服务
python server/serve.py 8123 --no-open

# 另开终端，把结果从 <title> 里读出来
"/c/Program Files/Google/Chrome/Application/chrome.exe" \
  --headless=new --disable-gpu --hide-scrollbars --window-size=1280,720 \
  --virtual-time-budget=8000 --dump-dom \
  "http://localhost:8123/index.html?auto=1&nointro=1&shadow=60" 2>/dev/null \
  | grep -o "<title>[^<]*</title>"
```

---

## 3. 调试钩子清单

全部定义在 `src/debug/hooks.js` 的 `runDebugHooks()`，URL 查询串带对应参数即生效。`?auto=1` 是大多数钩子的前提（自动开局，60 ms 后执行钩子体）。

### 3.1 通用开关

| 参数 | 作用 |
|---|---|
| `auto=1` | 跳过菜单直接开局，钩子脚本入口 |
| `nointro=1` | 跳过开场追捕镜头（`S.introT = INTRO_DUR`） |
| `ff=N` | 以 1/60 秒步长空跑 N 帧后冻结，截图状态与机器速度无关 |
| `god=1` | 撞不死（碰撞判定跳过），按键 / 截图测试时用，免得半路被障碍打断 |
| `dump=1` | 把活动障碍、玩家高度、行程、速度、分段、对象池计数、draw call 写进标题（前缀 `DBG `） |
| `jumpAt=N` / `slideAt=N` | 第 N 帧注入跳跃 / 滑铲缓冲，配合 `ff` 检查动作 |

### 3.2 断言型钩子

| 参数 | 输出前缀 | 含义 |
|---|---|---|
| `overlap=N` | `OVL ` | 空跑 N 秒，统计坡道与同车道其他障碍在 z 上的重叠次数与最深值 |
| `shadow=N` | `SH ` | 空跑 N 秒，逐帧找「`hitTest` 判撞」的帧，按玩家是否已贴地分为 `ride`（一定是 bug）与 `climb`（正面撞车正常） |
| `rampdemo=1/2/3` | — | 摆 N 条并排的带坡道火车组，验证上坡 / 车顶 / 下坡 |
| `ramplog=1` | `LOG ` | 逐步推进并输出 `帧:y/地面高度/x` 轨迹 |
| `swap=1` | — | 配合 `ramplog`，在车顶强制换道 |
| `hit=N&hits=K&gap=F` | `HIT ` | 连撞 K 次（间隔 F 帧），验证两段式抓捕 |
| `gl=N` | `GL ` | 撞一次后空跑 N 秒，验证追捕者 10 秒退场 |
| `crash=N` | — | 直接触发撞击并跑 N 帧，看警察扑上来 |
| `mtrain=1` | `MT ` | 放一列会开的火车跑 1 秒，验证它比地面滚得快 |
| `bbox=1` | `BBOX ` | 量角色 / 各障碍的视觉包围盒，核对视觉高度与碰撞高度 |
| `obdemo=1` / `side=1` / `flowdemo=1` | — | 摆样式检查用场景（障碍陈列 / 两侧火车 / 车流走廊） |
| `keytest=1` | `KEY ` | 合成 `keydown` 事件走真实输入链路：左移 → 右移×2 → 跳跃，输出位移与跳跃峰值 |

### 3.3 UI 钩子

| 参数 | 输出前缀 | 含义 |
|---|---|---|
| `ui=buy` | `UI ` | 模拟「点未解锁角色 → 跳商店 → 购买」整条链路 |
| `ui=reset` | — | 清空 `subway_*` 存档并回到首次进入状态 |
| `ui=probe` | `PROBE ` | 量菜单头像里小人各部件的布局盒，排查裁切 |
| `panel=chars` / `panel=shop` | — | 启动时直接打开角色 / 商店面板 |

---

## 4. 自动化用例

执行：

```bash
python tests/regression.py            # 全部
python tests/regression.py ramp       # 只跑名字含 ramp 的
python tests/regression.py --port 8123  # 复用已起的服务
```

脚本会自动找 Chrome/Edge、在 8130 起临时端口、逐个跑用例，失败时打印实际标题，全过退出码 0、有失败退出码 1。

| 用例 ID | 名称 | 钩子 | 断言 | 关联需求 |
|---|---|---|---|---|
| TC-01 | assets | GET 6 个 URL | `index.html` / `src/main.js` / `three.min.js` / `fonts.css` / `woff2` / `serve.json` 全部 200 | FR-9.2、NFR-4 |
| TC-02 | boot | `?auto=1&nointro=1&dump=1` | 标题以 `DBG ` 开头、`st=playing`、`calls>100`、无 `!HIDDEN` | FR-1.1、FR-9.1 |
| TC-03 | overlap | `?auto=1&nointro=1&overlap=60` | `hits=0` | FR-4.6 |
| TC-04 | shadow | `?auto=1&nointro=1&shadow=60` | `ride=0` | FR-3.4、FR-3.5 |
| TC-05 | ramp_up_down | `?auto=1&nointro=1&rampdemo=1&ramplog=1` | 峰值 ≥ 4.70、结尾 ≤ 0.02、上坡段不回落、下坡段不反弹 | FR-3.5 |
| TC-06 | ramp_lane_swap | `?auto=1&nointro=1&rampdemo=2&ramplog=1&swap=1` | 同 TC-05（车顶换道后仍能沿坡道落地） | FR-3.6 |
| TC-07 | hit_once | `?auto=1&nointro=1&hit=120&hits=1` | `state=playing guard=chase has=true` | FR-5.1 |
| TC-08 | hit_twice | `?auto=1&nointro=1&hit=120&hits=2` | `state=over` | FR-5.2 |
| TC-09 | guard_leave | `?auto=1&nointro=1&gl=12` | `guard=hidden has=false` | FR-5.3 |
| TC-10 | guard_relife | `?auto=1&nointro=1&hit=120&hits=2&gap=700` | `state=playing guard=hidden has=false` | FR-5.3 |
| TC-11 | shop_buy | `?ui=buy` | `shop=true owned=true cur=tricky` | FR-6.3、FR-8.4 |
| TC-12 | modules | 静态：解析 `src/` 全部 `import` | 从 `main.js` 出发无孤立模块；`sky/lights/ground/sidewalk/input` 5 个副作用模块可达 | FR-9.1 |
| TC-13 | input | `?auto=1&nointro=1&god=1&keytest=1` | `L px=-3.1x`、`R px=3.1x`、`U maxPy≥1`、`air=true` | FR-2.1、FR-2.2 |

### 最近一次执行结果

```
2026-12-28  v1.4.2  python tests/regression.py

  PASS modules         模块引用图：无孤立模块，副作用模块都可达
  PASS assets          静态资源可访问
  PASS boot            冷启动：模块加载、场景构建、主循环
  PASS overlap         60 秒内坡道不与同车道障碍在 z 上重叠
  PASS shadow          60 秒内没有"已在车顶/坡面上却被判撞车"的帧
  PASS ramp_up_down    上坡→车顶(4.76)→下坡→落地 轨迹连续
  PASS ramp_lane_swap  车顶换道后仍然沿坡道落地
  PASS hit_once        第一次被抓：进入追捕而非直接结束
  PASS hit_twice       追捕中再撞：游戏结束
  PASS guard_leave     追捕者 10 秒后退场
  PASS guard_relife    退场后再撞只是重新被逮住
  PASS shop_buy        未解锁角色 → 商店 → 购买 链路
  PASS input           键盘输入：左移 / 右移 / 跳跃生效

13/13 通过
```

---

## 5. 缺陷回归记录

每个修过的 bug 都保留「怎么量出来的 → 根因 → 修法 → 怎么确认修好」。

### BUG-001 下坡时突然死亡（v1.3.1）

- **现象**：从坡道下坡时偶发直接死亡，无征兆
- **复现手段**：新增 `?overlap=N` 钩子，统计同一车道里「坡道」与「其他障碍」在 z 轴上的重叠
- **数据**：修复前空跑 60 秒，出现 **866~1357 次**重叠，最深 **8.60 米**
- **根因**：生成器只保证「障碍之间」不重叠，坡道作为地形（`OB_DEF.ramp.d = 8.60`，且 `RAMP_LAND = 0.70` 的车顶延伸段）没有参与占位，后续障碍直接落在坡道下坡段上 —— 玩家落地瞬间正好撞进障碍
- **修法**：把坡道按完整占位长度纳入行占用；坡道后留出净空
- **验证**：`?overlap=150` × 4 次全部 `hits=0`；`?rampdemo=1&ramplog=1` 轨迹连续

### BUG-002 下坡起点突然死亡（v1.3.2）

- **现象**：BUG-001 修完后，在「刚踩上坡道顶、开始下坡」的那一两帧仍会突然死
- **复现手段**：新增 `?shadow=N` 钩子，逐帧找「`hitTest` 返回 true」的帧，按玩家高度分 `ride`（脚底贴着脚下地形却判撞，一定是 bug）与 `climb`（贴车尾被往上抬，属正面撞车）
- **数据**：修复前 `?shadow=120` 出现 `ride>0`；`?ramplog=1` 轨迹里能看到 `py` 每帧掉 `0.60 × dz`
- **根因**：扫掠碰撞三个量取自不同时刻 —— 障碍已前移、玩家 `y` 已按新地形更新、`o.prevZ` 还是上一帧。从车顶踩上下坡时，玩家每帧下沉 `0.60×dz`，被判成「脚底低于车顶」→ 撞车
- **修法**（`src/systems/collision.js`）：

  ```js
  const rideTol = 0.40 + Math.abs(z - o.prevZ) * 0.65;
  if (o.type === 'train' && pBot >= o.baseY + o.h - rideTol) return false;
  ```

  容差随本帧位移线性放大，正好覆盖斜坡下降量（真实斜率 `4.76 / (8.6 - 0.7) ≈ 0.60`）
- **验证**：`?shadow=120` × 3 全部 `ride=0`；`?rampdemo=1|3&shadow=16` `n=0`；`?ramplog=1` 轨迹 `0 → 4.76 → 4.62 → 3.55 → 2.49 → 1.42 → 0.35 → 0` 连续；`?overlap=150` × 2 `hits=0`

### BUG-003 拆分后回归（v1.4.0）

- **风险点**：`game.js` 单文件拆成 31 个 ES 模块，跨模块赋值改为 `S.xxx` 对象属性，容易出现「模块循环依赖导致导出为 `undefined`」或「状态漏改」
- **手段**：拆完立刻跑 `python tests/regression.py`
- **结果**：11/11 通过；无头浏览器控制台除 Three.js r150 自身的弃用提示外无任何报错
- **附带修复**：`tools/build_dist.py` 旧的单文件内联逻辑对 `<script type="module">` 失效 → 改为按 `conf/build.json` 打 zip

### BUG-004 黑屏 / 无法换道跳跃（v1.4.2）

- **现象**：主菜单能出，但 3D 场景发黑、只有零星光点；进游戏后按方向键、空格没反应
- **根因**：拆分时 `src/world/sky.js`、`lights.js`、`ground.js`、`sidewalk.js`、`src/game/input.js` 这 5 个模块是**纯副作用模块**（顶层直接往 scene 里加东西、直接 `window.addEventListener`），没有任何导出被别的文件引用，自动生成的 `import` 语句里就漏掉了 —— 模块文件存在，但永远不会执行
- **修法**：`src/main.js` 显式副作用导入：
  ```js
  import './world/sky.js';
  import './world/lights.js';
  import './world/ground.js';
  import './world/sidewalk.js';
  import './game/input.js';
  ```
- **防回归**：
  - TC-12 `modules`：静态解析 `src/` 引用图，从 `main.js` 出发必须能到达全部 31 个模块，并单独点名这 5 个副作用模块
  - TC-13 `input`：新增 `?keytest=1` 钩子，在页面内合成 `keydown` 走真实监听，断言左移 `-3.18`、右移 `3.18`、跳跃峰值 `≥1` 且 `air=true`
- **同时补上**：`?god=1` 之前只写在文档里没实现，这次在 `hooks.js` 里真正生效（按键测试需要它避免半路撞死）
- **验证**：13/13 通过；截图确认天空 / 灯光 / 地面 / 人行道 / 栅栏恢复

---

## 6. 手工 / 探索性用例

自动化能覆盖不变量，但覆盖不了手感和视觉，发布前人工过一遍：

| 用例 ID | 场景 | 步骤 | 预期 |
|---|---|---|---|
| TC-M1 | 基础操作 | 开一局，连续换道 / 跳 / 滑铲 | 动作过渡自然，无瞬移；落地前按跳能接上 |
| TC-M2 | 存档持久化 | 买一个角色 → 刷新页面 | 角色仍在、余额正确、当前角色保持 |
| TC-M3 | 暂停与切后台 | 游戏中按 `P`；切到别的标签页再回来 | 暂停面板出现、世界冻结、回来仍暂停 |
| TC-M4 | 窄屏 / 竖屏 | 窗口拉到 390×844 | 面板不溢出、HUD 不遮挡、镜头 FOV 自适应 |
| TC-M5 | 追捕演出 | 故意撞一次 | 警察 + 警犬扑上来，10 秒后放弃并提示 |
| TC-M6 | 视觉对照 | 与本地录屏同机位截图对比 | 建筑比例、配色、障碍造型一致 |

---

## 7. 性能与已知限制

| 项 | 实测 / 说明 |
|---|---|
| Draw calls | 冷启动 `calls≈880`；跑到后期最高 `calls≈1041`（NFR-1 上限 1000 属软约束，超出时主要是火车 + 迎面车流叠加） |
| 三角面 | 约 9.8 万（冷启动）~ 19.5 万（长距离后） |
| 长跑稳定性 | 钩子最长验证 150 秒（`?overlap=150`）；未做 >10 分钟连续压力测试 |
| 音效 | 项目无音频，不涉及 |
| 真机 | 触屏逻辑按移动端实现，但未在 iOS / Android 真机上做自动化 |
| 浏览器 | 无头测试只用 Chrome；Firefox / Safari 未纳入自动回归 |

---

## 8. 测试记录

| 日期 | 版本 | 自动用例 | 结果 | 备注 |
|---|---|---|---|---|
| 2026-12-02 | v1.3.1 | 手工钩子 | `overlap=150` × 4 `hits=0` | BUG-001 |
| 2026-12-02 | v1.3.2 | 手工钩子 | `shadow=120` × 3 `ride=0`；`rampdemo` `n=0` | BUG-002 |
| 2026-12-28 | v1.4.0 | 11 | **11/11 通过** | 模块拆分后回归，BUG-003 |
| 2026-12-28 | v1.4.2 | 13 | **13/13 通过** | 修复 5 个副作用模块漏导入，新增 modules / input 用例，BUG-004 |

> 每次发布前在 §8 追加一行，并在 §4「最近一次执行结果」更新输出。
