/**
 * 连接配置面板组件
 * Join Configuration Panel Component
 */

class JoinConfigPanel {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = {
      onJoinTypeChange: options.onJoinTypeChange || (() => {}),
      onConditionChange: options.onConditionChange || (() => {}),
      onJoinRemove: options.onJoinRemove || (() => {}),
      showAdvancedOptions: options.showAdvancedOptions !== false,
      enableConditionBuilder: options.enableConditionBuilder !== false,
      ...options
    };

    this.joins = [];
    this.selectedJoinId = null;
    this.availableTables = [];
    this.availableFields = new Map();

    this.init();
  }

  init() {
    this.render();
    this.setupEventListeners();
  }

  render() {
    this.container.className = 'join-config-panel';
    this.container.innerHTML = `
      <div class="join-config-header">
        <h3>连接配置</h3>
        <div class="join-actions">
          <button id="add-join-btn" class="primary small">+ 添加连接</button>
          <button id="validate-joins-btn" class="secondary small">验证连接</button>
        </div>
      </div>

      <div class="join-list-container">
        <div id="join-list" class="join-list">
          <!-- 连接列表将在这里动态生成 -->
        </div>
      </div>

      <div class="join-details-panel" id="join-details-panel" style="display: none;">
        <div class="join-details-header">
          <h4>连接详情</h4>
          <button id="close-join-details" class="secondary small">关闭</button>
        </div>
        
        <div class="join-details-content">
          <div class="join-basic-info">
            <div class="form-group">
              <label>连接名称:</label>
              <input type="text" id="join-name-input" placeholder="输入连接名称">
            </div>
            
            <div class="form-group">
              <label>连接类型:</label>
              <select id="join-type-select">
                <option value="INNER">INNER JOIN - 内连接</option>
                <option value="LEFT">LEFT JOIN - 左连接</option>
                <option value="RIGHT">RIGHT JOIN - 右连接</option>
                <option value="FULL">FULL JOIN - 全连接</option>
              </select>
            </div>
          </div>

          <div class="join-tables-info">
            <div class="table-pair">
              <div class="table-info">
                <h5>左表</h5>
                <div id="left-table-info" class="table-details"></div>
              </div>
              <div class="join-operator">
                <span id="join-operator-display">JOIN</span>
              </div>
              <div class="table-info">
                <h5>右表</h5>
                <div id="right-table-info" class="table-details"></div>
              </div>
            </div>
          </div>

          <div class="join-conditions">
            <div class="conditions-header">
              <h5>连接条件</h5>
              <button id="add-condition-btn" class="secondary small">+ 添加条件</button>
            </div>
            <div id="conditions-list" class="conditions-list">
              <!-- 连接条件将在这里动态生成 -->
            </div>
          </div>

          <div class="join-actions">
            <button id="save-join-btn" class="primary">保存连接</button>
            <button id="delete-join-btn" class="danger">删除连接</button>
          </div>
        </div>
      </div>

      <div class="join-validation-results" id="validation-results" style="display: none;">
        <div class="validation-header">
          <h4>验证结果</h4>
          <button id="close-validation" class="secondary small">关闭</button>
        </div>
        <div id="validation-content" class="validation-content">
          <!-- 验证结果将在这里显示 -->
        </div>
      </div>
    `;

    this.setupEventListeners();
  }

  setupEventListeners() {
    // 添加连接按钮
    this.container.querySelector('#add-join-btn').addEventListener('click', () => {
      this.createNewJoin();
    });

    // 验证连接按钮
    this.container.querySelector('#validate-joins-btn').addEventListener('click', () => {
      this.validateAllJoins();
    });

    // 关闭详情面板
    this.container.querySelector('#close-join-details').addEventListener('click', () => {
      this.hideJoinDetails();
    });

    // 添加条件按钮
    this.container.querySelector('#add-condition-btn').addEventListener('click', () => {
      this.addCondition();
    });

    // 保存连接按钮
    this.container.querySelector('#save-join-btn').addEventListener('click', () => {
      this.saveCurrentJoin();
    });

    // 删除连接按钮
    this.container.querySelector('#delete-join-btn').addEventListener('click', () => {
      this.deleteCurrentJoin();
    });

    // 连接类型变更
    this.container.querySelector('#join-type-select').addEventListener('change', (e) => {
      this.updateJoinOperatorDisplay(e.target.value);
      if (this.selectedJoinId) {
        this.options.onJoinTypeChange(this.selectedJoinId, e.target.value);
      }
    });

    // 关闭验证结果
    this.container.querySelector('#close-validation').addEventListener('click', () => {
      this.hideValidationResults();
    });
  }

  setJoins(joins) {
    this.joins = joins || [];
    this.renderJoinList();
  }

  setAvailableTables(tables) {
    this.availableTables = tables || [];
    this.buildFieldMap();
  }

  buildFieldMap() {
    this.availableFields.clear();
    this.availableTables.forEach(table => {
      if (table.fields) {
        this.availableFields.set(table.id, table.fields);
      }
    });
  }

  renderJoinList() {
    const joinList = this.container.querySelector('#join-list');
    
    if (this.joins.length === 0) {
      joinList.innerHTML = `
        <div class="no-joins-message">
          <div class="message-icon">🔗</div>
          <div class="message-text">暂无连接配置</div>
          <div class="message-hint">拖拽表到关系图或点击上方按钮添加连接</div>
        </div>
      `;
      return;
    }

    const joinsHtml = this.joins.map(join => {
      const leftTable = this.getTableInfo(join.leftTable);
      const rightTable = this.getTableInfo(join.rightTable);
      const conditionCount = join.conditions ? join.conditions.length : 0;
      const isValid = this.validateJoin(join);
      
      return `
        <div class="join-item ${this.selectedJoinId === join.id ? 'selected' : ''} ${!isValid ? 'invalid' : ''}"
             data-join-id="${join.id}"
             data-join-type="${join.joinType}">
          <div class="join-header">
            <div class="join-type-badge ${join.joinType.toLowerCase()}"
                 title="${this.getJoinTypeDescription(join.joinType)}">
              ${join.joinType}
            </div>
            <div class="join-titles">
              <div class="join-title">${leftTable.name} → ${rightTable.name}</div>
              <div class="join-subtitle">${conditionCount} 个条件</div>
            </div>
            <div class="join-actions">
              <button class="edit-join-btn" data-join-id="${join.id}" title="编辑">✏️</button>
              <button class="delete-join-btn" data-join-id="${join.id}" title="删除">🗑️</button>
            </div>
          </div>
          <div class="join-conditions-preview">
            ${this.renderConditionsPreview(join.conditions)}
          </div>
          ${!isValid ? '<div class="join-validation-error">⚠️ 配置有误</div>' : ''}
        </div>
      `;
    }).join('');

    joinList.innerHTML = joinsHtml;
    this.setupJoinItemListeners();
  }

  renderConditionsPreview(conditions) {
    if (!conditions || conditions.length === 0) {
      return '<div class="no-conditions">无连接条件</div>';
    }

    return conditions.slice(0, 2).map(condition => {
      return `<div class="condition-preview">
                ${condition.leftField} ${condition.operator} ${condition.rightField}
              </div>`;
    }).join('') + (conditions.length > 2 ? 
      `<div class="more-conditions">+${conditions.length - 2} 更多条件</div>` : '');
  }

  setupJoinItemListeners() {
    // 连接项点击事件
    this.container.querySelectorAll('.join-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (e.target.classList.contains('edit-join-btn') || 
            e.target.classList.contains('delete-join-btn')) {
          return;
        }
        
        const joinId = item.dataset.joinId;
        this.selectJoin(joinId);
      });
    });

    // 编辑按钮
    this.container.querySelectorAll('.edit-join-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const joinId = btn.dataset.joinId;
        this.selectJoin(joinId);
      });
    });

    // 删除按钮
    this.container.querySelectorAll('.delete-join-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const joinId = btn.dataset.joinId;
        this.confirmDeleteJoin(joinId);
      });
    });
  }

  selectJoin(joinId) {
    this.selectedJoinId = joinId;
    this.renderJoinList();
    this.showJoinDetails(joinId);
  }

  showJoinDetails(joinId) {
    const join = this.joins.find(j => j.id === joinId);
    if (!join) return;

    const panel = this.container.querySelector('#join-details-panel');
    panel.style.display = 'block';

    // 填充基本信息
    this.container.querySelector('#join-name-input').value = join.alias || '';
    this.container.querySelector('#join-type-select').value = join.joinType;
    this.updateJoinOperatorDisplay(join.joinType);

    // 显示表信息
    this.renderTableInfo('left', join.leftTable);
    this.renderTableInfo('right', join.rightTable);

    // 渲染连接条件
    this.renderConditions(join.conditions || []);
  }

  hideJoinDetails() {
    this.container.querySelector('#join-details-panel').style.display = 'none';
    this.selectedJoinId = null;
  }

  renderTableInfo(side, tableId) {
    const table = this.getTableInfo(tableId);
    const container = this.container.querySelector(`#${side}-table-info`);
    
    container.innerHTML = `
      <div class="table-name">📊 ${table.name}</div>
      <div class="table-stats">
        ${table.rowCount ? `📋 ${this.formatNumber(table.rowCount)} 行` : ''}
        ${table.fieldCount ? `🔤 ${table.fieldCount} 字段` : ''}
      </div>
    `;
  }

  renderConditions(conditions) {
    const container = this.container.querySelector('#conditions-list');
    
    if (conditions.length === 0) {
      container.innerHTML = '<div class="no-conditions">暂无连接条件</div>';
      return;
    }

    const conditionsHtml = conditions.map((condition, index) => {
      return `
        <div class="condition-item" data-condition-id="${condition.id}">
          <div class="condition-index">${index + 1}.</div>
          <div class="condition-fields">
            <select class="left-table-select" data-condition-id="${condition.id}">
              ${this.renderTableOptions(condition.leftTable)}
            </select>
            <select class="left-field-select" data-condition-id="${condition.id}">
              ${this.renderFieldOptions(condition.leftTable, condition.leftField)}
            </select>
            <select class="operator-select" data-condition-id="${condition.id}">
              ${this.renderOperatorOptions(condition.operator)}
            </select>
            <select class="right-table-select" data-condition-id="${condition.id}">
              ${this.renderTableOptions(condition.rightTable)}
            </select>
            <select class="right-field-select" data-condition-id="${condition.id}">
              ${this.renderFieldOptions(condition.rightTable, condition.rightField)}
            </select>
          </div>
          <div class="condition-actions">
            <button class="remove-condition-btn" data-condition-id="${condition.id}" title="删除条件">🗑️</button>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = conditionsHtml;
    this.setupConditionListeners();
  }

  renderTableOptions(selectedTableId) {
    return this.availableTables.map(table => {
      const selected = table.id === selectedTableId ? 'selected' : '';
      return `<option value="${table.id}" ${selected}>${table.name}</option>`;
    }).join('');
  }

  renderFieldOptions(tableId, selectedField) {
    const fields = this.availableFields.get(tableId) || [];
    return fields.map(field => {
      const selected = field.name === selectedField ? 'selected' : '';
      return `<option value="${field.name}" ${selected}>${field.name} (${field.type})</option>`;
    }).join('');
  }

  renderOperatorOptions(selectedOperator) {
    const operators = [
      { value: '=', text: '等于 (=)' },
      { value: '!=', text: '不等于 (!=)' },
      { value: '>', text: '大于 (>)' },
      { value: '<', text: '小于 (<)' },
      { value: '>=', text: '大于等于 (>=)' },
      { value: '<=', text: '小于等于 (<=)' },
      { value: 'LIKE', text: '模糊匹配 (LIKE)' }
    ];

    return operators.map(op => {
      const selected = op.value === selectedOperator ? 'selected' : '';
      return `<option value="${op.value}" ${selected}>${op.text}</option>`;
    }).join('');
  }

  setupConditionListeners() {
    // 条件字段变更监听
    this.container.querySelectorAll('.left-table-select, .left-field-select, .operator-select, .right-table-select, .right-field-select').forEach(select => {
      select.addEventListener('change', (e) => {
        const conditionId = e.target.dataset.conditionId;
        this.updateCondition(conditionId);
      });
    });

    // 删除条件按钮
    this.container.querySelectorAll('.remove-condition-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const conditionId = btn.dataset.conditionId;
        this.removeCondition(conditionId);
      });
    });
  }

  createNewJoin() {
    if (this.availableTables.length < 2) {
      alert('需要至少两个表才能创建连接');
      return;
    }

    const newJoin = {
      id: `join_${Date.now()}`,
      leftTable: this.availableTables[0].id,
      rightTable: this.availableTables[1].id,
      joinType: 'INNER',
      conditions: [],
      alias: ''
    };

    this.joins.push(newJoin);
    this.renderJoinList();
    this.selectJoin(newJoin.id);
  }

  addCondition() {
    if (!this.selectedJoinId) return;

    const join = this.joins.find(j => j.id === this.selectedJoinId);
    if (!join) return;

    const newCondition = {
      id: `condition_${Date.now()}`,
      leftTable: join.leftTable,
      leftField: '',
      rightTable: join.rightTable,
      rightField: '',
      operator: '='
    };

    join.conditions.push(newCondition);
    this.renderConditions(join.conditions);
    this.renderJoinList();
  }

  updateCondition(conditionId) {
    if (!this.selectedJoinId) return;

    const join = this.joins.find(j => j.id === this.selectedJoinId);
    if (!join) return;

    const condition = join.conditions.find(c => c.id === conditionId);
    if (!condition) return;

    const conditionElement = this.container.querySelector(`[data-condition-id="${conditionId}"]`);
    
    condition.leftTable = conditionElement.querySelector('.left-table-select').value;
    condition.leftField = conditionElement.querySelector('.left-field-select').value;
    condition.operator = conditionElement.querySelector('.operator-select').value;
    condition.rightTable = conditionElement.querySelector('.right-table-select').value;
    condition.rightField = conditionElement.querySelector('.right-field-select').value;

    this.options.onConditionChange(this.selectedJoinId, conditionId, condition);
    this.renderJoinList();
  }

  removeCondition(conditionId) {
    if (!this.selectedJoinId) return;

    const join = this.joins.find(j => j.id === this.selectedJoinId);
    if (!join) return;

    join.conditions = join.conditions.filter(c => c.id !== conditionId);
    this.renderConditions(join.conditions);
    this.renderJoinList();
  }

  saveCurrentJoin() {
    if (!this.selectedJoinId) return;

    const join = this.joins.find(j => j.id === this.selectedJoinId);
    if (!join) return;

    join.alias = this.container.querySelector('#join-name-input').value;
    join.joinType = this.container.querySelector('#join-type-select').value;

    this.renderJoinList();
    this.hideJoinDetails();
  }

  deleteCurrentJoin() {
    if (!this.selectedJoinId) return;

    if (confirm('确定要删除这个连接吗？')) {
      this.joins = this.joins.filter(j => j.id !== this.selectedJoinId);
      this.options.onJoinRemove(this.selectedJoinId);
      this.renderJoinList();
      this.hideJoinDetails();
    }
  }

  confirmDeleteJoin(joinId) {
    if (confirm('确定要删除这个连接吗？')) {
      this.joins = this.joins.filter(j => j.id !== joinId);
      this.options.onJoinRemove(joinId);
      this.renderJoinList();
    }
  }

  updateJoinOperatorDisplay(joinType) {
    const operatorDisplay = this.container.querySelector('#join-operator-display');
    const operatorText = {
      'INNER': 'INNER JOIN',
      'LEFT': 'LEFT JOIN',
      'RIGHT': 'RIGHT JOIN',
      'FULL': 'FULL JOIN'
    };
    operatorDisplay.textContent = operatorText[joinType] || 'JOIN';
  }

  validateAllJoins() {
    const results = this.joins.map(join => ({
      joinId: join.id,
      joinName: `${this.getTableInfo(join.leftTable).name} → ${this.getTableInfo(join.rightTable).name}`,
      isValid: this.validateJoin(join),
      errors: this.getJoinErrors(join)
    }));

    this.showValidationResults(results);
  }

  validateJoin(join) {
    if (!join.conditions || join.conditions.length === 0) {
      return false;
    }

    return join.conditions.every(condition => {
      return condition.leftField && condition.rightField && condition.operator;
    });
  }

  getJoinErrors(join) {
    const errors = [];

    if (!join.conditions || join.conditions.length === 0) {
      errors.push('连接缺少条件');
    } else {
      join.conditions.forEach((condition, index) => {
        if (!condition.leftField) {
          errors.push(`条件 ${index + 1}: 缺少左字段`);
        }
        if (!condition.rightField) {
          errors.push(`条件 ${index + 1}: 缺少右字段`);
        }
        if (!condition.operator) {
          errors.push(`条件 ${index + 1}: 缺少操作符`);
        }
      });
    }

    return errors;
  }

  showValidationResults(results) {
    const panel = this.container.querySelector('#validation-results');
    const content = this.container.querySelector('#validation-content');
    
    panel.style.display = 'block';

    const resultsHtml = results.map(result => {
      const statusIcon = result.isValid ? '✅' : '❌';
      const statusClass = result.isValid ? 'validation-pass' : 'validation-fail';
      
      return `
        <div class="validation-item ${statusClass}">
          <div class="validation-header">
            <span class="validation-icon">${statusIcon}</span>
            <span class="validation-title">${result.joinName}</span>
          </div>
          ${!result.isValid ? `
            <div class="validation-errors">
              ${result.errors.map(error => `<div class="error-item">• ${error}</div>`).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    content.innerHTML = resultsHtml;
  }

  hideValidationResults() {
    this.container.querySelector('#validation-results').style.display = 'none';
  }

  getTableInfo(tableId) {
    const table = this.availableTables.find(t => t.id === tableId);
    if (table) {
      return {
        id: table.id,
        name: table.name || table.id,
        rowCount: table.rowCount,
        fieldCount: table.fields ? table.fields.length : 0
      };
    }
    
    return {
      id: tableId,
      name: tableId,
      rowCount: 0,
      fieldCount: 0
    };
  }

  formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  }

  getJoinTypeDescription(joinType) {
    const descriptions = {
      'INNER': '内连接：只返回两个表中匹配的记录',
      'LEFT': '左连接：返回左表所有记录，右表匹配的记录',
      'RIGHT': '右连接：返回右表所有记录，左表匹配的记录',
      'FULL': '全连接：返回两个表所有记录'
    };
    return descriptions[joinType] || joinType;
  }

  // 公共API
  refresh() {
    this.renderJoinList();
  }

  destroy() {
    this.container.innerHTML = '';
  }
}

// 导出组件
window.JoinConfigPanel = JoinConfigPanel;