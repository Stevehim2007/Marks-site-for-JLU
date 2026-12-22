# Marks-site-for-JLU 项目交接与开发指南（AI / 开发者必读）

本文档用于帮助在云端接手本项目的开发者或 AI 同行快速掌握系统架构、数据规范、核心约束、线上部署结构以及即将开展的下一步任务。

---

## 1. 项目概览

**吉林大学《马克思主义基本原理》智能抽背与 AI 持久记忆出题网站**（线上域名：`https://marks.dlsz.top`）。

- **知识与题库来源**：完整融合两本吉大马原备考教材的全部 185 页（《马原-吉井》55 页 + 《马原-学小帮》130 页），经两轮细粒度提取（**逐处黑体字拆解 + 树状倒数第二层节点独立默写 + 跨页重叠窗口**）生成：
  - `data/knowledge.json`：**1,495 条**原子考点（754 个 `branch` 树状主干节点 + 741 个 `leaf` 黑体定义/概念节点）
  - `data/questions.json`：**3,669 道**标准题（**2,567 道填空题 `cloze`** + **1,102 道默写题 `recitation`**）
- **核心功能**：
  1. 双题型交互抽背（句内嵌式填空自动判分 + 多要点默写清单对照 / AI 语义逐点批改）
  2. 双出题模式（本地题库多策略随机抽题 + AI 持久记忆实时出题并一键入库）
  3. 邀请码制注册登录、管理员后台（邀请码生成/管理、用户权限）
  4. 题库与知识库开放编辑/新增（前端弹窗 + REST CRUD）
  5. 错题本自动移出规则（用户可配置连续重刷答对 X 次移出错题本，默认 2 次，0 表示永不自动移出）
  6. 单题底部实时展示「我的统计」与「全站所有用户统计」（刷题次数、错题次数、正确率）
  7. 考试加权抽题体系（`weight` / `exam_hits` 字段、排序策略与前端展示已就绪，待接入客观题库填充权重）

---

## 2. 技术栈与硬性约束（必须遵守）

1. **严禁引入 Python**：用户明确要求轻量化、低占用、不用 Python。
   - **运行时**：Node.js `>= 22.5`（使用内置 `node:sqlite` 与 `node:crypto`，零原生 C++ 编译依赖、零外部数据库进程）
   - **后端**：Hono (`hono` + `@hono/node-server`) + TypeScript (`tsconfig.server.json` -> `dist/server/`)
   - **前端**：React 19 + TypeScript + Tailwind CSS v4 + Vite 6 (`dist/client/`，由 Hono 同端口静态托管，生产包 gzip 约 104 KB)
2. **子智能体额度与并发规范**：
   - 项目已内置技能文件 `.agents/skills/subagent-quota-guard/SKILL.md`，派发子智能体或 workflow 前必须遵守：
     - **并发上限 ≤ 4**（同时最多 4 个子智能体 / `wave_size <= 4`）
     - **模型分级**：简单重复任务用 `flash_lite`；常规推理默认用 `Gemini Helium`；确实非常复杂的子任务才按需使用更强模型（如 `Gemini Neon`）
     - **共享需求文档**：多子智能体共享背景/Schema 时，先写一份共享 `.md` 规格文档让子智能体自行读取，避免重复塞入长 prompt 消耗额度
     - **用完即删**：回收结果后立即清理已完成的子智能体

---

## 3. 仓库结构与核心模块说明

