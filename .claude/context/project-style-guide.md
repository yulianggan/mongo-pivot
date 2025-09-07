---
created: 2025-09-07T09:24:43Z
last_updated: 2025-09-07T09:24:43Z
version: 1.0
author: Claude Code PM System
---

# 项目编码规范

## 代码风格概览

本项目遵循简洁、一致、易读的编码原则，采用各语言的主流最佳实践，确保代码库的可维护性和团队协作效率。

## Python 后端编码规范

### 代码风格标准
**基础标准**: PEP 8 (Python Enhancement Proposal 8)
**行长度**: 最大 88 字符 (Black 格式化器标准)
**缩进**: 4 个空格，不使用制表符

### 命名约定

**模块和包名**: `lowercase_with_underscores`
```python
# 正确
import db_operations
from utils import data_processing

# 错误
import DbOperations
from Utils import dataProcessing
```

**函数和变量名**: `snake_case`
```python
# 正确
def flatten_document(doc):
    user_preferences = get_user_prefs()
    
# 错误
def flattenDocument(doc):
    userPreferences = getUserPrefs()
```

**类名**: `PascalCase`
```python
# 正确
class PivotQueryRequest:
    pass

class MongoConnection:
    pass

# 错误
class pivot_query_request:
    pass
```

**常量**: `UPPER_CASE_WITH_UNDERSCORES`
```python
# 正确
DEFAULT_AGGREGATION = "sum"
MAX_FILE_SIZE_MB = 100
ALLOWED_COLLECTIONS = ["users", "orders"]

# 错误
default_aggregation = "sum"
MaxFileSize = 100
```

### 函数和方法设计

**函数长度**: 单个函数不超过 50 行
**参数数量**: 最多 5 个参数，超过则考虑使用数据类
**返回值**: 明确的类型提示和文档说明

```python
# 正确的函数设计
def flatten_doc(doc: dict, parent_key: str = "", sep: str = ".") -> dict:
    """
    将嵌套字典扁平化为单层字典
    
    Args:
        doc: 要扁平化的字典
        parent_key: 父级键名前缀
        sep: 键名分隔符
        
    Returns:
        扁平化后的字典
    """
    items = []
    for key, value in doc.items():
        new_key = f"{parent_key}{sep}{key}" if parent_key else key
        if isinstance(value, dict):
            items.extend(flatten_doc(value, new_key, sep).items())
        else:
            items.append((new_key, value))
    return dict(items)
```

### 错误处理模式

**异常处理**: 具体异常类型，避免裸露的 `except:`
```python
# 正确
try:
    collection = db[collection_name]
    data = list(collection.find())
except ConnectionFailure as e:
    logger.error(f"MongoDB connection failed: {e}")
    raise HTTPException(status_code=503, detail="Database unavailable")
except Exception as e:
    logger.error(f"Unexpected error: {e}")
    raise HTTPException(status_code=500, detail="Internal server error")

# 错误
try:
    data = list(collection.find())
except:
    raise HTTPException(status_code=500, detail="Error occurred")
```

### 文档字符串标准

**格式**: Google 风格文档字符串
```python
def pivot_data(df: pd.DataFrame, config: PivotConfig) -> dict:
    """
    根据配置对数据执行透视操作
    
    Args:
        df: 源数据 DataFrame
        config: 透视配置对象，包含行、列、值字段设置
        
    Returns:
        包含透视结果的字典，格式为 {"data": [...], "columns": [...]}
        
    Raises:
        ValueError: 当配置参数无效时
        KeyError: 当指定的字段在数据中不存在时
        
    Example:
        >>> config = PivotConfig(rows=["category"], values=["amount"])
        >>> result = pivot_data(df, config)
        >>> print(result["columns"])
        ["category", "amount_sum"]
    """
```

## JavaScript 前端编码规范

### 代码风格标准
**基础标准**: Airbnb JavaScript Style Guide 的简化版本
**分号使用**: 必须使用分号
**引号**: 优先使用单引号，HTML 属性使用双引号

### 命名约定

