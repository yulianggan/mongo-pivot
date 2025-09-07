/**
 * 连接验证服务
 * Join Validation Service
 */

class JoinValidationService {
  constructor(options = {}) {
    this.options = {
      apiBase: options.apiBase || '',
      timeout: options.timeout || 30000,
      ...options
    };
  }

  /**
   * 验证连接配置
   */
  async validate(config) {
    const { tables, joins } = config;
    
    const validationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      suggestions: []
    };

    try {
      // 基础验证
      this.validateBasicStructure(tables, joins, validationResult);
      
      // 表结构验证
      await this.validateTableStructure(tables, joins, validationResult);
      
      // 连接条件验证
      this.validateJoinConditions(tables, joins, validationResult);
      
      // 循环引用验证
      this.validateCircularReferences(tables, joins, validationResult);
      
      // 性能优化建议
      this.validatePerformance(tables, joins, validationResult);
      
      // 更新总体有效性
      validationResult.isValid = validationResult.errors.length === 0;
      
      return validationResult;
    } catch (error) {
      console.error('连接验证失败:', error);
      validationResult.errors.push({
        type: 'VALIDATION_ERROR',
        message: `验证过程出错: ${error.message}`
      });
      validationResult.isValid = false;
      return validationResult;
    }
  }

  /**
   * 基础结构验证
   */
  validateBasicStructure(tables, joins, result) {
    if (!tables || tables.length === 0) {
      result.errors.push({
        type: 'MISSING_TABLE',
        message: '未选择任何数据表'
      });
    }

    if (!joins || joins.length === 0) {
      result.warnings.push({
        type: 'NO_JOINS',
        message: '未配置任何表连接，将返回笛卡尔积',
        severity: 'medium'
      });
    }

    // 验证表ID唯一性
    const tableIds = new Set();
    tables.forEach(table => {
      if (tableIds.has(table.id)) {
        result.errors.push({
          type: 'DUPLICATE_TABLE_ID',
          message: `表ID重复: ${table.id}`,
          tableId: table.id
        });
      }
      tableIds.add(table.id);
    });

    // 验证连接完整性
    joins.forEach((join, index) => {
      if (!join.id) {
        result.errors.push({
          type: 'INVALID_JOIN',
          message: `连接 ${index + 1} 缺少ID`,
          joinId: join.id
        });
      }

      if (!join.leftTable || !join.rightTable) {
        result.errors.push({
          type: 'INVALID_JOIN',
          message: `连接 ${join.id} 缺少左表或右表`,
          joinId: join.id
        });
      }

      if (!join.conditions || join.conditions.length === 0) {
        result.warnings.push({
          type: 'NO_JOIN_CONDITIONS',
          message: `连接 ${join.id} 缺少连接条件，可能导致结果不准确`,
          joinId: join.id,
          severity: 'high'
        });
      }
    });
  }

  /**
   * 表结构验证
   */
  async validateTableStructure(tables, joins, result) {
    // 验证所有连接引用的表都存在
    const tableIds = new Set(tables.map(t => t.id));
    
    joins.forEach(join => {
      if (join.leftTable && !tableIds.has(join.leftTable)) {
        result.errors.push({
          type: 'MISSING_TABLE',
          message: `连接引用了不存在的左表: ${join.leftTable}`,
          joinId: join.id,
          tableId: join.leftTable
        });
      }

      if (join.rightTable && !tableIds.has(join.rightTable)) {
        result.errors.push({
          type: 'MISSING_TABLE',
          message: `连接引用了不存在的右表: ${join.rightTable}`,
          joinId: join.id,
          tableId: join.rightTable
        });
      }
    });

    // 验证字段存在性
    const fieldMap = new Map();
    tables.forEach(table => {
      if (table.fields) {
        const fieldNames = new Set(table.fields.map(f => f.name));
        fieldMap.set(table.id, fieldNames);
      }
    });

    joins.forEach(join => {
      join.conditions.forEach(condition => {
        // 验证左字段
        if (condition.leftTable && condition.leftField) {
          const leftFields = fieldMap.get(condition.leftTable);
          if (leftFields && !leftFields.has(condition.leftField)) {
            result.errors.push({
              type: 'MISSING_FIELD',
              message: `左表 ${condition.leftTable} 中不存在字段: ${condition.leftField}`,
              joinId: join.id,
              tableId: condition.leftTable,
              fieldName: condition.leftField
            });
          }
        }

        // 验证右字段
        if (condition.rightTable && condition.rightField) {
          const rightFields = fieldMap.get(condition.rightTable);
          if (rightFields && !rightFields.has(condition.rightField)) {
            result.errors.push({
              type: 'MISSING_FIELD',
              message: `右表 ${condition.rightTable} 中不存在字段: ${condition.rightField}`,
              joinId: join.id,
              tableId: condition.rightTable,
              fieldName: condition.rightField
            });
          }
        }
      });
    });
  }

  /**
   * 连接条件验证
   */
  validateJoinConditions(tables, joins, result) {
    const tableMap = new Map(tables.map(t => [t.id, t]));

    joins.forEach(join => {
      join.conditions.forEach((condition, conditionIndex) => {
        // 验证操作符
        const validOperators = ['=', '!=', '>', '<', '>=', '<=', 'LIKE'];
        if (!validOperators.includes(condition.operator)) {
          result.errors.push({
            type: 'INVALID_OPERATOR',
            message: `连接条件 ${conditionIndex + 1} 使用了无效的操作符: ${condition.operator}`,
            joinId: join.id,
            conditionId: condition.id
          });
        }

        // 验证字段类型兼容性
        if (condition.leftTable && condition.leftField && 
            condition.rightTable && condition.rightField) {
          
          const leftTable = tableMap.get(condition.leftTable);
          const rightTable = tableMap.get(condition.rightTable);
          
          if (leftTable && rightTable) {
            const leftField = leftTable.fields?.find(f => f.name === condition.leftField);
            const rightField = rightTable.fields?.find(f => f.name === condition.rightField);
            
            if (leftField && rightField) {
              // 检查类型兼容性
              const typeCompatibility = this.checkTypeCompatibility(leftField.type, rightField.type);
              
              if (typeCompatibility === 'incompatible') {
                result.errors.push({
                  type: 'TYPE_MISMATCH',
                  message: `连接条件 ${conditionIndex + 1} 字段类型不匹配: ${leftField.type} vs ${rightField.type}`,
                  joinId: join.id,
                  conditionId: condition.id,
                  details: {
                    leftType: leftField.type,
                    rightType: rightField.type
                  }
                });
              } else if (typeCompatibility === 'warning') {
                result.warnings.push({
                  type: 'TYPE_WARNING',
                  message: `连接条件 ${conditionIndex + 1} 字段类型可能不兼容: ${leftField.type} vs ${rightField.type}`,
                  joinId: join.id,
                  conditionId: condition.id,
                  severity: 'medium'
                });
              }
            }
          }
        }
      });
    });
  }

  /**
   * 检查类型兼容性
   */
  checkTypeCompatibility(leftType, rightType) {
    // 完全兼容的类型
    const compatibleTypes = [
      ['string', 'string'],
      ['number', 'number'],
      ['date', 'date'],
      ['boolean', 'boolean']
    ];

    // 警告级别的类型（可能需要转换）
    const warningTypes = [
      ['string', 'number'],
      ['number', 'string'],
      ['string', 'date'],
      ['date', 'string']
    ];

    // 检查完全兼容
    const isCompatible = compatibleTypes.some(pair => 
      (pair[0] === leftType && pair[1] === rightType)
    );

    if (isCompatible) return 'compatible';

    // 检查警告级别
    const isWarning = warningTypes.some(pair => 
      (pair[0] === leftType && pair[1] === rightType)
    );

    if (isWarning) return 'warning';

    // 其他情况视为不兼容
    return 'incompatible';
  }

  /**
   * 循环引用验证
   */
  validateCircularReferences(tables, joins, result) {
    // 构建图结构
    const graph = new Map();
    
    // 初始化图
    tables.forEach(table => {
      graph.set(table.id, new Set());
    });

    // 添加边（无向图）
    joins.forEach(join => {
      if (join.leftTable && join.rightTable) {
        graph.get(join.leftTable).add(join.rightTable);
        graph.get(join.rightTable).add(join.leftTable);
      }
    });

    // 检测循环
    const visited = new Set();
    const recursionStack = new Set();
    let hasCycle = false;

    const dfs = (node, parent) => {
      visited.add(node);
      recursionStack.add(node);

      const neighbors = graph.get(node);
      if (neighbors) {
        for (const neighbor of neighbors) {
          if (!visited.has(neighbor)) {
            if (dfs(neighbor, node)) {
              hasCycle = true;
            }
          } else if (recursionStack.has(neighbor) && neighbor !== parent) {
            // 发现循环
            hasCycle = true;
            result.warnings.push({
              type: 'CIRCULAR_REFERENCE',
              message: `检测到表之间的循环引用: ${node} ↔ ${neighbor}`,
              severity: 'medium'
            });
          }
        }
      }

      recursionStack.delete(node);
      return hasCycle;
    };

    // 从每个未访问的节点开始DFS
    tables.forEach(table => {
      if (!visited.has(table.id)) {
        dfs(table.id, null);
      }
    });

    if (hasCycle) {
      result.suggestions.push('考虑重新设计连接结构，避免循环引用');
    }
  }

  /**
   * 性能验证
   */
  validatePerformance(tables, joins, result) {
    // 检查大表连接
    joins.forEach(join => {
      const leftTable = tables.find(t => t.id === join.leftTable);
      const rightTable = tables.find(t => t.id === join.rightTable);
      
      if (leftTable && rightTable) {
        // 检查是否有大表（超过100万行）
        const isLargeJoin = (leftTable.rowCount > 1000000) || (rightTable.rowCount > 1000000);
        
        if (isLargeJoin) {
          result.warnings.push({
            type: 'LARGE_TABLE_JOIN',
            message: `连接涉及大表，可能影响性能: ${leftTable.name} (${leftTable.rowCount}行) ↔ ${rightTable.name} (${rightTable.rowCount}行)`,
            joinId: join.id,
            severity: 'high'
          });
        }

        // 检查是否有索引建议
        join.conditions.forEach(condition => {
          if (condition.leftField && condition.rightField) {
            const leftField = leftTable.fields?.find(f => f.name === condition.leftField);
            const rightField = rightTable.fields?.find(f => f.name === condition.rightField);
            
            if (leftField && rightField) {
              // 检查是否是高基数字段（适合做索引）
              const isHighCardinality = this.isHighCardinalityField(leftField) || 
                                      this.isHighCardinalityField(rightField);
              
              if (isHighCardinality) {
                result.suggestions.push(`考虑为连接字段 ${condition.leftField} 或 ${condition.rightField} 添加索引以提高性能`);
              }
            }
          }
        });
      }
    });

    // 检查连接复杂度
    if (joins.length > 5) {
      result.warnings.push({
        type: 'COMPLEX_JOIN',
        message: `连接数量较多 (${joins.length}个)，可能影响查询性能`,
        severity: 'medium'
      });
    }

    // 检查连接类型
    joins.forEach(join => {
      if (join.joinType === 'FULL') {
        result.warnings.push({
          type: 'FULL_JOIN_PERFORMANCE',
          message: `全连接 (${join.id}) 可能影响性能，考虑是否可以使用其他连接类型`,
          joinId: join.id,
          severity: 'medium'
        });
      }
    });
  }

  /**
   * 检查是否为高基数字段（适合做索引）
   */
  isHighCardinalityField(field) {
    // 简单启发式：主键、外键、唯一字段通常具有高基数
    return field.isPrimaryKey || field.isForeignKey || field.isUnique;
  }

  /**
   * 获取验证建议
   */
  getValidationSuggestions(result) {
    const suggestions = [...result.suggestions];

    // 基于错误和警告生成建议
    result.errors.forEach(error => {
      switch (error.type) {
        case 'TYPE_MISMATCH':
          suggestions.push(`考虑使用类型转换函数处理字段类型不匹配问题`);
          break;
        case 'MISSING_FIELD':
          suggestions.push(`检查表结构是否发生变化，或者字段名称是否正确`);
          break;
        case 'CIRCULAR_REFERENCE':
          suggestions.push(`重新设计连接结构，可能需要使用子查询或临时表`);
          break;
      }
    });

    result.warnings.forEach(warning => {
      switch (warning.type) {
        case 'LARGE_TABLE_JOIN':
          suggestions.push(`考虑对大表进行分区或使用增量查询策略`);
          break;
        case 'FULL_JOIN_PERFORMANCE':
          suggestions.push(`评估是否可以使用LEFT JOIN或UNION代替FULL JOIN`);
          break;
      }
    });

    return [...new Set(suggestions)]; // 去重
  }

  /**
   * 生成验证报告
   */
  generateValidationReport(result) {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        isValid: result.isValid,
        errorCount: result.errors.length,
        warningCount: result.warnings.length,
        suggestionCount: result.suggestions.length
      },
      details: {
        errors: result.errors,
        warnings: result.warnings,
        suggestions: this.getValidationSuggestions(result)
      }
    };

    return report;
  }

  /**
   * 公共API
   */
  async validateJoins(tables, joins) {
    return await this.validate({ tables, joins });
  }

  getValidationReport(result) {
    return this.generateValidationReport(result);
  }
}

// 导出服务
window.JoinValidationService = JoinValidationService;