```text
Marks-site-for-JLU/
├── .agents/skills/subagent-quota-guard/SKILL.md  # 子智能体并发/模型/清理规范技能
├── data/
│   ├── knowledge.json         # 1,495 条原子知识库种子（入仓）
│   ├── questions.json         # 3,669 道题库种子（入仓）
│   └── app.db                 # 运行时 SQLite 数据库（已 .gitignore，仅存运行环境）
├── server/
│   ├── db.ts                  # SQLite 初始化、ensureColumn 增量迁移、幂等种子导入、默认管理员/邀请码引导
│   ├── auth.ts                # scryptSync 密码哈希、HttpOnly Session Cookie、requireAuth/requireAdmin 中间件
│   ├── ai.ts                  # OpenAI 兼容 + Gemini 原生双协议、3 种持久记忆模式、AI 出题与默写语义批改
│   └── index.ts               # Hono 全部 REST API + 生产前端静态托管与 SPA Fallback
├── src/
│   ├── App.tsx                # 顶栏导航、学习设置弹窗、PracticeView 常驻挂载（防切页丢失状态）
│   ├── api.ts                 # 统一 fetch 封装
│   ├── types.ts               # 前后端共享 TypeScript 类型定义
│   └── components/
│       ├── AuthView.tsx               # 登录 & 邀请码注册
│       ├── PracticeView.tsx           # 抽题背诵核心页（localStorage 记忆策略 + 填空/默写 + 双维统计底栏）
│       ├── KnowledgeView.tsx          # 知识库检索、层级展示、编辑、一键定向 AI 出题
│       ├── StatsView.tsx              # 统计卡片（去重刷题数）、章节进度、错题移出设置、全库/错题/收藏浏览与编辑
│       ├── QuestionEditorModal.tsx    # 题目新增/编辑弹窗（实时校验填空 ____ 数量）
│       ├── KnowledgeEditorModal.tsx   # 知识点新增/编辑弹窗
│       ├── AiSettingsView.tsx         # AI 厂商预设、连通性测试、Gemini 云端 Context Cache 管理
│       └── AdminView.tsx              # 邀请码管理与用户列表
├── Dockerfile                 # 多阶段构建，基于 node:22-alpine
├── vite.config.ts             # 含 resolve.preserveSymlinks: true（兼容 Windows 沙盒构建）
└── .env.example               # 环境变量模板
```

### 本地 / 云端开发命令

```bash
npm install          # 安装依赖（要求 Node >= 22.5）
npm run dev          # 并行启动后端 tsx watch (3000) + 前端 Vite (5173，代理 /api)
npm run typecheck    # 前后端严格 TypeScript 检查
npm run build        # 编译 dist/client 和 dist/server
npm start            # 启动生产服务（node --no-warnings=ExperimentalWarning dist/server/index.js）
```

---

## 4. 数据库 Schema 与关键机制（避坑必看）

SQLite 开启 `WAL` 模式，位于 `process.env.DB_PATH || 'data/app.db'`，通过 `server/db.ts` 中的 `ensureColumn()` 实现零停机自动加字段迁移：

- **`users`**：账号、密码哈希、`role` (`admin`/`user`)、`invite_code_used`、`wrong_clear_threshold`（错题连续答对自动移出阈值，默认 `2`）
- **`sessions`**：14 天有效随机 token（支持 `marx_session` Cookie 与 `Authorization: Bearer`）
- **`invite_codes`**：邀请码、`max_uses`、`used_count`、`is_active`、`expires_at`（校验时 `UPPER(code)` 大小写不敏感）
- **`knowledge_points`**：`seed_key` (UNIQUE), `chapter`, `section`, `parent_topic`, `title`, `node_type` (`branch`/`leaf`), `summary`, `key_terms_json`, `mnemonics`, `pitfalls`, `exam_history`, `importance` (1~3), `weight`, `exam_hits`, `source_book`, `page_ref`, `updated_at`
- **`questions`**：`seed_key` (UNIQUE), `type` (`cloze`/`recitation`), `chapter`, `section`, `topic`, `prompt`, `blanks_json`, `answer_points_json`, `full_answer`, `hint`, `explanation`, `importance` (1~3), `weight`, `exam_hits`, `source` (`bank`/`ai`), `source_book`, `page_ref`, `created_by`, `updated_at`
- **`user_attempts`**：每次作答流水（用于计算总提交人次、近期记录与正确率）
- **`user_question_stats`**：`(user_id, question_id)` 复合主键，存 `attempts`, `correct_count`, `wrong_count`, `mastery` (0~3), `is_bookmarked`, `in_wrong_book` (0/1), `consecutive_correct`, `next_review_at`
- **`ai_settings`**：`scope` (`global` 或 `user:<id>`)、协议、Base URL、API Key、模型、`cache_mode`、Gemini 缓存句柄与过期时间

