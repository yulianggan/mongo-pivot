/**
 * 字段映射面板组件
 * Field Mapping Panel Component
 */

class FieldMappingPanel {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = {
      onFieldSelect: options.onFieldSelect || (() => {}),
      onFieldDeselect: options.onFieldDeselect || (() => {}),
      showFieldTypes: options.showFieldTypes !== false,
      showFieldStats: options.showFieldStats !== false,
      enableFieldSearch: options.enableFieldSearch !== false,
      enableFieldFiltering: options.enableFieldFiltering !== false,
      maxPreviewFields: options.maxPreviewFields || 100,
      ...options
    };

    this.tables = [];
    this.selectedFields = new Set();
    this.filteredFields = [];
    this.searchTerm = '';
    this.fieldFilters = {
      showPrimaryKeys: true,
      showForeignKeys: true,
      showNullable: true,
      showRequired: true,
      types: ['string', 'number', 'date', 'boolean', 'object', 'array']
    };

    this.init();
  }

  init() {
    this.render();
    this.setupEventListeners();
  }

  render() {
    this.container.className = 'field-mapping-panel';
    this.container.innerHTML = `
      <div class="field-mapping-header">
        <h3>字段映射配置</h3>
        <div class="mapping-actions">
          <button id="select-all-fields" class="secondary small">全选</button>
          <button id="deselect-all-fields" class="secondary small">取消全选</button>
          <button id="auto-map-fields" class="primary small">自动映射</button>
        </div>
      </div>

      <div class="field-mapping-toolbar">
        <div class="field-search-section">
          <input type="text" id="field-search-input" placeholder="搜索字段名..." />
          <button id="clear-field-search" class="secondary small">清除</button>
        </div>
        
        <div class="field-filter-section">
          <button id="toggle-field-filters" class="secondary small">筛选器</button>
          <div id="field-filters-panel" class="field-filters-panel" style="display: none;">
            <div class="filter-group">
              <label class="filter-checkbox">
                <input type="checkbox" id="filter-primary-keys" checked> 主键
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" id="filter-foreign-keys" checked> 外键
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" id="filter-nullable" checked> 可空
              </label>
              <label class="filter-checkbox">
                <input type="checkbox" id="filter-required" checked> 必填
              </label>
            </div>
            <div class="filter-group">
              <label>字段类型:</label>
              <div class="type-filters">
                <label class="filter-checkbox">
                  <input type="checkbox" id="filter-type-string" checked> 📝 字符串
                </label>
                <label class="filter-checkbox">
                  <input type="checkbox" id="filter-type-number" checked> 🔢 数字
                </label>
                <label class="filter-checkbox">
                  <input type="checkbox" id="filter-type-date" checked> 📅 日期
                </label>
                <label class="filter-checkbox">
                  <input type="checkbox" id="filter-type-boolean" checked> ✅ 布尔
                </label>
                <label class="filter-checkbox">
                  <input type="checkbox" id="filter-type-object" checked> 📦 对象
                </label>
                <label class="filter-checkbox">
                  <input type="checkbox" id="filter-type-array" checked> 📋 数组
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="field-mapping-stats">
        <span id="field-stats-text">总计: 0 字段, 已选择: 0</span>
        <span id="field-type-stats"></span>
      </div>

      <div class="field-mapping-content">
        <div id="fields-container" class="fields-container">
          <!-- 字段列表将在这里动态生成 -->
        </div>
      </div>

      <div class="field-mapping-actions">
        <button id="preview-selected-fields" class="secondary">预览已选字段</button>
        <button id="export-field-config" class="secondary">导出配置</button>
        <button id="import-field-config" class="secondary">导入配置</button>
      </div>

      <div class="field-preview-panel" id="field-preview-panel" style="display: none;">
        <div class="preview-header">
          <h4>字段预览</h4>
          <button id="close-field-preview" class="secondary small">关闭</button>
        </div>
        <div id="field-preview-content" class="preview-content">
          <!-- 字段预览内容将在这里显示 -->
        </div>
      </div>
    `;

    this.setupEventListeners();
  }

  setupEventListeners() {
    // 全选/取消全选
    this.container.querySelector('#select-all-fields').addEventListener('click', () => {
      this.selectAllFields();
    });

    this.container.querySelector('#deselect-all-fields').addEventListener('click', () => {
      this.deselectAllFields();
    });

    // 自动映射
    this.container.querySelector('#auto-map-fields').addEventListener('click', () => {
      this.autoMapFields();
    });

    // 字段搜索
    const searchInput = this.container.querySelector('#field-search-input');
    searchInput.addEventListener('input', (e) => {
      this.searchTerm = e.target.value;
      this.filterFields();
    });

    this.container.querySelector('#clear-field-search').addEventListener('click', () => {
      searchInput.value = '';
      this.searchTerm = '';
      this.filterFields();
    });

    // 筛选器面板
    this.container.querySelector('#toggle-field-filters').addEventListener('click', () => {
      const panel = this.container.querySelector('#field-filters-panel');
      const isVisible = panel.style.display !== 'none';
      panel.style.display = isVisible ? 'none' : 'block';
    });

    // 筛选器选项
    const filterCheckboxes = [
      'filter-primary-keys', 'filter-foreign-keys', 'filter-nullable', 'filter-required',
      'filter-type-string', 'filter-type-number', 'filter-type-date', 'filter-type-boolean',
      'filter-type-object', 'filter-type-array'
    ];

    filterCheckboxes.forEach(id => {
      const checkbox = this.container.querySelector(`#${id}`);
      if (checkbox) {
        checkbox.addEventListener('change', () => {
          this.updateFieldFilters();
          this.filterFields();
        });
      }
    });

    // 预览按钮
    this.container.querySelector('#preview-selected-fields').addEventListener('click', () => {
      this.previewSelectedFields();
    });

    // 导出/导入
    this.container.querySelector('#export-field-config').addEventListener('click', () => {
      this.exportFieldConfiguration();
    });

    this.container.querySelector('#import-field-config').addEventListener('click', () => {
      this.importFieldConfiguration();
    });

    // 关闭预览面板
    this.container.querySelector('#close-field-preview').addEventListener('click', () => {
      this.hideFieldPreview();
    });
  }

  setTables(tables) {
    this.tables = tables || [];
    this.buildFieldList();
    this.filterFields();
    this.updateStats();
  }

  buildFieldList() {
    const allFields = [];
    
    this.tables.forEach(table => {
      if (table.fields) {
        table.fields.forEach(field => {
          allFields.push({
            tableId: table.id,
            tableName: table.name || table.id,
            fieldName: field.name,
            fieldType: field.type,
            isPrimaryKey: field.isPrimaryKey || false,
            isForeignKey: field.isForeignKey || false,
            nullable: field.nullable !== false,
            sampleValues: field.sampleValues || [],
            uniqueId: `${table.id}.${field.name}`
          });
        });
      }
    });

    this.allFields = allFields;
  }

  filterFields() {
    let filtered = this.allFields;

    // 搜索过滤
    if (this.searchTerm) {
      const searchLower = this.searchTerm.toLowerCase();
      filtered = filtered.filter(field => {
        return field.fieldName.toLowerCase().includes(searchLower) ||
               field.tableName.toLowerCase().includes(searchLower);
      });
    }

    // 类型过滤
    filtered = filtered.filter(field => {
      return this.fieldFilters.types.includes(field.fieldType);
    });

    // 属性过滤
    filtered = filtered.filter(field => {
      if (!this.fieldFilters.showPrimaryKeys && field.isPrimaryKey) return false;
      if (!this.fieldFilters.showForeignKeys && field.isForeignKey) return false;
      if (!this.fieldFilters.showNullable && field.nullable) return false;
      if (!this.fieldFilters.showRequired && !field.nullable) return false;
      return true;
    });

    this.filteredFields = filtered;
    this.renderFields();
  }

  renderFields() {
    const container = this.container.querySelector('#fields-container');
    
    if (this.filteredFields.length === 0) {
      container.innerHTML = `
        <div class="no-fields-message">
          <div class="message-icon">🔍</div>
          <div class="message-text">没有找到符合条件的字段</div>
          <div class="message-hint">尝试调整搜索条件或筛选器</div>
        </div>
      `;
      return;
    }

    // 按表分组
    const fieldsByTable = this.groupFieldsByTable(this.filteredFields);
    
    const html = Object.entries(fieldsByTable).map(([tableName, fields]) => {
      return `
        <div class="table-fields-group">
          <div class="table-group-header">
            <div class="table-name">📊 ${tableName}</div>
            <div class="table-field-count">${fields.length} 字段</div>
            <button class="toggle-table-fields" data-table="${tableName}">🔽</button>
          </div>
          <div class="table-fields-list" id="fields-${tableName}">
            ${fields.map(field => this.renderFieldItem(field)).join('')}
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = html;
    this.setupFieldItemListeners();
  }

  renderFieldItem(field) {
    const isSelected = this.selectedFields.has(field.uniqueId);
    const typeIcon = this.getFieldTypeIcon(field.fieldType);
    const keyIcons = this.getKeyIcons(field);
    
    return `
      <div class="field-item ${isSelected ? 'selected' : ''}"
           data-field-id="${field.uniqueId}"
           data-table-id="${field.tableId}"
           data-field-name="${field.fieldName}"
           data-field-type="${field.fieldType}"
           title="${field.tableName}.${field.fieldName} (${field.fieldType})"
      >
        <div class="field-checkbox">
          <input type="checkbox" 
                 id="field-${field.uniqueId}"
                 ${isSelected ? 'checked' : ''}
                 data-field-id="${field.uniqueId}">
        </div>
        <div class="field-info">
          <div class="field-header">
            <span class="field-type-icon">${typeIcon}</span>
            <span class="field-name">${field.fieldName}</span>
            <span class="field-keys">${keyIcons}</span>
          </div>
          <div class="field-meta">
            <span class="field-type">${field.fieldType}</span>
            ${this.options.showFieldStats ? this.renderFieldStats(field) : ''}
          </div>
        </div>
        <div class="field-actions">
          <button class="preview-field-btn" data-field-id="${field.uniqueId}" title="预览">👁️</button>
          <button class="field-details-btn" data-field-id="${field.uniqueId}" title="详情">ℹ️</button>
        </div>
      </div>
    `;
  }

  getFieldTypeIcon(fieldType) {
    const icons = {
      'string': '📝',
      'number': '🔢',
      'date': '📅',
      'boolean': '✅',
      'object': '📦',
      'array': '📋'
    };
    return icons[fieldType] || '❓';
  }

  getKeyIcons(field) {
    const icons = [];
    if (field.isPrimaryKey) icons.push('🔑');
    if (field.isForeignKey) icons.push('🔗');
    if (!field.nullable) icons.push('⚠️');
    return icons.join('');
  }

  renderFieldStats(field) {
    const stats = [];
    
    if (field.sampleValues && field.sampleValues.length > 0) {
      const uniqueCount = new Set(field.sampleValues).size;
      stats.push(`唯一值: ${uniqueCount}`);
    }
    
    if (field.nullable !== undefined) {
      stats.push(field.nullable ? '可空' : '必填');
    }
    
    return stats.length > 0 ? `<span class="field-stats">• ${stats.join(' • ')}</span>` : '';
  }

  setupFieldItemListeners() {
    // 字段复选框
    this.container.querySelectorAll('.field-checkbox input').forEach(checkbox => {
      checkbox.addEventListener('change', (e) => {
        const fieldId = e.target.dataset.fieldId;
        this.toggleFieldSelection(fieldId, e.target.checked);
      });
    });

    // 字段项点击（点击整行切换选择状态）
    this.container.querySelectorAll('.field-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (e.target.type === 'checkbox' || 
            e.target.classList.contains('preview-field-btn') || 
            e.target.classList.contains('field-details-btn')) {
          return;
        }

        const fieldId = item.dataset.fieldId;
        const checkbox = this.container.querySelector(`#field-${fieldId}`);
        checkbox.checked = !checkbox.checked;
        this.toggleFieldSelection(fieldId, checkbox.checked);
      });
    });

    // 预览按钮
    this.container.querySelectorAll('.preview-field-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const fieldId = btn.dataset.fieldId;
        this.previewField(fieldId);
      });
    });

    // 详情按钮
    this.container.querySelectorAll('.field-details-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const fieldId = btn.dataset.fieldId;
        this.showFieldDetails(fieldId);
      });
    });

    // 表格展开/收起
    this.container.querySelectorAll('.toggle-table-fields').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const tableName = btn.dataset.table;
        this.toggleTableFields(tableName);
      });
    });
  }

  toggleFieldSelection(fieldId, isSelected) {
    if (isSelected) {
      this.selectedFields.add(fieldId);
      const field = this.allFields.find(f => f.uniqueId === fieldId);
      if (field) {
        this.options.onFieldSelect(field);
      }
    } else {
      this.selectedFields.delete(fieldId);
      const field = this.allFields.find(f => f.uniqueId === fieldId);
      if (field) {
        this.options.onFieldDeselect(field);
      }
    }

    this.updateFieldItemUI(fieldId);
    this.updateStats();
  }

  toggleTableFields(tableName) {
    const fieldsList = this.container.querySelector(`#fields-${tableName}`);
    const toggleBtn = this.container.querySelector(`[data-table="${tableName}"].toggle-table-fields`);
    
    if (fieldsList.style.display === 'none') {
      fieldsList.style.display = 'block';
      toggleBtn.textContent = '🔼';
    } else {
      fieldsList.style.display = 'none';
      toggleBtn.textContent = '🔽';
    }
  }

  updateFieldItemUI(fieldId) {
    const fieldItem = this.container.querySelector(`[data-field-id="${fieldId}"]`);
    const checkbox = this.container.querySelector(`#field-${fieldId}`);
    
    if (fieldItem && checkbox) {
      const isSelected = this.selectedFields.has(fieldId);
      fieldItem.classList.toggle('selected', isSelected);
      checkbox.checked = isSelected;
    }
  }

  updateFieldFilters() {
    this.fieldFilters.showPrimaryKeys = this.container.querySelector('#filter-primary-keys').checked;
    this.fieldFilters.showForeignKeys = this.container.querySelector('#filter-foreign-keys').checked;
    this.fieldFilters.showNullable = this.container.querySelector('#filter-nullable').checked;
    this.fieldFilters.showRequired = this.container.querySelector('#filter-required').checked;
    
    this.fieldFilters.types = [];
    const typeFilters = ['string', 'number', 'date', 'boolean', 'object', 'array'];
    typeFilters.forEach(type => {
      if (this.container.querySelector(`#filter-type-${type}`).checked) {
        this.fieldFilters.types.push(type);
      }
    });
  }

  selectAllFields() {
    this.filteredFields.forEach(field => {
      if (!this.selectedFields.has(field.uniqueId)) {
        this.selectedFields.add(field.uniqueId);
        this.options.onFieldSelect(field);
      }
    });
    
    this.renderFields();
    this.updateStats();
  }

  deselectAllFields() {
    this.filteredFields.forEach(field => {
      if (this.selectedFields.has(field.uniqueId)) {
        this.selectedFields.delete(field.uniqueId);
        this.options.onFieldDeselect(field);
      }
    });
    
    this.renderFields();
    this.updateStats();
  }

  autoMapFields() {
    // 简单的自动映射逻辑：匹配字段名和类型
    const autoMappedFields = [];
    
    this.tables.forEach(table1 => {
      this.tables.forEach(table2 => {
        if (table1.id >= table2.id) return; // 避免重复处理
        
        if (table1.fields && table2.fields) {
          table1.fields.forEach(field1 => {
            table2.fields.forEach(field2 => {
              if (field1.name === field2.name && field1.type === field2.type) {
                // 找到匹配的字段
                const fieldId1 = `${table1.id}.${field1.name}`;
                const fieldId2 = `${table2.id}.${field2.name}`;
                
                if (!this.selectedFields.has(fieldId1)) {
                  autoMappedFields.push({
                    fieldId: fieldId1,
                    field: this.allFields.find(f => f.uniqueId === fieldId1),
                    reason: `与 ${table2.name}.${field2.name} 匹配`
                  });
                }
                
                if (!this.selectedFields.has(fieldId2)) {
                  autoMappedFields.push({
                    fieldId: fieldId2,
                    field: this.allFields.find(f => f.uniqueId === fieldId2),
                    reason: `与 ${table1.name}.${field1.name} 匹配`
                  });
                }
              }
            });
          });
        }
      });
    });

    if (autoMappedFields.length === 0) {
      alert('没有找到可以自动映射的字段');
      return;
    }

    // 显示自动映射结果供用户确认
    this.showAutoMapResults(autoMappedFields);
  }

  showAutoMapResults(mappedFields) {
    const resultsHtml = mappedFields.map(item => `
      <div class="auto-map-item">
        <label>
          <input type="checkbox" checked data-field-id="${item.fieldId}">
          <span class="field-info">${item.field.tableName}.${item.field.fieldName} (${item.field.fieldType})</span>
          <span class="map-reason">${item.reason}</span>
        </label>
      </div>
    `).join('');

    const confirmed = confirm(`找到 ${mappedFields.length} 个可以自动映射的字段:\n\n${resultsHtml}\n\n是否应用这些映射？`);
    
    if (confirmed) {
      mappedFields.forEach(item => {
        this.selectedFields.add(item.fieldId);
        this.options.onFieldSelect(item.field);
      });
      
      this.renderFields();
      this.updateStats();
    }
  }

  previewField(fieldId) {
    const field = this.allFields.find(f => f.uniqueId === fieldId);
    if (!field) return;

    this.showFieldPreview(field);
  }

  showFieldPreview(field) {
    const panel = this.container.querySelector('#field-preview-panel');
    const content = this.container.querySelector('#field-preview-content');
    
    panel.style.display = 'block';

    const previewHtml = `
      <div class="field-preview-header">
        <h5>${field.tableName}.${field.fieldName}</h5>
        <div class="field-type-badge">${this.getFieldTypeIcon(field.fieldType)} ${field.fieldType}</div>
      </div>
      
      <div class="field-preview-info">
        <div class="info-row">
          <span class="info-label">表名:</span>
          <span class="info-value">${field.tableName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">字段名:</span>
          <span class="info-value">${field.fieldName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">类型:</span>
          <span class="info-value">${field.fieldType}</span>
        </div>
        <div class="info-row">
          <span class="info-label">属性:</span>
          <span class="info-value">${this.getFieldProperties(field)}</span>
        </div>
        ${field.sampleValues && field.sampleValues.length > 0 ? `
          <div class="info-row">
            <span class="info-label">样本值:</span>
            <span class="info-value">${field.sampleValues.slice(0, 5).join(', ')}</span>
          </div>
        ` : ''}
      </div>
    `;

    content.innerHTML = previewHtml;
  }

  hideFieldPreview() {
    this.container.querySelector('#field-preview-panel').style.display = 'none';
  }

  showFieldDetails(fieldId) {
    const field = this.allFields.find(f => f.uniqueId === fieldId);
    if (!field) return;

    // 这里可以实现更详细的字段信息展示
    alert(`字段详情:\n表: ${field.tableName}\n字段: ${field.fieldName}\n类型: ${field.fieldType}\n属性: ${this.getFieldProperties(field)}`);
  }

  getFieldProperties(field) {
    const props = [];
    if (field.isPrimaryKey) props.push('主键');
    if (field.isForeignKey) props.push('外键');
    if (!field.nullable) props.push('必填');
    else props.push('可空');
    return props.join(', ');
  }

  groupFieldsByTable(fields) {
    return fields.reduce((groups, field) => {
      if (!groups[field.tableName]) {
        groups[field.tableName] = [];
      }
      groups[field.tableName].push(field);
      return groups;
    }, {});
  }

  updateStats() {
    const totalFields = this.allFields.length;
    const filteredFields = this.filteredFields.length;
    const selectedFields = this.selectedFields.size;
    
    const statsText = this.container.querySelector('#field-stats-text');
    statsText.textContent = `总计: ${totalFields} 字段, 已选择: ${selectedFields}`;
    
    // 更新类型统计
    const selectedFieldTypes = {};
    this.getSelectedFields().forEach(field => {
      selectedFieldTypes[field.fieldType] = (selectedFieldTypes[field.fieldType] || 0) + 1;
    });
    
    const typeStats = Object.entries(selectedFieldTypes)
      .map(([type, count]) => `${this.getFieldTypeIcon(type)} ${count}`)
      .join(' ');
    
    this.container.querySelector('#field-type-stats').textContent = typeStats;
  }

  previewSelectedFields() {
    const selectedFields = this.getSelectedFields();
    
    if (selectedFields.length === 0) {
      alert('请先选择字段');
      return;
    }

    // 显示选中字段的预览
    const previewHtml = selectedFields.slice(0, 20).map(field => 
      `${field.tableName}.${field.fieldName} (${field.fieldType})`
    ).join('\n');
    
    const moreFields = selectedFields.length > 20 ? `\n... 还有 ${selectedFields.length - 20} 个字段` : '';
    
    alert(`已选择的字段 (${selectedFields.length}):\n\n${previewHtml}${moreFields}`);
  }

  exportFieldConfiguration() {
    const selectedFields = this.getSelectedFields();
    const config = {
      tables: this.tables.map(table => ({
        id: table.id,
        name: table.name,
        selectedFields: selectedFields
          .filter(field => field.tableId === table.id)
          .map(field => ({
            name: field.fieldName,
            type: field.fieldType,
            isPrimaryKey: field.isPrimaryKey,
            isForeignKey: field.isForeignKey
          }))
      })),
      timestamp: new Date().toISOString(),
      totalSelectedFields: selectedFields.length
    };

    const jsonStr = JSON.stringify(config, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `field-configuration-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    
    URL.revokeObjectURL(url);
  }

  importFieldConfiguration() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const config = JSON.parse(event.target.result);
          this.applyImportedConfiguration(config);
        } catch (error) {
          alert('配置文件格式错误: ' + error.message);
        }
      };
      reader.readAsText(file);
    };
    
    input.click();
  }

  applyImportedConfiguration(config) {
    if (!config.tables || !Array.isArray(config.tables)) {
      alert('配置文件格式不正确');
      return;
    }

    // 清空当前选择
    this.selectedFields.clear();

    // 应用导入的配置
    config.tables.forEach(tableConfig => {
      if (tableConfig.selectedFields) {
        tableConfig.selectedFields.forEach(fieldConfig => {
          const fieldId = `${tableConfig.id}.${fieldConfig.name}`;
          this.selectedFields.add(fieldId);
        });
      }
    });

    this.renderFields();
    this.updateStats();
    alert(`成功导入 ${this.selectedFields.size} 个字段的配置`);
  }

  getSelectedFields() {
    return this.allFields.filter(field => this.selectedFields.has(field.uniqueId));
  }

  getSelectedFieldIds() {
    return Array.from(this.selectedFields);
  }

  refresh() {
    this.filterFields();
    this.updateStats();
  }

  destroy() {
    this.container.innerHTML = '';
  }
}

// 导出组件
window.FieldMappingPanel = FieldMappingPanel;