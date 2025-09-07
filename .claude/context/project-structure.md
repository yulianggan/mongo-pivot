---
created: 2025-09-07T09:24:43Z
last_updated: 2025-09-07T09:24:43Z
version: 1.0
author: Claude Code PM System
---

# 项目目录结构

## 根目录概览

```
mongo_pivot/
├── .claude/                 # Claude 上下文和配置
├── backend/                 # Python FastAPI 后端服务
├── frontend/                # HTML/CSS/JS 前端应用
├── ccpm/                    # 项目管理工具 (Claude Code PM)
├── install/                 # 安装脚本和配置
├── docker-compose.yml       # Docker 编排配置
├── .env                     # 环境变量配置
├── .env.example             # 环境变量模板
├── CLAUDE.md               # 项目指南和架构说明
└── test_data.csv           # 测试数据文件
```

## 后端目录结构 (`/backend`)

```
backend/
├── app.py                  # FastAPI 主应用入口
├── db.py                   # MongoDB 连接和操作
├── models.py               # Pydantic 数据模型
├── utils.py                # 数据处理工具函数
├── prefs.py                # 用户偏好设置存储
├── requirements.txt        # Python 依赖包
├── Dockerfile             # 后端容器配置
└── __pycache__/           # Python 字节码缓存
```

### 后端模块职责

- **app.py**: FastAPI 应用入口，路由定义，CORS 配置
- **db.py**: MongoDB 连接管理，集合操作，数据查询
- **models.py**: 请求/响应数据模型，参数验证
- **utils.py**: 文档扁平化，数据转换，文件处理
- **prefs.py**: 透视配置的保存和加载

## 前端目录结构 (`/frontend`)

```
frontend/
├── index.html              # 主界面 HTML
├── app.js                  # 核心应用逻辑 (主文件)
├── config.template.js      # 配置模板 (动态注入)
├── css/                    # 样式文件目录
├── js/                     # JavaScript 模块目录
├── nginx.conf              # Nginx 配置
└── Dockerfile             # 前端容器配置
```

### 前端架构特点

- **纯 HTML/CSS/JS**: 无构建过程，直接运行
- **单页应用**: 所有功能在 index.html 中
- **拖拽界面**: 字段配置的可视化操作
- **Nginx 服务**: 静态文件服务和反向代理

## 配置和管理目录

### Claude 上下文 (`/.claude`)

```
.claude/
├── context/                # 项目上下文文档
├── agents/                 # 代理系统定义
├── commands/               # 命令定义和脚本
├── rules/                  # 开发规则和约定
└── scripts/               # 自动化脚本
```

### CCPM 工具 (`/ccpm`)

```
ccpm/                      # Claude Code 项目管理工具
├── .claude/               # CCPM 专用上下文
├── install/               # 安装脚本
└── COMMANDS.md           # 命令文档
```

## 文件命名约定

### 文档文件
- **大写 .md 文件**: 重要项目文档 (CLAUDE.md, COMMANDS.md)
- **小写 .md 文件**: 一般文档和说明
- **带前缀文档**: 功能相关文档 (CSV_UPLOAD_FIX_SUMMARY.md)

### 代码文件
- **Python**: snake_case 命名 (app.py, utils.py)
- **JavaScript**: camelCase 变量，kebab-case 文件名
- **HTML**: 语义化命名，小写

### 配置文件
- **Docker**: 标准命名 (Dockerfile, docker-compose.yml)
- **环境**: .env 格式，模板使用 .example 后缀
- **Nginx**: nginx.conf

## 数据流路径

### 上传流程
```
frontend/index.html → POST /upload → backend/app.py → utils.py → MongoDB
```

### 查询流程
```
frontend/app.js → POST /query → backend/app.py → db.py → MongoDB → utils.py → response
```

### 配置保存
```
frontend → POST /prefs/{user_id} → backend/prefs.py → MongoDB
```

## 重要文件定位

### 核心业务逻辑
- **透视查询**: `/backend/app.py:query_endpoint`
- **数据扁平化**: `/backend/utils.py:flatten_doc`
- **文件上传**: `/backend/app.py:upload_endpoint`
- **前端交互**: `/frontend/app.js`

### 配置和部署
- **服务编排**: `/docker-compose.yml`
- **环境配置**: `/.env` (基于 `.env.example`)
- **后端配置**: `/backend/Dockerfile`
- **前端配置**: `/frontend/Dockerfile`, `/frontend/nginx.conf`

### 文档和维护
- **项目指南**: `/CLAUDE.md`
- **命令参考**: `/COMMANDS.md`
- **修复记录**: `/BUG_FIX_SUMMARY.md`, `/CSV_UPLOAD_FIX_SUMMARY.md`

## 扩展点和模块化

### 后端扩展
- **新端点**: 在 `app.py` 中添加路由
- **数据模型**: 在 `models.py` 中定义 Pydantic 模型
- **工具函数**: 在 `utils.py` 中添加处理逻辑

### 前端扩展
- **新功能**: 在 `app.js` 中添加函数和事件处理
- **样式**: 在现有 CSS 中添加或创建新样式文件
- **配置**: 通过 `config.template.js` 动态注入

### 部署扩展
- **新服务**: 在 `docker-compose.yml` 中添加服务定义
- **环境变量**: 在 `.env.example` 中定义新变量