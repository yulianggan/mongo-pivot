---
created: 2025-09-07T09:24:43Z
last_updated: 2025-09-07T09:24:43Z
version: 1.0
author: Claude Code PM System
---

# 技术上下文

## 技术栈总览

### 后端技术栈
**运行时**: Python 3.9+
**Web 框架**: FastAPI (>=0.111.0)
**Web 服务器**: Uvicorn (>=0.30.0)
**数据库**: MongoDB (>=4.8.0 via PyMongo)
**数据处理**: Pandas (>=2.2.2)

### 前端技术栈
**核心**: Vanilla HTML5 + CSS3 + JavaScript (ES6+)
**Web 服务器**: Nginx (Alpine Linux)
**架构**: 单页应用 (SPA)
**构建**: 无构建过程，直接部署

### 容器化和部署
**容器**: Docker + Docker Compose
**基础镜像**: 
- 后端: Python 3.9+ Alpine
- 前端: Nginx Alpine
**编排**: Docker Compose v2+

## 核心依赖详细分析

### Python 后端依赖 (requirements.txt)

```
fastapi>=0.111.0          # 现代 Python Web 框架
uvicorn[standard]>=0.30.0 # ASGI 服务器
pymongo>=4.8.0            # MongoDB 官方驱动
pydantic>=2.6.0           # 数据验证和序列化
pandas>=2.2.2             # 数据分析和处理
openpyxl>=3.1.2          # Excel 文件读写
xlrd>=2.0.1              # Excel 文件读取 (老版本支持)
python-multipart>=0.0.9  # 文件上传支持
chardet>=5.0.0           # 字符编码检测
```

### 依赖选择理由

- **FastAPI**: 高性能，自动 API 文档，类型提示支持
- **Pandas**: 强大的数据透视和聚合功能
- **PyMongo**: 原生 MongoDB 支持，异步操作
- **Pydantic**: 数据验证，与 FastAPI 深度集成
- **OpenPyXL + XLRD**: 完整 Excel 文件格式支持

## 架构设计模式

### 后端架构模式

**模式**: 分层架构 + 依赖注入
- **API 层**: FastAPI 路由和中间件
- **业务逻辑层**: 数据处理和透视计算
- **数据访问层**: MongoDB 操作和连接管理
- **工具层**: 通用工具和辅助函数

**设计特点**:
- 单体应用，模块化组织
- 无状态服务设计
- RESTful API 设计
- 错误处理集中化

### 前端架构模式

**模式**: 事件驱动 + 模块化 JavaScript
- **视图层**: HTML 模板和 DOM 操作
- **逻辑层**: JavaScript 事件处理和状态管理
- **通信层**: Fetch API 与后端交互
- **配置层**: 动态配置注入

## 数据库设计

### MongoDB 集合结构

**数据集合**: 
- 用户上传的 CSV/Excel 数据
- 动态模式，支持嵌套文档

**偏好集合**:
```javascript
{
  _id: "user_id",
  preferences: {
    rows: ["field1", "field2"],
    columns: ["field3"],
    values: ["field4"],
    aggregation: "sum"
  }
}
```

### 数据处理流程

1. **文档扁平化**: 嵌套 JSON → 平面表结构
2. **数据透视**: 使用 Pandas pivot_table
3. **结果格式化**: DataFrame → JSON 响应

## 容器化架构

### Docker Compose 服务

```yaml
backend:
  - Python FastAPI 应用
  - 端口: 8000 (内部) → 7002 (主机)
  - 依赖: MongoDB (外部)

frontend:
  - Nginx 静态文件服务
  - 端口: 80 (内部) → 5163 (主机)
  - 依赖: backend 服务
```

### 网络和卷管理

**网络**: 默认 bridge 网络
**卷**: 无持久卷，配置通过环境变量
**配置**: .env 文件注入

## 开发工具和工作流

### 开发环境要求
- **Docker**: 20.10+
- **Docker Compose**: 2.0+
- **Python**: 3.9+ (本地开发可选)
- **MongoDB**: 4.0+ (外部服务)

### 开发命令
```bash
# 启动服务
docker-compose up -d

# 查看日志
docker-compose logs -f backend
docker-compose logs -f frontend

# 重新构建
docker-compose build --no-cache

# 停止服务
docker-compose down
```

## API 设计规范

### 端点设计
- **GET /collections**: 获取可用集合
- **POST /query**: 执行透视查询
- **POST /upload**: 文件上传
- **GET/POST /prefs/{user_id}**: 偏好管理

### 请求/响应格式
- **Content-Type**: application/json
- **错误响应**: 标准 HTTP 状态码 + 错误详情
- **CORS**: 开发环境允许所有源

## 性能考虑

### 后端性能
- **异步处理**: FastAPI + Uvicorn ASGI
- **内存优化**: Pandas 块处理大数据
- **连接池**: PyMongo 连接复用

### 前端性能  
- **静态资源**: Nginx 高效服务
- **无构建开销**: 直接部署 JavaScript
- **懒加载**: 按需数据获取

## 安全考虑

### 当前安全措施
- **CORS 配置**: 可配置允许源
- **输入验证**: Pydantic 模型验证
- **文件类型检查**: 限制上传文件格式
- **字符编码**: 自动检测和转换

### 生产安全建议
- 限制 CORS 到特定域名
- 添加认证和授权机制
- 实施速率限制
- 启用 HTTPS

## 监控和日志

### 当前日志
- **FastAPI**: 自动访问日志
- **Uvicorn**: 服务器日志
- **Docker**: 容器标准输出

### 扩展监控建议
- 结构化日志 (JSON 格式)
- 性能指标收集
- 错误追踪和告警
- 健康检查端点

## 技术债务和改进计划

### 当前技术债务
- **测试覆盖**: 缺少自动化测试
- **错误处理**: 部分边缘情况处理不完善
- **文档**: API 文档自动生成待完善
- **监控**: 缺少生产级监控

### 改进优先级
1. **高优先级**: 测试覆盖和 CI/CD
2. **中优先级**: 生产安全和监控
3. **低优先级**: 性能优化和功能增强