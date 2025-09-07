/**
 * 过滤条件面板组件
 * Filter Panel Component
 */

class FilterPanel {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = {
      onFilterChange: options.onFilterChange || (() => {}),
      enableAdvancedFilters: options.enableAdvancedFilters !== false,
      enableFilterGroups: options.enableFilterGroups !== false,
      enableFilterTemplates: options.enableFilterTemplates !== false,
      maxFilters: options.maxFilters || 50,
      ...options
    };

    this.filters = [];
    this.availableTables = [];
    this.availableFields = new Map();
    this.filterGroups = [];
    this.selectedGroupId = null;

    this.init();
  }

  init() {
    this.render();
    this.setupEventListeners();
  }

  render() {
    this.container.className = 'filter-panel';
    this.container.innerHTML = `
      <div class="filter-panel-header">
        <h3>过滤条件</h3>
        <div class="filter-actions">
          <button id="add-filter-btn" class="primary small">+ 添加条件</button>
          <button id="add-filter-group" class="secondary small">+ 添加组</button>
          <button id="clear-all-filters" class="danger small">清除全部</button>
        </div>
      </div>

      <div class="filter-panel-toolbar">
        <div class="filter-templates-section">
          <select id="filter-template-select">
            <option value="">选择过滤模板...</option>
            <option value="recent-7days">最近7天</option>
            <option value="recent-30days">最近30天</option>
            <option value="non-null">非空值</option>
            <option value="unique-values">唯一值</option>
            <option value="numeric-range">数值范围</option>
          </select>
          <button id="apply-filter-template" class="secondary small">应用模板</button>
        </div>
        
        <div class="filter-logic-controls">
          <label class="logic-radio">
            <input type="radio" name="filter-logic" value="AND" checked> 全部满足 (AND)
          </label>
          <label class="logic-radio">
            <input type="radio" name="filter-logic" value="OR"> 任一满足 (OR)
          </label>
        </div>
      </div>

      <div class="filter-groups-section" id="filter-groups-section" style="display: none;">
        <div class="filter-groups-header">
          <h4>过滤组</h4>
        </div>
        <div id="filter-groups-list" class="filter-groups-list">
          <!-- 过滤组将在这里显示 -->
        </div>
      </div>

      <div class="filters-container" id="filters-container">
        <div class="no-filters-message" id="no-filters-message">
          <div class="message-icon">🔍</div>
          <div class="message-text">暂无过滤条件</div>
          <div class="message-hint">点击上方按钮添加过滤条件</div>
        </div>
        
        <div id="filters-list" class="filters-list" style="display: none;">
          <!-- 过滤条件将在这里动态生成 -->
        </div>
      </div>

      <div class="filter-preview-section" id="filter-preview-section" style="display: none;">
        <div class="filter-preview-header">
          <h4>过滤条件预览</h4>
          <button id="close-filter-preview" class="secondary small">关闭</button>
        </div>
        <div id="filter-preview-content" class="filter-preview-content">
          <!-- 过滤条件预览将在这里显示 -->
        </div>
      </div>

      <div class="filter-panel-footer">
        <div class="filter-stats">
          <span id="filter-count-text">条件数: 0</span>
          <span id="filter-estimate-text">预计影响: 待计算</span>
        </div>
        <div class="filter-actions">
          <button id="preview-filters-btn" class="secondary">预览条件</button>
          <button id="apply-filters-btn" class="primary">应用过滤</button>
        </div>
      </div>
    `;

    this.setupEventListeners();
  }

  setupEventListeners() {
    // 添加过滤条件
    this.container.querySelector('#add-filter-btn').addEventListener('click', () => {
      this.addFilter();
    });

    // 添加过滤组
    this.container.querySelector('#add-filter-group').addEventListener('click', () => {
      this.addFilterGroup();
    });

    // 清除所有过滤
    this.container.querySelector('#clear-all-filters').addEventListener('click', () => {
      this.clearAllFilters();
    });

    // 应用过滤模板
    this.container.querySelector('#apply-filter-template').addEventListener('click', () => {
      this.applyFilterTemplate();
    });

    // 过滤逻辑变更
    this.container.querySelectorAll('input[name="filter-logic"]').forEach(radio => {
      radio.addEventListener('change', () => {
        this.updateFilterLogic();
      });
    });

    // 预览过滤条件
    this.container.querySelector('#preview-filters-btn').addEventListener('click', () => {
      this.previewFilters();
    });

    // 应用过滤
    this.container.querySelector('#apply-filters-btn').addEventListener('click', () => {
      this.applyFilters();
    });

    // 关闭预览
    this.container.querySelector('#close-filter-preview').addEventListener('click', () => {
      this.hideFilterPreview();
    });
  }

  setTables(tables) {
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

  addFilter(filterData = null) {
    if (this.filters.length >= this.options.maxFilters) {
      alert(`最多支持 ${this.options.maxFilters} 个过滤条件`);
      return;
    }

    const newFilter = filterData || {
      id: `filter_${Date.now()}`,
      tableId: '',
      fieldName: '',
      operator: '=',
      value: '',
      logicalOperator: this.filters.length === 0 ? null : 'AND',
      groupId: this.selectedGroupId,
      isActive: true
    };

    this.filters.push(newFilter);
    this.renderFilters();
    this.updateStats();
  }

  addFilterGroup() {
    const newGroup = {
      id: `group_${Date.now()}`,
      name: `过滤组 ${this.filterGroups.length + 1}`,
      logic: 'AND',
      isActive: true
    };

    this.filterGroups.push(newGroup);
    this.renderFilterGroups();
    this.showFilterGroups();
  }

  renderFilters() {
    const container = this.container.querySelector('#filters-list');
    const noFiltersMsg = this.container.querySelector('#no-filters-message');

    if (this.filters.length === 0) {
      noFiltersMsg.style.display = 'block';
      container.style.display = 'none';
      return;
    }

    noFiltersMsg.style.display = 'none';
    container.style.display = 'block';

    const filtersHtml = this.filters.map((filter, index) => {
      const tableOptions = this.renderTableOptions(filter.tableId);
      const fieldOptions = filter.tableId ? this.renderFieldOptions(filter.tableId, filter.fieldName) : '<option value="">请先选择表</option>';
      const operatorOptions = this.renderOperatorOptions(filter.operator);
      const valueInput = this.renderValueInput(filter);

      return `
        <div class="filter-item ${!filter.isActive ? 'inactive' : ''} ${filter.groupId ? 'in-group' : ''}"
             data-filter-id="${filter.id}"
             data-group-id="${filter.groupId || ''}"">
          <div class="filter-header">
            <div class="filter-index">${index + 1}.</div>
            <div class="filter-toggle">
              <label class="switch">
                <input type="checkbox" ${filter.isActive ? 'checked' : ''} data-filter-id="${filter.id}">
                <span class="slider"></span>
              </label>
            </div>
            <div class="filter-actions">
              <button class="duplicate-filter-btn" data-filter-id="${filter.id}" title="复制">📋</button>
              <button class="remove-filter-btn" data-filter-id="${filter.id}" title="删除">🗑️</button>
            </div>
          </div>
          
          <div class="filter-content">
            <div class="filter-row">
              <select class="filter-table-select" data-filter-id="${filter.id}">
                <option value="">选择表...</option>
                ${tableOptions}
              </select>
              <select class="filter-field-select" data-filter-id="${filter.id}" ${!filter.tableId ? 'disabled' : ''}>
                <option value="">选择字段...</option>
                ${fieldOptions}
              </select>
              <select class="filter-operator-select" data-filter-id="${filter.id}">
                ${operatorOptions}
              </select>
            </div>
            
            <div class="filter-row">
              ${valueInput}
              ${index > 0 ? `
                <select class="logical-operator-select" data-filter-id="${filter.id}">
                  <option value="AND" ${filter.logicalOperator === 'AND' ? 'selected' : ''}>AND</option>
                  <option value="OR" ${filter.logicalOperator === 'OR' ? 'selected' : ''}>OR</option>
                </select>
              ` : ''}
            </div>
            
            ${filter.fieldName ? `
              <div class="filter-hint">
                ${this.getFilterHint(filter)}
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = filtersHtml;
    this.setupFilterItemListeners();
  }

  renderTableOptions(selectedTableId) {
    return this.availableTables.map(table => {
      const selected = table.id === selectedTableId ? 'selected' : '';
      return `<option value="${table.id}" ${selected}>${table.name || table.id}</option>`;
    }).join('');
  }

  renderFieldOptions(tableId, selectedFieldName) {
    const fields = this.availableFields.get(tableId) || [];
    return fields.map(field => {
      const selected = field.name === selectedFieldName ? 'selected' : '';
      return `<option value="${field.name}" ${selected}>${field.name} (${field.type})</option>`;
    }).join('');
  }

  renderOperatorOptions(selectedOperator) {
    const operators = [
      { value: '=', text: '等于' },
      { value: '!=', text: '不等于' },
      { value: '>', text: '大于' },
      { value: '<', text: '小于' },
      { value: '>=', text: '大于等于' },
      { value: '<=', text: '小于等于' },
      { value: 'LIKE', text: '包含' },
      { value: 'NOT_LIKE', text: '不包含' },
      { value: 'IN', text: '在列表中' },
      { value: 'NOT_IN', text: '不在列表中' },
      { value: 'IS_NULL', text: '为空' },
      { value: 'IS_NOT_NULL', text: '不为空' }
    ];

    return operators.map(op => {
      const selected = op.value === selectedOperator ? 'selected' : '';
      return `<option value="${op.value}" ${selected}>${op.text}</option>`;
    }).join('');
  }

  renderValueInput(filter) {
    const baseInput = `<input type="text" class="filter-value-input" data-filter-id="${filter.id}" value="${filter.value || ''}" placeholder="输入值...">`;
    
    // 根据操作符类型返回不同的输入控件
    if (['IS_NULL', 'IS_NOT_NULL'].includes(filter.operator)) {
      return '<span class="no-value-needed">无需输入值</span>';
    } else if (['IN', 'NOT_IN'].includes(filter.operator)) {
      return `<textarea class="filter-value-textarea" data-filter-id="${filter.id}" placeholder="输入多个值，用逗号分隔...">${filter.value || ''}</textarea>`;
    } else if (this.isDateField(filter.tableId, filter.fieldName)) {
      return `<input type="date" class="filter-value-input" data-filter-id="${filter.id}" value="${filter.value || ''}">`;
    } else if (this.isNumberField(filter.tableId, filter.fieldName)) {
      return `<input type="number" class="filter-value-input" data-filter-id="${filter.id}" value="${filter.value || ''}" step="any">`;
    } else if (this.isBooleanField(filter.tableId, filter.fieldName)) {
      return `
        <select class="filter-value-select" data-filter-id="${filter.id}">
          <option value="true" ${filter.value === 'true' ? 'selected' : ''}>是</option>
          <option value="false" ${filter.value === 'false' ? 'selected' : ''}>否</option>
        </select>
      `;
    }
    
    return baseInput;
  }

  isDateField(tableId, fieldName) {
    const field = this.getField(tableId, fieldName);
    return field && field.type === 'date';
  }

  isNumberField(tableId, fieldName) {
    const field = this.getField(tableId, fieldName);
    return field && field.type === 'number';
  }

  isBooleanField(tableId, fieldName) {
    const field = this.getField(tableId, fieldName);
    return field && field.type === 'boolean';
  }

  getField(tableId, fieldName) {
    const fields = this.availableFields.get(tableId) || [];
    return fields.find(f => f.name === fieldName);
  }

  getFilterHint(filter) {
    const field = this.getField(filter.tableId, filter.fieldName);
    if (!field) return '';

    let hint = `字段类型: ${field.type}`;
    
    if (field.sampleValues && field.sampleValues.length > 0) {
      hint += ` | 样本值: ${field.sampleValues.slice(0, 3).join(', ')}`;
    }
    
    return hint;
  }

  setupFilterItemListeners() {
    // 启用/禁用过滤条件
    this.container.querySelectorAll('.filter-toggle input').forEach(toggle => {
      toggle.addEventListener('change', (e) => {
        const filterId = e.target.dataset.filterId;
        this.toggleFilter(filterId, e.target.checked);
      });
    });

    // 表选择变更
    this.container.querySelectorAll('.filter-table-select').forEach(select => {
      select.addEventListener('change', (e) => {
        const filterId = e.target.dataset.filterId;
        this.updateFilterTable(filterId, e.target.value);
      });
    });

    // 字段选择变更
    this.container.querySelectorAll('.filter-field-select').forEach(select => {
      select.addEventListener('change', (e) => {
        const filterId = e.target.dataset.filterId;
        this.updateFilterField(filterId, e.target.value);
      });
    });

    // 操作符变更
    this.container.querySelectorAll('.filter-operator-select').forEach(select => {
      select.addEventListener('change', (e) => {
        const filterId = e.target.dataset.filterId;
        this.updateFilterOperator(filterId, e.target.value);
      });
    });

    // 值输入变更
    this.container.querySelectorAll('.filter-value-input, .filter-value-textarea, .filter-value-select').forEach(input => {
      input.addEventListener('input', (e) => {
        const filterId = e.target.dataset.filterId;
        this.updateFilterValue(filterId, e.target.value);
      });
    });

    // 逻辑操作符变更
    this.container.querySelectorAll('.logical-operator-select').forEach(select => {
      select.addEventListener('change', (e) => {
        const filterId = e.target.dataset.filterId;
        this.updateLogicalOperator(filterId, e.target.value);
      });
    });

    // 删除过滤条件
    this.container.querySelectorAll('.remove-filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const filterId = btn.dataset.filterId;
        this.removeFilter(filterId);
      });
    });

    // 复制过滤条件
    this.container.querySelectorAll('.duplicate-filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const filterId = btn.dataset.filterId;
        this.duplicateFilter(filterId);
      });
    });
  }

  renderFilterGroups() {
    const container = this.container.querySelector('#filter-groups-list');
    
    if (this.filterGroups.length === 0) {
      container.innerHTML = '<div class="no-groups">暂无过滤组</div>';
      return;
    }

    const groupsHtml = this.filterGroups.map(group => {
      const groupFilters = this.filters.filter(f => f.groupId === group.id);
      return `
        <div class="filter-group-item ${this.selectedGroupId === group.id ? 'selected' : ''} ${!group.isActive ? 'inactive' : ''}"
             data-group-id="${group.id}"">
          <div class="group-header">
            <div class="group-toggle">
              <label class="switch">
                <input type="checkbox" ${group.isActive ? 'checked' : ''} data-group-id="${group.id}">
                <span class="slider"></span>
              </label>
            </div>
            <div class="group-info">
              <div class="group-name">${group.name}</div>
              <div class="group-stats">${groupFilters.length} 个条件</div>
            </div>
            <div class="group-actions">
              <button class="select-group-btn" data-group-id="${group.id}" title="选择">✓</button>
              <button class="edit-group-btn" data-group-id="${group.id}" title="编辑">✏️</button>
              <button class="delete-group-btn" data-group-id="${group.id}" title="删除">🗑️</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = groupsHtml;
    this.setupFilterGroupListeners();
  }

  setupFilterGroupListeners() {
    // 启用/禁用过滤组
    this.container.querySelectorAll('.filter-group-item .group-toggle input').forEach(toggle => {
      toggle.addEventListener('change', (e) => {
        const groupId = e.target.dataset.groupId;
        this.toggleFilterGroup(groupId, e.target.checked);
      });
    });

    // 选择过滤组
    this.container.querySelectorAll('.select-group-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const groupId = btn.dataset.groupId;
        this.selectFilterGroup(groupId);
      });
    });

    // 编辑过滤组
    this.container.querySelectorAll('.edit-group-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const groupId = btn.dataset.groupId;
        this.editFilterGroup(groupId);
      });
    });

    // 删除过滤组
    this.container.querySelectorAll('.delete-group-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const groupId = btn.dataset.groupId;
        this.deleteFilterGroup(groupId);
      });
    });
  }

  showFilterGroups() {
    this.container.querySelector('#filter-groups-section').style.display = 'block';
  }

  selectFilterGroup(groupId) {
    this.selectedGroupId = groupId;
    this.renderFilterGroups();
    this.renderFilters();
  }

  toggleFilter(filterId, isActive) {
    const filter = this.filters.find(f => f.id === filterId);
    if (filter) {
      filter.isActive = isActive;
      this.renderFilters();
      this.notifyFilterChange();
    }
  }

  toggleFilterGroup(groupId, isActive) {
    const group = this.filterGroups.find(g => g.id === groupId);
    if (group) {
      group.isActive = isActive;
      this.renderFilterGroups();
      this.notifyFilterChange();
    }
  }

  updateFilterTable(filterId, tableId) {
    const filter = this.filters.find(f => f.id === filterId);
    if (filter) {
      filter.tableId = tableId;
      filter.fieldName = ''; // 清空字段选择
      filter.value = ''; // 清空值
      this.renderFilters();
      this.notifyFilterChange();
    }
  }

  updateFilterField(filterId, fieldName) {
    const filter = this.filters.find(f => f.id === filterId);
    if (filter) {
      filter.fieldName = fieldName;
      filter.value = ''; // 清空值
      this.renderFilters();
      this.notifyFilterChange();
    }
  }

  updateFilterOperator(filterId, operator) {
    const filter = this.filters.find(f => f.id === filterId);
    if (filter) {
      filter.operator = operator;
      filter.value = ''; // 清空值
      this.renderFilters();
      this.notifyFilterChange();
    }
  }

  updateFilterValue(filterId, value) {
    const filter = this.filters.find(f => f.id === filterId);
    if (filter) {
      filter.value = value;
      this.notifyFilterChange();
    }
  }

  updateLogicalOperator(filterId, logicalOperator) {
    const filter = this.filters.find(f => f.id === filterId);
    if (filter) {
      filter.logicalOperator = logicalOperator;
      this.notifyFilterChange();
    }
  }

  removeFilter(filterId) {
    this.filters = this.filters.filter(f => f.id !== filterId);
    this.renderFilters();
    this.updateStats();
    this.notifyFilterChange();
  }

  duplicateFilter(filterId) {
    const filter = this.filters.find(f => f.id === filterId);
    if (filter) {
      const newFilter = {
        ...filter,
        id: `filter_${Date.now()}`,
        value: filter.value // 复制值
      };
      this.filters.push(newFilter);
      this.renderFilters();
      this.updateStats();
      this.notifyFilterChange();
    }
  }

  clearAllFilters() {
    if (confirm('确定要清除所有过滤条件吗？')) {
      this.filters = [];
      this.filterGroups = [];
      this.selectedGroupId = null;
      this.renderFilters();
      this.renderFilterGroups();
      this.updateStats();
      this.notifyFilterChange();
    }
  }

  applyFilterTemplate() {
    const templateSelect = this.container.querySelector('#filter-template-select');
    const template = templateSelect.value;
    
    if (!template) {
      alert('请选择一个模板');
      return;
    }

    this.applyTemplate(template);
    templateSelect.value = '';
  }

  applyTemplate(template) {
    const templates = {
      'recent-7days': () => {
        // 查找日期字段并添加最近7天的过滤
        const dateFields = this.findDateFields();
        if (dateFields.length > 0) {
          const dateField = dateFields[0];
          const sevenDaysAgo = new Date();
          sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
          
          this.addFilter({
            tableId: dateField.tableId,
            fieldName: dateField.fieldName,
            operator: '>=',
            value: sevenDaysAgo.toISOString().split('T')[0]
          });
        } else {
          alert('未找到日期字段，无法应用此模板');
        }
      },
      'recent-30days': () => {
        const dateFields = this.findDateFields();
        if (dateFields.length > 0) {
          const dateField = dateFields[0];
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          
          this.addFilter({
            tableId: dateField.tableId,
            fieldName: dateField.fieldName,
            operator: '>=',
            value: thirtyDaysAgo.toISOString().split('T')[0]
          });
        } else {
          alert('未找到日期字段，无法应用此模板');
        }
      },
      'non-null': () => {
        // 为所有字段添加非空过滤
        this.availableTables.forEach(table => {
          const fields = this.availableFields.get(table.id) || [];
          fields.slice(0, 3).forEach(field => { // 限制为前3个字段
            this.addFilter({
              tableId: table.id,
              fieldName: field.name,
              operator: 'IS_NOT_NULL'
            });
          });
        });
      },
      'unique-values': () => {
        alert('唯一值模板需要字段统计信息，请先分析数据');
      },
      'numeric-range': () => {
        const numericFields = this.findNumericFields();
        if (numericFields.length > 0) {
          const field = numericFields[0];
          this.addFilter({
            tableId: field.tableId,
            fieldName: field.fieldName,
            operator: '>=',
            value: '0'
          });
          this.addFilter({
            tableId: field.tableId,
            fieldName: field.fieldName,
            operator: '<=',
            value: '100'
          });
        } else {
          alert('未找到数值字段，无法应用此模板');
        }
      }
    };

    if (templates[template]) {
      templates[template]();
    }
  }

  findDateFields() {
    const dateFields = [];
    this.availableTables.forEach(table => {
      const fields = this.availableFields.get(table.id) || [];
      fields.forEach(field => {
        if (field.type === 'date') {
          dateFields.push({ tableId: table.id, fieldName: field.name });
        }
      });
    });
    return dateFields;
  }

  findNumericFields() {
    const numericFields = [];
    this.availableTables.forEach(table => {
      const fields = this.availableFields.get(table.id) || [];
      fields.forEach(field => {
        if (field.type === 'number') {
          numericFields.push({ tableId: table.id, fieldName: field.name });
        }
      });
    });
    return numericFields;
  }

  updateFilterLogic() {
    const selectedLogic = this.container.querySelector('input[name="filter-logic"]:checked').value;
    this.notifyFilterChange();
  }

  previewFilters() {
    const filterConditions = this.getActiveFilters();
    if (filterConditions.length === 0) {
      alert('没有活动的过滤条件');
      return;
    }

    this.showFilterPreview(filterConditions);
  }

  showFilterPreview(filterConditions) {
    const panel = this.container.querySelector('#filter-preview-section');
    const content = this.container.querySelector('#filter-preview-content');
    
    panel.style.display = 'block';

    const previewHtml = filterConditions.map((filter, index) => {
      const table = this.availableTables.find(t => t.id === filter.tableId);
      const tableName = table ? table.name : filter.tableId;
      const logicalOp = index === 0 ? '' : ` ${filter.logicalOperator} `;
      
      return `
        <div class="preview-condition">
          <span class="condition-index">${index + 1}.</span>
          <span class="condition-text">
            ${logicalOp}${tableName}.${filter.fieldName} ${filter.operator} ${filter.value || '(空)'}
          </span>
          <span class="condition-status ${filter.isActive ? 'active' : 'inactive'}">
            ${filter.isActive ? '✓' : '✗'}
          </span>
        </div>
      `;
    }).join('');

    content.innerHTML = `
      <div class="preview-sql">
        <h5>SQL 条件:</h5>
        <code>${this.generateSQLCondition(filterConditions)}</code>
      </div>
      <div class="preview-conditions">
        <h5>过滤条件:</h5>
        ${previewHtml}
      </div>
    `;
  }

  hideFilterPreview() {
    this.container.querySelector('#filter-preview-section').style.display = 'none';
  }

  generateSQLCondition(filterConditions) {
    if (filterConditions.length === 0) return '1=1';

    return filterConditions.map((filter, index) => {
      const logicalOp = index === 0 ? '' : ` ${filter.logicalOperator} `;
      let condition = `${filter.tableId}.${filter.fieldName} ${filter.operator}`;
      
      if (['IS_NULL', 'IS_NOT_NULL'].includes(filter.operator)) {
        return `${logicalOp}${condition}`;
      } else if (['IN', 'NOT_IN'].includes(filter.operator)) {
        const values = filter.value.split(',').map(v => `'${v.trim()}'`).join(', ');
        return `${logicalOp}${condition} (${values})`;
      } else {
        return `${logicalOp}${condition} '${filter.value}'`;
      }
    }).join('');
  }

  applyFilters() {
    const filterConditions = this.getActiveFilters();
    if (filterConditions.length === 0) {
      alert('没有活动的过滤条件');
      return;
    }

    this.options.onFilterChange(filterConditions);
    alert('过滤条件已应用');
  }

  getActiveFilters() {
    return this.filters.filter(f => f.isActive && f.tableId && f.fieldName && f.operator);
  }

  updateStats() {
    const activeFilters = this.getActiveFilters();
    const totalFilters = this.filters.length;
    const activeGroups = this.filterGroups.filter(g => g.isActive).length;
    
    this.container.querySelector('#filter-count-text').textContent = 
      `条件数: ${activeFilters.length}/${totalFilters}`;
    
    this.container.querySelector('#filter-estimate-text').textContent = 
      activeFilters.length > 0 ? '预计影响: 数据筛选中' : '预计影响: 无过滤';
  }

  notifyFilterChange() {
    const activeFilters = this.getActiveFilters();
    this.options.onFilterChange(activeFilters);
    this.updateStats();
  }

  // 公共API
  getFilters() {
    return {
      filters: this.filters,
      groups: this.filterGroups,
      logic: this.container.querySelector('input[name="filter-logic"]:checked').value
    };
  }

  setFilters(filterData) {
    this.filters = filterData.filters || [];
    this.filterGroups = filterData.groups || [];
    
    if (filterData.logic) {
      const logicRadio = this.container.querySelector(`input[name="filter-logic"][value="${filterData.logic}"]`);
      if (logicRadio) {
        logicRadio.checked = true;
      }
    }
    
    this.renderFilters();
    this.renderFilterGroups();
    this.updateStats();
  }

  clearFilters() {
    this.filters = [];
    this.filterGroups = [];
    this.selectedGroupId = null;
    this.renderFilters();
    this.renderFilterGroups();
    this.updateStats();
    this.notifyFilterChange();
  }

  refresh() {
    this.renderFilters();
    this.updateStats();
  }

  destroy() {
    this.container.innerHTML = '';
  }
}

// 导出组件
window.FilterPanel = FilterPanel;