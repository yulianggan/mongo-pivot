/**
 * 连接预览服务
 * Join Preview Service
 */

class JoinPreviewService {
  constructor(options = {}) {
    this.options = {
      apiBase: options.apiBase || '',
      timeout: options.timeout || 30000,
      maxPreviewRows: options.maxPreviewRows || 100,
      enableCache: options.enableCache !== false,
      cacheTimeout: options.cacheTimeout || 300000, // 5分钟
      ...options
    };

    this.cache = new Map();
    this.activeRequests = new Map();
  }

  /**
   * 生成预览结果
   */
  async preview(config) {
    const { tables, joins, limit = this.options.maxPreviewRows } = config;
    
    const cacheKey = this.generateCacheKey(tables, joins, limit);
    
    // 检查缓存
    if (this.options.enableCache) {
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        return cached;
      }
    }

    // 检查是否有正在进行的相同请求
    if (this.activeRequests.has(cacheKey)) {
      return await this.activeRequests.get(cacheKey);
    }

    // 创建新的预览请求
    const previewPromise = this.executePreview(tables, joins, limit);
    this.activeRequests.set(cacheKey, previewPromise);

    try {
      const result = await previewPromise;
      
      // 缓存结果
      if (this.options.enableCache) {
        this.setCache(cacheKey, result);
      }
      
      return result;
    } finally {
      this.activeRequests.delete(cacheKey);
    }
  }

  /**
   * 执行预览查询
   */
  async executePreview(tables, joins, limit) {
    const startTime = Date.now();
    
    try {
      // 构建预览查询配置
      const previewConfig = this.buildPreviewConfig(tables, joins, limit);
      
      // 发送预览请求
      const response = await this.sendPreviewRequest(previewConfig);
      
      const executionTime = Date.now() - startTime;
      
      // 处理响应数据
      const processedResult = this.processPreviewResponse(response, executionTime);
      
      return processedResult;
      
    } catch (error) {
      console.error('预览查询失败:', error);
      
      // 返回错误结果
      return {
        columns: [],
        rows: [],
        rowCount: 0,
        sampleSize: 0,
        executionTime: Date.now() - startTime,
        errors: [error.message || '预览查询失败']
      };
    }
  }

  /**
   * 构建预览查询配置
   */
  buildPreviewConfig(tables, joins, limit) {
    const config = {
      tables: tables.map(table => ({
        id: table.id,
        name: table.name,
        collection: table.collection
      })),
      joins: joins.map(join => ({
        id: join.id,
        leftTable: join.leftTable,
        rightTable: join.rightTable,
        joinType: join.joinType,
        conditions: join.conditions.map(condition => ({
          leftTable: condition.leftTable,
          leftField: condition.leftField,
          rightTable: condition.rightTable,
          rightField: condition.rightField,
          operator: condition.operator
        }))
      })),
      options: {
        limit: limit,
        includeRowCount: true,
        includeColumnStats: true,
        timeout: this.options.timeout
      }
    };

    return config;
  }

  /**
   * 发送预览请求
   */
  async sendPreviewRequest(config) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.options.timeout);

    try {
      const response = await fetch(`${this.options.apiBase}/api/joins/preview`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      return await response.json();
      
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error.name === 'AbortError') {
        throw new Error('预览请求超时');
      }
      
      throw error;
    }
  }

  /**
   * 处理预览响应
   */
  processPreviewResponse(response, executionTime) {
    if (!response || response.error) {
      return {
        columns: [],
        rows: [],
        rowCount: 0,
        sampleSize: 0,
        executionTime,
        errors: [response?.error || '未知错误']
      };
    }

    // 标准化响应格式
    const columns = this.normalizeColumns(response.columns || []);
    const rows = this.normalizeRows(response.rows || []);
    
    return {
      columns,
      rows,
      rowCount: response.rowCount || rows.length,
      sampleSize: rows.length,
      executionTime,
      errors: response.errors || []
    };
  }

  /**
   * 标准化列信息
   */
  normalizeColumns(columns) {
    if (!Array.isArray(columns)) return [];
    
    return columns.map(col => ({
      name: col.name || 'Unknown',
      type: col.type || 'string',
      tableId: col.tableId || '',
      fieldName: col.fieldName || col.name || 'Unknown',
      nullable: col.nullable !== false,
      ...col
    }));
  }

  /**
   * 标准化行数据
   */
  normalizeRows(rows) {
    if (!Array.isArray(rows)) return [];
    
    return rows.slice(0, this.options.maxPreviewRows);
  }

  /**
   * 生成缓存键
   */
  generateCacheKey(tables, joins, limit) {
    const tablesStr = JSON.stringify(tables.map(t => t.id).sort());
    const joinsStr = JSON.stringify(joins.map(j => ({
      left: j.leftTable,
      right: j.rightTable,
      type: j.joinType,
      conditions: j.conditions?.length || 0
    })).sort());
    
    return `${tablesStr}|${joinsStr}|${limit}`;
  }

  /**
   * 从缓存获取数据
   */
  getFromCache(key) {
    if (!this.cache.has(key)) return null;
    
    const cached = this.cache.get(key);
    const now = Date.now();
    
    // 检查缓存是否过期
    if (now - cached.timestamp > this.options.cacheTimeout) {
      this.cache.delete(key);
      return null;
    }
    
    return cached.data;
  }

  /**
   * 设置缓存
   */
  setCache(key, data) {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
    
    // 限制缓存大小
    if (this.cache.size > 50) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
  }

  /**
   * 清除缓存
   */
  clearCache() {
    this.cache.clear();
  }

  /**
   * 获取预览统计信息
   */
  getPreviewStats(previewData) {
    if (!previewData || !previewData.columns || !previewData.rows) {
      return null;
    }

    const stats = {
      totalRows: previewData.rowCount || 0,
      previewRows: previewData.rows.length,
      columns: previewData.columns.length,
      executionTime: previewData.executionTime || 0,
      dataQuality: {
        completeness: 0,
        uniqueness: 0
      }
    };

    // 计算数据质量指标
    if (previewData.rows.length > 0) {
      const qualityMetrics = this.calculateDataQuality(previewData);
      stats.dataQuality = qualityMetrics;
    }

    return stats;
  }

  /**
   * 计算数据质量指标
   */
  calculateDataQuality(previewData) {
    const { columns, rows } = previewData;
    
    // 计算完整性（非空值比例）
    let totalCells = 0;
    let nullCells = 0;
    
    rows.forEach(row => {
      row.forEach((cell, index) => {
        totalCells++;
        if (cell === null || cell === undefined || cell === '') {
          nullCells++;
        }
      });
    });
    
    const completeness = totalCells > 0 ? ((totalCells - nullCells) / totalCells) * 100 : 0;
    
    // 计算唯一性（基于第一列）
    let uniqueness = 0;
    if (columns.length > 0 && rows.length > 0) {
      const firstColumnValues = rows.map(row => row[0]);
      const uniqueValues = new Set(firstColumnValues);
      uniqueness = (uniqueValues.size / rows.length) * 100;
    }
    
    return {
      completeness: Math.round(completeness * 100) / 100,
      uniqueness: Math.round(uniqueness * 100) / 100
    };
  }

  /**
   * 生成预览报告
   */
  generatePreviewReport(previewData) {
    const stats = this.getPreviewStats(previewData);
    
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalRows: stats?.totalRows || 0,
        previewRows: stats?.previewRows || 0,
        columns: stats?.columns || 0,
        executionTime: stats?.executionTime || 0
      },
      dataQuality: stats?.dataQuality || {
        completeness: 0,
        uniqueness: 0
      },
      columns: previewData.columns?.map(col => ({
        name: col.name,
        type: col.type,
        nullable: col.nullable
      })) || [],
      errors: previewData.errors || []
    };

    return report;
  }

  /**
   * 验证预览配置
   */
  validatePreviewConfig(config) {
    const errors = [];

    if (!config.tables || !Array.isArray(config.tables) || config.tables.length === 0) {
      errors.push('必须提供至少一个表');
    }

    if (!config.joins || !Array.isArray(config.joins)) {
      errors.push('连接配置必须是数组');
    }

    if (config.limit && (config.limit <= 0 || config.limit > 10000)) {
      errors.push('预览行数必须在1-10000之间');
    }

    // 验证表结构
    config.tables.forEach((table, index) => {
      if (!table.id || !table.name) {
        errors.push(`表 ${index + 1} 缺少必需的id或name字段`);
      }
    });

    // 验证连接配置
    if (config.joins) {
      config.joins.forEach((join, index) => {
        if (!join.leftTable || !join.rightTable) {
          errors.push(`连接 ${index + 1} 缺少leftTable或rightTable`);
        }
        
        if (!join.joinType || !['INNER', 'LEFT', 'RIGHT', 'FULL'].includes(join.joinType)) {
          errors.push(`连接 ${index + 1} 无效的joinType`);
        }
      });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 批量预览（用于比较不同连接配置）
   */
  async batchPreview(configs) {
    const results = [];
    
    for (const config of configs) {
      try {
        const result = await this.preview(config);
        results.push({
          config,
          result,
          success: true
        });
      } catch (error) {
        results.push({
          config,
          error: error.message,
          success: false
        });
      }
    }
    
    return results;
  }

  /**
   * 取消预览请求
   */
  cancelPreview(cacheKey) {
    if (this.activeRequests.has(cacheKey)) {
      // 注意：这里不能直接取消fetch请求，但可以从活跃请求列表中移除
      this.activeRequests.delete(cacheKey);
    }
  }

  /**
   * 取消所有预览请求
   */
  cancelAllPreviews() {
    this.activeRequests.clear();
  }

  /**
   * 公共API
   */
  async previewJoins(tables, joins, limit = this.options.maxPreviewRows) {
    return await this.preview({ tables, joins, limit });
  }

  getPreviewReport(previewData) {
    return this.generatePreviewReport(previewData);
  }

  validateConfig(config) {
    return this.validatePreviewConfig(config);
  }

  destroy() {
    this.clearCache();
    this.cancelAllPreviews();
  }
}

// 导出服务
window.JoinPreviewService = JoinPreviewService;