### 四个重要工程注意点
1. **刷题数必须按题去重**：统计用户「累计刷题数」和管理后台用户「刷题数」时，必须查询 `user_question_stats` 中 `attempts > 0` 的唯一题目数，不能直接 `COUNT(*)` 统计 `user_attempts`（同一题刷多次会重复计数），也不能不加 `attempts > 0`（仅收藏未做题会被误算）。
2. **`PracticeView` 必须保持常驻挂载**：`src/App.tsx` 使用 `className={tab === 'practice' ? '' : 'hidden'}` 隐藏而非卸载 `PracticeView`，确保切去其他标签页再切回时当前抽到的题、已输入内容和抽题策略完全保留。
3. **种子导入与外键安全**：
   - `seedDataFiles()` 启动时对 `questions` 做 `ON CONFLICT(seed_key) DO UPDATE` 且**绝不删除旧行**（避免破坏已有用户的 `user_attempts` / `user_question_stats` 外键引用），`weight` / `exam_hits` 使用 `MAX(old, excluded)` 防止意外清零。
   - **已知待优化点**：当前如果用户在网页上在线编辑了某个内置种子题目/知识点，下次容器重启重新执行 `seedDataFiles()` 时，若 `data/*.json` 中存在同 `seed_key`，会将其覆写回 JSON 原值。建议尽快在 `questions` 和 `knowledge_points` 表增加 `is_user_edited INTEGER NOT NULL DEFAULT 0` 字段，用户编辑后置 `1`，并在 `ON CONFLICT DO UPDATE ... WHERE is_user_edited = 0` 中跳过已人工编辑的记录（仅更新 `weight`/`exam_hits`）。
4. **填空题格式校验**：填空题题干统一使用 4 个下划线 `____`，且 `prompt` 中 `____` 的数量必须与 `blanks` 数组长度严格一致；判分支持 `/` 或 `|` 分隔同义答案并自动忽略中英文标点与空白。

---

## 5. AI 持久记忆架构 (`server/ai.ts`)

为了解决「无需每次上传整本知识库，让 AI 持久保持记忆」，后端实现了三种策略（优先级：用户个人配置 `user:<id>` > 管理员全局配置 `global`）：

1. **`chapter_rag`（默认推荐，通用全模型）**：适配 DeepSeek / 通义千问 / 硅基流动 / Kimi / OpenAI / Ollama。完整知识库永久存在本地 SQLite，出题时仅精准检索目标章节或指定考点的 3~6 条节点注入上下文。
2. **`prefix_cache`（固定章节前缀缓存）**：将整章知识点按固定顺序拼入 System Prompt 前缀，连续刷同一章时自动命中厂商服务端 KV 缓存（降本 50%~90%）。
3. **`gemini_context_cache`（Gemini 原生显式持久缓存）**：调用 `/v1beta/cachedContents` 将全书结构化语料（约 36 万 tokens）一次性写入云端缓存并保存 `gemini_cache_name`，后续出题/批改请求体不再重复发送教材原文，支持一键续期 TTL 和清理。

---

## 6. 生产服务器部署拓扑（勿将敏感凭据写入 Git）

项目部署于用户的腾讯云 Ubuntu 服务器（Docker 环境）：

- **应用目录**：`/home/ubuntu/sites/marks/`
  - `compose.yaml`：构建镜像 `marks-site-for-jlu:latest`，容器名 `marks-jlu`，绑定 `./data:/app/data`，暴露 `127.0.0.1:3000:3000`，接入 `default` 和外部网络 `dsh-mobile-relay_edge`。
  - `.env`：存放生产环境变量（`ADMIN_USERNAME`、`ADMIN_PASSWORD`、`INITIAL_INVITE_CODE`、`COOKIE_SECURE=true` 等，权限 `600`，不入仓）。