**变量和函数**: `camelCase`
```javascript
// 正确
const pivotTableData = [];
function fetchCollectionData() {}

// 错误
const pivot_table_data = [];
function fetch_collection_data() {}
```

**常量**: `UPPER_SNAKE_CASE`
```javascript
// 正确
const API_BASE_URL = '/api';
const MAX_UPLOAD_SIZE = 100 * 1024 * 1024; // 100MB

// 错误
const apiBaseUrl = '/api';
const maxUploadSize = 100 * 1024 * 1024;
```

**DOM 元素选择器**: 带前缀的描述性名称
```javascript
// 正确
const $fieldsContainer = document.getElementById('fields-container');
const $uploadBtn = document.querySelector('.upload-btn');

// 错误
const container = document.getElementById('fields-container');
const btn = document.querySelector('.upload-btn');
```

### 函数设计原则

**函数长度**: 单个函数不超过 30 行
**职责单一**: 每个函数只做一件事
**纯函数优先**: 尽量避免副作用

```javascript
// 正确的函数设计
function formatPivotTableData(data, columns) {
    if (!data || !Array.isArray(data)) {
        return { rows: [], headers: [] };
    }
    
    const headers = columns.map(col => col.name || col);
    const rows = data.map(row => 
        headers.map(header => row[header] || '')
    );
    
    return { rows, headers };
}

// 处理 DOM 操作的函数
function updatePivotTable(tableData) {
    const $table = document.getElementById('pivot-results');
    if (!$table) return;
    
    $table.innerHTML = renderTableHTML(tableData);
}
```

### 事件处理模式

**事件委托**: 使用事件委托处理动态元素
**防抖**: 对频繁触发的事件进行防抖处理

```javascript
// 事件委托模式
document.addEventListener('click', function(event) {
    if (event.target.classList.contains('field-tag')) {
        handleFieldClick(event.target);
    }
});

// 防抖函数
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func.apply(this, args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// 使用防抖
const debouncedSearch = debounce(performSearch, 300);
```

### 错误处理

**Promise 处理**: 使用 async/await 模式
```javascript
// 正确
async function loadCollections() {
    try {
        const response = await fetch('/api/collections');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Failed to load collections:', error);
        showErrorMessage('无法加载集合列表，请稍后重试');
        return [];
    }
}

// 错误
function loadCollections() {
    return fetch('/api/collections')
        .then(response => response.json())
        .catch(error => console.log(error));
}
```

## HTML/CSS 编码规范

### HTML 规范

**文档类型**: 使用 HTML5 文档类型声明
**语义化标签**: 优先使用语义化 HTML5 标签
**属性顺序**: class, id, data-*, src/href/type, title/alt

```html
<!-- 正确 -->
<section class="pivot-config" id="config-panel" data-section="main">
    <h2 class="section-title">字段配置</h2>
    <div class="field-groups">
        <div class="field-group" data-type="rows">
            <label class="group-label">行字段</label>
            <div class="field-drop-zone" data-accepts="field"></div>
        </div>
    </div>
</section>

<!-- 错误 -->
<div id="config-panel" class="pivot-config">
    <div class="section-title">字段配置</div>
    <div class="field-groups">
        <div data-type="rows" class="field-group">
            <div class="group-label">行字段</div>
        </div>
    </div>
</div>
```

### CSS 规范

**方法论**: BEM (Block Element Modifier) 命名方法
**单位**: 优先使用 rem 和 em，避免固定像素值
**颜色**: 使用 CSS 自定义属性定义色彩系统

```css
/* 正确的 BEM 命名 */
.pivot-table {
    /* Block */
}

.pivot-table__header {
    /* Element */
}

.pivot-table__header--sortable {
    /* Modifier */
}

.pivot-table__cell {
    padding: 0.5rem 1rem;
    border: 1px solid var(--color-border);
}

.pivot-table__cell--numeric {
    text-align: right;
    font-variant-numeric: tabular-nums;
}

/* CSS 自定义属性 */
:root {
    --color-primary: #007bff;
    --color-secondary: #6c757d;
    --color-success: #28a745;
    --color-danger: #dc3545;
    --color-warning: #ffc107;
    
    --font-size-base: 1rem;
    --font-size-large: 1.25rem;
    --font-size-small: 0.875rem;
    
    --spacing-xs: 0.25rem;
    --spacing-sm: 0.5rem;
    --spacing-md: 1rem;
    --spacing-lg: 1.5rem;
    --spacing-xl: 3rem;
}
```

