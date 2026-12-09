# AI Career Navigator · AI 职业导航

[English](README.md) · **简体中文**

AI 职业导航帮助学生和职业探索者将自己的兴趣与经历和职业选择联系起来，并决定下一步学习或练习什么。应用支持简体中文和英文，可通过同一个账户查看测评结果、学习进度和其他已保存的内容。

[在线体验](#在线体验) · [演示视频](#演示视频) · [主要功能](#主要功能) · [技术栈与架构](#技术栈与架构) · [AI 工作流程](#ai-工作流程) · [评委安装](#竞赛评委本地安装) · [测试](#测试) · [参考资料](#参考资料)

## 在线体验

打开应用后选择 **Get Started** 或 **Sign In**。登录后可从控制台进入职业测评、学习中心、面试模拟和 AI 助手。在线 AI 功能受服务可用性和额度限制，也可以按下文在本地运行。

| 项目 | 生产环境 |
| --- | --- |
| 在线应用 | [Cloudflare Pages](https://ai-career-navigator-b7o.pages.dev/) |
| API 健康检查 | [Railway](https://aicareernavigator-production.up.railway.app/api/health) |
| 数据库 | Supabase PostgreSQL |
| AI 服务 | RelayRouter 提供的 DeepSeek `deepseek-v4.1-flash` 为主服务，Groq `openai/gpt-oss-20b` 为备用服务 |

## 演示视频

这段 11 分钟的项目演示介绍 AI 职业导航，并展示应用中的职业指导流程。

**[前往 GitHub v1.0.0 发布页面观看演示](https://github.com/ai-career-navigator-team/ai_career_navigator/releases/tag/v1.0.0)**

## 主要功能

| 功能 | 用途 |
| --- | --- |
| 职业测评与职业匹配 | 完成 25 题自适应职业测评，探索职业目录，并查看以测评回答为依据的建议。 |
| 我的路线图 | 将已保存的技能与职业要求进行比较，并跟踪学习计划中的里程碑。 |
| 学习中心与实践挑战 | 按技能或职业查找学习资源，保存学习进度，并提交练习获取反馈。 |
| 面试模拟 | 练习面试问题，回答追问，并回看有回答依据的评分与面试历史。 |
| 职位与实习搜索 | 探索工作机会，保存职位并跟踪申请，根据职位描述获取建议。 |
| 我的简历 | 创建、编辑和导入简历，查看分析结果，并在明确同意后翻译选定片段。 |
| AI 助手 | 根据用户选择的资料讨论职业决策，并查看已保存的对话。 |
| 个人资料与账户设置 | 管理个人资料、语言和账户安全。邮件验证与密码重置需要配置邮件服务。 |

## 技术栈与架构

| 层级 | 实现 |
| --- | --- |
| 前端 | React、React Router、Vite 和 Tailwind CSS，部署在 Cloudflare Pages |
| 后端 | Node.js 24 和 Express，部署在 Railway，提供 OpenAPI 和本地 Swagger UI |
| 数据 | 通过 `pg` 连接 Supabase PostgreSQL，包含截至 `040` 的 41 个迁移文件和初始职业目录数据 |
| AI | 通过 RelayRouter 的 OpenAI 兼容接口调用 DeepSeek，Groq 提供备用服务，Ajv 校验 JSON Schema |

```mermaid
flowchart LR
    Browser["Cloudflare Pages · React 前端"]
    API["Railway · Express API"]
    DB[("Supabase PostgreSQL · 职业目录、记录与额度")]
    AI["AI 服务 · 额度检查、路由与校验"]
    DeepSeek["RelayRouter · DeepSeek 主服务"]
    Groq["Groq · 备用服务"]

    Browser <-->|HTTPS JSON| API
    API <-->|读取与保存| DB
    API <-->|生成与校验| AI
    AI <-->|预留额度| DB
    AI -->|优先请求| DeepSeek
    AI -->|符合备用条件时| Groq
```

## AI 工作流程

1. **准备请求。** API 使用与当前操作相关的依据，例如职业测评回答、职业目录要求或面试回答片段。功能只有在用户明确同意后才会使用已保存的简历。
2. **检查额度并选择服务。** 生产环境优先通过 RelayRouter 调用 DeepSeek。符合条件的超时、无效响应或服务额度耗尽时，可在任务时限内切换到 Groq。
3. **校验并保存。** 后端向 RelayRouter 请求 JSON 对象，并按各功能的 JSON Schema 校验结果。实践挑战通过 DeepSeek 生成反馈时关闭思考模式。职业测评、职业匹配和面试评分等支持历史记录的功能会保存结果。
4. **返回结果状态。** AI 无法生成结果时，职业测评仍可返回基于规则的排序。API 在 `personalization.ranking_source` 中标明排序来源。依赖 AI 生成的操作可能显示暂不可用。

| 默认额度 | 适用范围 |
| --- | --- |
| 每天 30 次操作 | 每个注册账户 |
| 每天 1 次启用 AI 的职业测评 | 每个访客身份，每个启用 AI 的阶段最多尝试 2 次 |
| 可选的 RelayRouter 每日支出上限 | 连接同一数据库的后端实例共用额度。需同时设置输入和输出 token 的单价上限。 |
| 每 UTC 日 Groq 900 次请求 | 包含重试的共享额度，其中 90 次留给优先任务。 |
| 滚动一分钟内 8,000 个 token | Groq 的预留预算 |

职业测评、职业匹配刷新和最终面试评分可使用预留容量。查看已保存的结果不消耗 AI 额度。请只在后端环境中配置密钥。服务额度和部署变量见[生产部署指南（英文）](docs/DEPLOYMENT.md#ai-budgets)。

## 竞赛评委本地安装

本指南使用全新克隆、独立的 PostgreSQL 实例和仅在本机监听的前后端服务，无需云服务或 AI 密钥。

### 1. 准备环境

- 使用带 Bash 的 Linux。Windows 评委可在 WSL2 的 Linux 发行版中运行全部命令。本次验证在 Linux 上完成。
- 安装 Git、curl、Node.js 24 LTS 和 npm，与生产构建使用同一个 Node.js 主版本。
- 安装 PostgreSQL 服务端和客户端工具，包括 `initdb`、`pg_ctl`、`createdb` 和 `psql`。使用与 CI 一致的 PostgreSQL 18，并以普通系统用户运行数据库命令。
- 导入简历需要 Python 3 和 Poppler 的 `pdftotext`。上传头像需要提供 `magick` 命令的 ImageMagick 7。ImageMagick 6 的 `convert` 无法满足此要求。

运行以下命令检查工具。若在 Debian 系统中能运行 `psql`，但找不到 `initdb`，请安装 PostgreSQL 服务端软件包。确认 `pg_config` 对应已安装的服务端版本后，可运行 `export PATH="$(pg_config --bindir):$PATH"`。

```bash
node --version
npm --version
psql --version
command -v git curl initdb pg_ctl createdb
# 上传功能所需的可选工具
command -v python3 pdftotext magick
```

### 2. 克隆项目并安装依赖

在 Bash 终端中运行以下命令。保留此终端用于后续数据库和后端操作。

```bash
JUDGE_ROOT="$(mktemp -d /tmp/career-judge.XXXXXX)"
git clone --branch main --single-branch \
  https://github.com/ai-career-navigator-team/ai_career_navigator.git "$JUDGE_ROOT/app"
cd "$JUDGE_ROOT/app"
pwd
git rev-parse HEAD
npm --prefix backend ci --no-audit --no-fund
npm --prefix frontend ci --no-audit --no-fund
```

### 3. 初始化独立数据库并配置后端

在同一终端中，从新克隆的项目根目录运行以下命令。新实例通过私有 Unix 套接字连接，不监听 TCP，原有数据库可继续运行。

```bash
JUDGE_PG="$(mktemp -d /tmp/career-judge-pg.XXXXXX)"
initdb -D "$JUDGE_PG/data" --auth-local=trust \
  --auth-host=scram-sha-256 --no-locale -E UTF8
pg_ctl -D "$JUDGE_PG/data" -l "$JUDGE_PG/postgres.log" \
  -o "-h '' -k $JUDGE_PG -p 55478" -w start
createdb -h "$JUDGE_PG" -p 55478 career_judge

export DATABASE_URL="postgresql://$(id -un)@localhost:55478/career_judge?host=$JUDGE_PG"
export DOTENV_CONFIG_PATH=/dev/null NODE_ENV=development HOST=127.0.0.1 PORT=13000
export AI_PRIMARY_PROVIDER=openai-compatible AI_SECONDARY_PROVIDER=groq AI_LOCAL_UNLIMITED=false
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:15173
export AUTH_TOKEN_SECRET="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
unset GROQ_API_KEY GEMINI_API_KEY OPENROUTER_API_KEY ARK_API_KEY OLLAMA_MODEL \
  AI_OPENAI_COMPATIBLE_BASE_URL AI_OPENAI_COMPATIBLE_MODEL AI_OPENAI_COMPATIBLE_API_KEY \
  ACCOUNT_EMAIL_PROVIDER RESEND_API_KEY
export RUN_OPENROUTER_LIVE_TEST=0 RUN_ARK_LIVE_TEST=0

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
  -f backend/database/schema.sql \
  -f backend/database/seed.sql \
  -f backend/database/seed-expansion.sql
npm --prefix backend run migrate
psql "$DATABASE_URL" -X -At -c \
  "SELECT count(*), max(version) FROM schema_migrations"
```

预期输出为 `41|040_release_workflows.sql`。两个编号以 `008` 开头的迁移文件名称不同，都会执行。建表和种子脚本用于新建的空数据库，后续只需运行 `npm --prefix backend run migrate` 应用待执行的迁移。请妥善保管签名密钥，并在重启后端时继续使用该密钥。

### 4. 启动并检查应用

在第一个终端启动后端。

```bash
npm --prefix backend start
```

打开第二个 Bash 终端，将示例路径替换为第 2 步中 `pwd` 显示的绝对路径。

```bash
cd /tmp/career-judge.REPLACE_ME/app
export VITE_API_BASE_URL=http://127.0.0.1:13000
npm --prefix frontend run build
npm --prefix frontend run preview -- --host 127.0.0.1 --port 15173 --strictPort
```

打开[应用首页](http://127.0.0.1:15173/)或[职业测评页面](http://127.0.0.1:15173/career-test)。在浏览器中使用 `127.0.0.1`，使页面来源与跨域配置一致。在第三个终端验证 API 和前端：

```bash
curl -fsS http://127.0.0.1:13000/api/health
curl -fsS http://127.0.0.1:13000/api/ready
curl -fsS http://127.0.0.1:13000/api/careers |
  node -e 'const roles = JSON.parse(require("node:fs").readFileSync(0, "utf8")); if (!Array.isArray(roles) || !roles.length) process.exit(1); console.log(roles.length)'
curl -fsS -o /dev/null http://127.0.0.1:15173/career-test
curl -fsSi -X OPTIONS \
  -H 'Origin: http://127.0.0.1:15173' \
  -H 'Access-Control-Request-Method: GET' \
  http://127.0.0.1:13000/api/careers
```

预期健康检查返回 `{"status":"ok"}`，就绪检查返回 `{"status":"ready"}`，职业目录包含数据，职业测评页面可直接访问，跨域预检返回 HTTP 204 和 `Access-Control-Allow-Origin: http://127.0.0.1:15173`。

### 5. 停止演示

在前端和后端终端分别按 **Ctrl+C**。在第一个终端使用原来的 `JUDGE_PG` 变量停止临时数据库：

```bash
pg_ctl -D "$JUDGE_PG/data" -m fast -w stop
```

### 演示说明

- 无密钥模式可使用职业目录，并查看基于规则生成的测评结果。仅依赖 AI 的操作可能显示服务暂不可用。
- 若主办方授权联网演示，请仅在后端终端设置 RelayRouter 提供的 HTTPS API 根地址、`AI_OPENAI_COMPATIBLE_MODEL=deepseek-v4.1-flash`、`AI_OPENAI_COMPATIBLE_API_KEY` 和 `GROQ_API_KEY`。具体变量见[生产部署指南（英文）](docs/DEPLOYMENT.md#railway-api)。
- 若浏览器无法访问 API，请检查两个端口与 `VITE_API_BASE_URL`。修改该地址后需重新构建前端。

## 测试

在项目根目录运行前端测试和默认后端回归测试，并关闭联网 AI 冒烟测试。

```bash
npm --prefix frontend test
DOTENV_CONFIG_PATH=/dev/null RUN_SKILLS_POSTGRES_TEST=0 \
  RUN_OPENROUTER_LIVE_TEST=0 RUN_ARK_LIVE_TEST=0 npm --prefix backend test
```

若要运行 PostgreSQL 回归测试，请使用安装步骤中已导入初始数据并完成迁移的临时数据库。在配置数据库的终端运行以下命令，确保沿用临时数据库的 `DATABASE_URL`。测试使用模拟 AI 响应。

```bash
DOTENV_CONFIG_PATH=/dev/null RUN_SKILLS_POSTGRES_TEST=1 \
  RUN_OPENROUTER_LIVE_TEST=0 RUN_ARK_LIVE_TEST=0 npm --prefix backend test
```

使用评委环境的 API 地址验证前端生产构建。

```bash
VITE_API_BASE_URL=http://127.0.0.1:13000 npm --prefix frontend run build
```

## 参考资料

- 评委环境中的 [Swagger UI](http://127.0.0.1:13000/api-docs) 和 [OpenAPI JSON](http://127.0.0.1:13000/api-docs/openapi.json)
- [API 集成指南（英文）](backend/API_INTEGRATION.md)和[职业测评示例（英文）](backend/CAREER_TEST_EXAMPLES.md)
- [本地集成指南（英文）](docs/LOCAL_INTEGRATION.md)和[生产部署指南（英文）](docs/DEPLOYMENT.md)
- 英文 README 中的[后端与服务配置](README.md#backend-and-local-postgresql)和 [API 操作示例](README.md#interactive-api-documentation)
