# 变更日志

本项目遵循 `v1.x.y`：`x` 加功能或改结构，`y` 修 bug。

## v1.4.2 · 2026-12-28

**修复**

- 修复拆分后界面发黑、无法换道 / 跳跃：`src/world/sky.js`、`lights.js`、`ground.js`、`sidewalk.js`、`src/game/input.js` 是纯副作用模块（顶层直接加场景、注册键盘监听），拆分时没被任何文件 `import`，模块代码从未执行
- `src/main.js` 补上这 5 个副作用导入（场景元素与键盘/触屏监听恢复）

**测试**

- `tests/regression.py` 新增 `modules` 静态用例：解析 `src/` 引用图，从 `main.js` 出发必须到达全部 31 个模块，并点名 5 个副作用模块
- 新增 `?keytest=1` 调试钩子与 `input` 用例：页面内合成 `keydown` 走真实监听，断言左移 / 右移 / 跳跃
- 补上 `?god=1` 钩子的实现（此前文档有、代码未生效）
- 回归 13/13 通过

## v1.4.1 · 2026-12-28

**启动方式**

- 新增一键启动脚本：`start.bat`（Windows，双击）、`start.command`（macOS，双击）、`start.sh`（Linux / Git Bash）
- 脚本自动定位项目目录、检测 `python3` / `python`，再调用 `server/serve.py`（端口冲突自动顺延并打开浏览器）
- `index.html` 在 `file://` 下的提示页改为引导双击启动脚本；发布包清单纳入三个启动脚本

## v1.4.0 · 2026-12-28

**工程结构**

- `game.js`（3526 行单体）拆成 `src/` 下 31 个 ES 模块：`core/ world/ entities/ systems/ ui/ game/ debug/` + 入口 `main.js`
- 可变状态集中到 `src/core/state.js` 的 `S` 对象（ES 模块导出绑定只读，跨模块赋值统一走对象属性）
- 目录分层：`asset/lib/`（Three.js）、`conf/`（服务与打包配置）、`font/`（Lilita One 从 HTML 内联抽成独立 woff2 + css）、`server/`（本地服务）、`tools/`（打包）、`tests/`（回归）

**运行方式**

- 新增 `server/serve.py`：Python 标准库静态服务，读 `conf/serve.json`，端口冲突自动顺延，默认自动开浏览器
- `index.html` 改为 `<script type="module">` 入口；`file://` 直接打开时给出启动提示而不是白屏
- 分发方式从「单文件内联 HTML」改为「源码 zip」，`tools/build_dist.py` 按 `conf/build.json` 打包并附 `MANIFEST.txt`

**文档与测试**

- 新增 `docs/testing.md`（测试策略、调试钩子清单、11 个自动化用例、3 个历史缺陷回归记录）
- 新增 `docs/collaboration.md`（32 轮多轮对话记录）
- 新增 `tests/regression.py`：无头 Chrome + 调试钩子 + 标题断言，一条命令跑完 11 项
- 更新 `docs/requirements.md`、`docs/design.md`、`README.md` 以匹配新结构；新增本 CHANGELOG

**验证**

- `python tests/regression.py` → 11/11 通过
- 无头浏览器控制台无报错（仅 Three.js r150 自身的弃用提示）

## v1.3.2 · 2026-12-02

- 修复：从车顶踩上下坡的那一两帧被误判撞车（表现为下坡起点突然死亡）
- 根因：扫掠碰撞的障碍 z、玩家 y、`prevZ` 取自不同时刻；修法：`rideTol = 0.40 + |z - prevZ| × 0.65`
- 新增 `?shadow=N` 回归钩子（`ride=0` 为通过）

## v1.3.1 · 2026-12-02

- 修复：坡道与后续障碍在 z 轴上重叠，导致下坡时撞进障碍
- 根因：坡道作为地形（占位 8.6 m）未纳入行距计算；修复前 60 秒出现 866~1357 次重叠
- 新增 `?overlap=N` 回归钩子（`hits=0` 为通过）

## v1.3.0 · 2026-12-02

- **回滚**账户系统与云同步，只保留本地存档（单键 `subway_save_v1`，兼容四键老格式迁移）
- README 重写为完整技术文档

## v1.2.0 · 2026-12-02

- 账户改为自定义账号（2–16 位）+ 密码
- 新增 Supabase 云同步（PostgREST rpc 封装、防抖上传、启动时不覆盖云端）

## v1.1.0 · 2026-11-13

- 新增本地邮箱账户（哈希密码，存 localStorage）

## v1.0.0 · 2026-11-13

- 首个可发布版本：三轨道跑酷、跳跃 / 滑铲 / 换道、两段式抓捕、坡道与车顶、6 角色与商店、万圣节村落程序化美术
