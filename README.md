# 地铁跑酷 3D · Subway Surfers 3D

纯前端实现的 3D 三轨道跑酷游戏。Three.js 手写渲染与游戏逻辑，**零构建、零打包、零图片资源**；源码按功能拆成 31 个 ES 模块，起一个本地静态服务（`python server/serve.py`）就能玩。

美术没有用任何原版素材，全部按本地录屏逐帧对照手工建模：万圣节特兰西瓦尼亚村落、都铎式木筋墙房子、会行驶的火车、能跑上车顶的坡道、警察 + 警犬追捕。

![主菜单](docs/images/menu.png)

---

## 目录

- [快速开始](#快速开始)
- [操作](#操作)
- [玩法规则](#玩法规则)
- [技术栈](#技术栈)
- [文档](#文档)
- [游戏实现速览](#游戏实现速览)
- [工程结构](#工程结构)
- [开发与测试](#开发与测试)
- [调试参数](#调试参数)
- [已知限制](#已知限制)

---

## 快速开始

> 源码是原生 ES 模块，浏览器不允许 `file://` 下 `import`，所以**不能直接双击 `index.html`**（会看到一页提示）。起一个本地服务即可，不需要 `npm install`，不需要构建。

**一键启动**（双击即用，不用敲命令）：

| 系统 | 双击这个文件 |
|---|---|
| Windows | `start.bat` |
| macOS | `start.command` |
| Linux / Git Bash | `./start.sh` |

脚本会起本地服务并自动打开浏览器（默认 `http://localhost:8080`，端口被占自动顺延）。

**下载玩**（[Releases](https://github.com/jianshenghuang2922/subway-surfers/releases/latest)）：

```bash
# 解压 subway-surfers-3d-v1.4.1.zip，进入目录后：
python server/serve.py
# → 自动选端口并打开浏览器，默认 http://localhost:8080
```

**跑源码**：

```bash
git clone https://github.com/jianshenghuang2922/subway-surfers.git
cd subway-surfers
python server/serve.py
```

| 命令 | 说明 |
|---|---|
| 双击 `start.bat` / `start.command` | 等价于下面的命令，一键启动 |
| `python server/serve.py` | 默认读 `conf/serve.json`（8080），端口被占自动顺延，自动开浏览器 |
| `python server/serve.py 9000` | 指定端口 |
| `python server/serve.py --no-open` | 不开浏览器 |

只需要 Python 3.7+（标准库），也可以用任何静态服务器挂项目根目录。

浏览器要求：支持 WebGL2 与原生 ES Module 的现代浏览器（Chrome / Edge / Firefox / Safari 15+），桌面和手机都能跑。

---

## 操作

| 动作 | 键盘 | 触屏 |
|---|---|---|
| 左右换道 | `←` `→` 或 `A` `D` | 左右滑动 |
| 跳跃（前空翻） | `↑` `W` `空格` | 上滑 / 轻点屏幕 |
| 滑铲（后仰） | `↓` `S` | 下滑 |
| 暂停 | `Esc` `P` | 右上角按钮 |
| 重开 | `R` `Enter` | 结算页按钮 |

触屏滑动阈值 28 px，`touchmove` 里判定一次方向就锁死，不会滑动过程中反复触发。输入带 **140 ms 缓冲**：落地前按下跳跃也会记住，落地立刻起跳。

---

## 玩法规则

- 三条轨道，速度随距离从 **26 线性涨到 56**，越跑越难
- **两段式抓捕**：撞上障碍第一次不会死，只是被警察逮住——他吊在你身后纠缠 **10 秒**，这 10 秒内**再撞一次**才是终局
- 10 秒内没再撞，警察放弃追捕（"甩掉追捕者了！"），判定回到"可以再被逮一次"
- 坡道可以跑上火车顶，车顶连成一条通道，能在顶上横向换道
- 吃金币进钱包，去商店解锁角色
- 计分：`距离(米) × 2 + 金币 × 15`

| 角色 | 定位 | 价格 |
|---|---|---|
| 杰克 | 街头常客 | 免费 |
| 崔琦 | 涂鸦少女 | 600 |
| 露西 | 夜行舞者 | 1400 |
| 弗雷什 | 复古玩家 | 1600 |
| 尤塔尼 | 机械师 | 2600 |
| 斯派克 | 夜班巡警 | 4200 |

---

## 技术栈

| 层 | 选型 | 为什么 |
|---|---|---|
| 3D 渲染 | **Three.js r150**（UMD，`asset/lib/three.min.js`，599 KB） | r150 是 UMD 版最后一个稳定分支，`<script>` 直接引，不需要构建工具 |
| 图形 API | WebGL2（Three.js 自动降级 WebGL1） | 浏览器原生，无原生依赖 |
| 语言 | **原生 ES2020**，31 个 ES 模块 | 不引入 TypeScript / Babel / Webpack，浏览器直接加载 `src/*.js`，改一行刷新就能看 |
| 贴图 | **Canvas 2D 程序化生成**（`CanvasTexture`） | 道砟、砖墙、木筋墙、坡道花纹、红白警示条全部代码画。仓库里一张场景图片资源都没有 |
| 着色器 | 手写 GLSL（天空三段渐变、卡通描边外壳） | 这两处固定管线做不了 |
| 动画 | **纯代码关节动画**，无动画文件 | 一套 `damp()` 指数插值驱动所有状态，无 glTF / 无骨骼文件 |
| UI | **纯 CSS + DOM**，`font/` 自托管 Lilita One（woff2） | 图标和角色小头像全部 CSS 拼，无图标库、无图片 |
| 存档 | `localStorage` 单键 JSON（`subway_save_v1`） | 就一个玩家、一份存档，够用 |
| 本地服务 | `server/serve.py`（Python 标准库 `http.server`） | 只做静态文件服务 + 正确的 `.js` MIME，配置在 `conf/serve.json` |
| 打包 | `tools/build_dist.py` + `conf/build.json` | 按清单打 zip 并附 `MANIFEST.txt`，不做内联 |

---

## 文档

| 文档 | 管什么 |
|---|---|
| [docs/requirements.md](docs/requirements.md) | **要做什么**：功能需求 FR-1~9、非功能需求、验收标准、版本记录 |
| [docs/design.md](docs/design.md) | **怎么做**：工程目录 / 模块划分 / 角色 / 地图 / 障碍与地形 / 关卡 / 玩法系统 / UI / 技术架构 |
| [docs/testing.md](docs/testing.md) | **怎么验证**：测试策略、调试钩子清单、13 个自动化用例、历史缺陷回归记录 |
| [docs/collaboration.md](docs/collaboration.md) | **怎么来的**：与 AI agent 的 32 轮对话记录、需求变更轨迹、经验教训 |
| [CHANGELOG.md](CHANGELOG.md) | **改了什么**：逐版本变更日志 |

---

## 游戏实现速览

一句话版本，细节全在 [docs/design.md](docs/design.md) 里。

| 主题 | 一句话 | 详见 |
|---|---|---|
| 世界模型 | 玩家永远站在 `z = 0`，所有东西每帧往 `+z` 滚 | [§0.4](docs/design.md#04-世界模型角色不动世界在动) |
| 模块划分 | 31 个 ES 模块，`core ← world/entities ← systems ← game ← main` | [§0.2](docs/design.md#02-模块划分) |
| 角色 | 6 个角色共用一套代码骨架，只有 15 个颜色槽不同 | [§1](docs/design.md#1-角色设计) |
| 地图 | 48 栋房子、8 座拱门、90 根枕木，全部 Canvas 程序化生成 | [§2](docs/design.md#2-地图设计) |
| 障碍与地形 | 坡道是地形不是障碍，`groundHeightAt()` 取覆盖面的最高值 | [§3](docs/design.md#3-障碍与地形设计) |
| 关卡 | 按 `corridor` / `open` 分段生成，不是逐行掷骰子 | [§4](docs/design.md#4-关卡设计) |
| 碰撞 | 扫掠 AABB 防穿透；车顶单独放宽一条自适应容差 | [§5.2](docs/design.md#52-碰撞扫掠-aabb) |
| 追捕 | 两段式抓捕：第一次被逮、10 秒内再撞才终局 | [§5.1](docs/design.md#51-两段式抓捕) |
| 动画 | 无动画文件，`damp()` 指数插值驱动四个状态 | [§1.5](docs/design.md#15-动画状态机) |
| 存档 | `localStorage` 单键 JSON，老四键格式自动迁移 | [§5.5](docs/design.md#55-本地存档) |
| 性能 | 冷启动 ~880 / 长距离 ~1040 draw calls，~98k~195k 三角面，障碍与金币全池化 | [§7.3](docs/design.md#73-性能与取舍) |

**代码量**：`src/` 31 个模块约 3700 行；`index.html` 约 600 行；除 three.js 外零运行时依赖。

---

## 工程结构

```
地铁跑酷/
├── index.html              入口页：UI 样式 + 面板 DOM + 加载 three 与 src/main.js
├── start.bat               一键启动（Windows，双击）
├── start.command           一键启动（macOS，双击）
├── start.sh                一键启动（Linux / Git Bash）
├── README.md
├── CHANGELOG.md
├── docs/                   需求 / 设计 / 测试 / 对话记录 + images/
├── src/                    游戏源码（31 个 ES 模块）
│   ├── main.js             入口：读档 → 换装 → 渲染面板 → 启动主循环
│   ├── core/               util.js  config.js  state.js  render.js
│   ├── world/              sky  lights  ground  track  sidewalk  houses  gates  nature  snow  decor
│   ├── entities/           obstacles  coins  pools  outline  runner  guard
│   ├── systems/            spawner  collision  save
│   ├── ui/                 hud  shop  boot
│   ├── game/               flow  input  update
│   └── debug/              hooks.js（URL 调试钩子）
├── asset/lib/three.min.js  Three.js r150 UMD
├── conf/                   serve.json（端口/根目录/缓存）build.json（发布清单/版本）
├── font/                   LilitaOne-Regular.woff2 + fonts.css + OFL.txt
├── server/serve.py         本地静态服务
├── tools/build_dist.py     打 zip 发布包
├── tests/regression.py     无头浏览器自动化回归
└── dist/                   发布产物
```

`src/` 的分层职责与依赖方向见 [design.md §0.1–0.3](docs/design.md#01-工程目录)：

| 层 | 放什么 | 典型文件 |
|---|---|---|
| `core` | 常量、状态、渲染器、工具函数 | `config.js` `state.js` |
| `world` | 场景里所有静态/滚动装饰（不参与玩法） | `houses.js` `track.js` `decor.js` |
| `entities` | 玩家、追捕者、障碍、金币、对象池 | `runner.js` `guard.js` `obstacles.js` |
| `systems` | 跨实体的规则：生成、碰撞、存档 | `spawner.js` `collision.js` |
| `ui` | 面板显隐与 DOM 渲染 | `hud.js` `shop.js` |
| `game` | 状态机、输入、主更新 | `flow.js` `update.js` |
| `debug` | 调试钩子 | `hooks.js` |

---

## 开发与测试

```bash
# 本地运行（或直接双击 start.bat / start.command）
python server/serve.py

# 自动化回归（无头 Chrome，13 项断言）
python tests/regression.py

# 只跑某一类
python tests/regression.py ramp

# 打发布包（版本号读 conf/build.json，可临时覆盖）
python tools/build_dist.py
python tools/build_dist.py 1.4.1
```

改完代码刷新页面即可，没有编译步骤；`server/serve.py` 默认带 `Cache-Control: no-store`。

---

## 调试参数

URL 上带参数可以直接跳到某个状态或跑一段自检，结果写进 `document.title`，方便无头浏览器读取。完整清单见 [docs/testing.md §3](docs/testing.md#3-调试钩子清单)。

| 参数 | 作用 |
|---|---|
| `?auto=1` | 跳过菜单直接开跑 |
| `?nointro=1` | 跳过开场镜头 |
| `?ff=N` | 以 1/60 秒步长空跑 N 帧后冻结，让截图状态与渲染速度无关 |
| `?dump=1` | 把障碍布局、段状态、draw call 数写进 title |
| `?overlap=N` | 空跑 N 秒，统计「坡道和其它障碍在 z 上重叠」次数，0 才算布局合法 |
| `?shadow=N` | 空跑 N 秒，逐帧跑真实碰撞但不开死亡，`ride=0` 才算车顶/坡道接缝无误判 |
| `?rampdemo=1\|2\|3` / `?ramplog=1` | 摆并排坡道组 / 输出上坡→车顶→下坡轨迹 |
| `?hit=N&hits=K&gap=F` | 连撞 K 次、间隔 F 帧，验证两段式抓捕 |
| `?gl=N` | 撞一次后空跑 N 秒，验证追捕者 10 秒退场 |
| `?ui=buy` / `?ui=reset` / `?ui=probe` | 商店链路 / 清存档 / 量头像布局 |
| `?keytest=1` | 合成键盘事件跑「左移 → 右移×2 → 跳跃」，回归输入链路 |
| `?panel=chars\|shop` | 直接打开角色 / 商店面板 |
| `?god=1` / `?charcam=1` / `?jumpAt=N` / `?slideAt=N` | 无敌 / 正面机位 / 定点触发动作 |

---

## 已知限制

- **单机存档**：没有账号、没有后端，换设备 / 清缓存进度就没了
- **不防作弊**：改前端就能刷金币，客户端游戏的通病
- **难度曲线是固定的**：只有速度线性增长，没有动态难度
- **Draw call 偏高**（~880~1040），移动端低端机可能掉帧
- **只适配了键盘和触屏**，没有手柄支持
- **必须通过本地服务打开**（ES Module 限制），不能双击 HTML

---

## 说明

本项目为个人学习用途的复刻练习，美术按录屏手工建模，未使用任何原版素材文件。商标与角色版权归原权利方所有。