## 配置文件规范

### Docker 配置

**镜像标签**: 使用具体版本号，避免 `latest` 标签
**环境变量**: 使用清晰的变量名和默认值
**资源限制**: 为容器设置合理的资源限制

```yaml
# docker-compose.yml
services:
  backend:
    build: ./backend
    container_name: pivot-backend-${CONTAINER_SUFFIX:-dev}
    environment:
      - PORT=8000
      - MONGO_URI=${MONGO_URI}
      - MONGO_DB=${MONGO_DB}
      - ALLOWED_COLLECTIONS=${ALLOWED_COLLECTIONS}
    ports:
      - "${BACKEND_PORT:-7002}:8000"
    restart: unless-stopped
    deploy:
      resources:
        limits:
          memory: 512M
          cpus: '0.5'
        reservations:
          memory: 256M
          cpus: '0.25'
```

### 环境变量

**命名**: 使用大写字母和下划线
**分组**: 按功能分组，使用一致的前缀
**文档**: 在 .env.example 中提供注释

```bash
# .env.example

# 服务端口配置
BACKEND_PORT=7002
FRONTEND_PORT=5163

# MongoDB 配置
MONGO_URI=mongodb://localhost:27017
MONGO_DB=pivot_analysis
ALLOWED_COLLECTIONS=users,orders,products

# 应用配置
API_BASE=http://localhost:7002
PIVOT_PREFS_COLLECTION=user_preferences

# 可选配置
CONTAINER_SUFFIX=prod
LOG_LEVEL=INFO
```

## 文档编写规范

### README 和文档

**结构**: 使用一致的 Markdown 结构
**代码示例**: 提供完整、可运行的示例
**更新**: 保持文档与代码同步

```markdown
# MongoDB 数据透视分析工具

## 快速开始

### 环境要求
- Docker 20.10+
- Docker Compose 2.0+

### 安装步骤

1. 克隆仓库
\`\`\`bash
git clone https://github.com/username/mongo_pivot.git
cd mongo_pivot
\`\`\`

2. 配置环境
\`\`\`bash
cp .env.example .env
# 编辑 .env 文件，配置 MongoDB 连接
\`\`\`

3. 启动服务
\`\`\`bash
docker-compose up -d
\`\`\`
```

## Git 提交规范

### 提交消息格式

**格式**: `type(scope): description`
**类型**: feat, fix, docs, style, refactor, test, chore

```bash
# 正确的提交消息
feat(backend): add CSV file upload endpoint
fix(frontend): resolve drag and drop field positioning
docs(readme): update installation instructions
refactor(utils): optimize document flattening algorithm
test(api): add unit tests for pivot calculation
chore(docker): update Python base image to 3.11

# 错误的提交消息
added csv upload
fix bug
update readme
```

### 分支命名

**格式**: `type/short-description`
```bash
# 正确
feature/csv-upload-support
bugfix/pivot-calculation-error
hotfix/security-vulnerability
docs/api-documentation

# 错误
csv_upload
fix-bug
update
```

## 代码审查清单

### 功能审查
- [ ] 功能是否按需求实现
- [ ] 边界条件是否正确处理
- [ ] 错误处理是否完善
- [ ] 性能是否满足要求

### 代码质量
- [ ] 命名是否清晰和一致
- [ ] 代码是否遵循项目规范
- [ ] 是否有重复代码
- [ ] 注释是否恰当和准确

### 安全审查
- [ ] 输入验证是否充分
- [ ] 是否有潜在的安全漏洞
- [ ] 敏感信息是否正确处理
- [ ] 权限控制是否恰当

这些编码规范确保项目代码库保持高质量、易维护和团队协作友好的状态，随着项目的发展可以根据需要进行调整和完善。