- **反向代理与 SSL 证书**：
  - 由同一宿主机上的 `dsh-relay-caddy` 容器统一承载 80/443，配置文件在 `/home/ubuntu/dsh-mobile-relay/Caddyfile`，证书挂载于 `/home/ubuntu/dsh-mobile-relay/certs:/etc/caddy/certs:ro`。
  - `marks.dlsz.top` 使用 `/etc/caddy/certs/marks/marks.dlsz.top_bundle.crt` + `.key`，反代至 `marks-jlu:3000`。
  - `dlsz.top` / `www.dlsz.top` 使用 `/etc/caddy/certs/dlsz/dlsz.top_bundle.crt` + `.key`，反代至 `sites-wordpress:80`（证书有效期至 2027-03-21）。

### 安全热升级标准流程（保护线上用户数据）

```bash
cd /home/ubuntu/sites/marks
# 1. 务必先备份线上 SQLite 数据库！
cp -a data/app.db "data/app.db.bak-$(date +%Y%m%d-%H%M%S)"
# 2. 拉取最新代码（或上传代码包，切勿覆盖 data/app.db、.env、compose.yaml）
git pull origin main
# 3. 重建镜像并平滑重启
sudo docker compose up -d --build
# 4. 核验健康状态（确认题数、考点数及用户数据完好）
curl -sS https://marks.dlsz.top/api/health
```

---

## 7. 即将开展的重点任务（Next Up）

### 任务 A：接入「学小帮整本客观题库」进行知识点与题目加权（高优先级）
用户接下来会提供「学小帮整本客观题库」，需求明确为：
> **客观题每考过一次，对应知识点权重 +1（`weight += 1`, `exam_hits += 1`），抽题时优先考权重高的题目。**

- **已就绪基础设施**：
  - `knowledge_points` 与 `questions` 表已有 `weight` / `exam_hits` 字段及降序索引；
  - `GET /api/questions/random` 已支持 `priority=weighted`（按考试权重优先）与 `priority=smart`（错题 > 未做 > 未掌握，同级内按 `weight DESC` 排序）；
  - 前端 `PracticeView`、`KnowledgeView`、`StatsView` 均已做好 `权重 +N` 徽章展示与筛选选项。
- **推荐实现方案**：
  1. 若题库为图片/PDF，严格遵守 `.agents/skills/subagent-quota-guard/SKILL.md`，用 `flash_lite` 按每波 ≤ 4 并发 + 共享规格文档提取全部客观题（题干 + 正确选项 + 解析 + 章节）；
  2. 将每道客观题精准匹配到 `data/knowledge.json` 中最对应的 1~2 个原子知识点 `seed_key`，每命中 1 道客观题对应知识点 `exam_hits += 1`、`weight += 1`；
  3. 将知识点权重传导至 `data/questions.json` 中对应的填空题与默写题（按同章 + 主题/关键词匹配关联），生成权重分布统计报告供用户复核；
  4. 更新 `data/knowledge.json` 与 `data/questions.json`，提交 GitHub 并按第 6 节流程热升级线上容器（`seedDataFiles` 会自动应用新权重且保留全部用户记录）。

### 任务 B：在线编辑持久化保护（建议顺手补齐）
- 为 `questions` 和 `knowledge_points` 增加 `is_user_edited INTEGER NOT NULL DEFAULT 0` 字段；
- 用户通过 `PUT /api/questions/:id` 或 `PUT /api/knowledge/:id` 编辑后置 `is_user_edited = 1`；
- `seedDataFiles()` 在 `ON CONFLICT(seed_key) DO UPDATE` 时保护已人工编辑的文本内容不被种子覆写，同时仍允许更新 `weight` / `exam_hits`；
- 可选增加管理员一键导出当前数据库题库为 `questions.json` / `knowledge.json` 的接口，方便将线上订正同步回 Git 仓库。
