/**
 * 表选择器组件
 * Table Selector Component
 */

class TableSelector {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = {
      onTableSelect: options.onTableSelect || (() => {}),
      onTableDeselect: options.onTableDeselect || (() => {}),
      showRowCount: options.showRowCount !== false,
      showFieldCount: options.showFieldCount !== false,
      showSampleData: options.showSampleData !== false,
      maxTableNameLength: options.maxTableNameLength || 30,
      ...options
    };

    this.tables = [];
    this.selectedTables = new Set();
    this.filteredTables = [];
    this.searchTerm = '';
    this.dragAndDropManager = null;

    this.init();
  }

  init() {
    this.render();
    this.setupEventListeners();
  }

  render() {
    this.container.className = 'table-selector';
    this.container.innerHTML = `
      <div class="table-list-header">
        <div class="table-stats">
          <span id="table-count">0 个表</span>
          <span id="selected-count">已选择: 0</span>
        </div>
        <div class="table-actions">
          <button id="select-all-tables" class="secondary small">全选</button>
          <button id="deselect-all-tables" class="secondary small">取消全选</button>
        </div>
      </div>
      <div id="tables-container" class="tables-container">
        <!-- 表列表将在这里动态生成 -->
      </div>
    `;
  }

  setupEventListeners() {
    // 全选/取消全选
    this.container.querySelector('#select-all-tables').addEventListener('click', () => {
      this.selectAllTables();
    });

    this.container.querySelector('#deselect-all-tables').addEventListener('click', () => {
      this.deselectAllTables();
    });
  }

  setTables(tables) {
    this.tables = tables || [];
    this.filterTables(this.searchTerm);
    this.updateStats();
  }

  setSelectedTables(tableIds) {
    this.selectedTables.clear();
    (tableIds || []).forEach(id => this.selectedTables.add(id));
    this.renderTables();
    this.updateStats();
  }

  filterTables(searchTerm) {
    this.searchTerm = searchTerm ? searchTerm.toLowerCase() : '';
    
    if (!this.searchTerm) {
      this.filteredTables = [...this.tables];
    } else {
      this.filteredTables = this.tables.filter(table => {
        const tableName = (table.name || '').toLowerCase();
        const tableId = (table.id || '').toLowerCase();
        
        // 搜索表名和ID
        if (tableName.includes(this.searchTerm) || tableId.includes(this.searchTerm)) {
          return true;
        }

        // 搜索字段名
        if (table.fields) {
          return table.fields.some(field => {
            const fieldName = (field.name || '').toLowerCase();
            return fieldName.includes(this.searchTerm);
          });
        }

        return false;
      });
    }

    this.renderTables();
    this.updateStats();
  }

  renderTables() {
    const container = this.container.querySelector('#tables-container');
    
    if (this.filteredTables.length === 0) {
      container.innerHTML = `
        <div class="no-tables-message">
          <div class="message-icon">📊</div>
          <div class="message-text">
            ${this.searchTerm ? '没有找到匹配的表' : '暂无可用数据表'}
          </div>
        </div>
      `;
      return;
    }

    const tablesHtml = this.filteredTables.map(table => {
      const isSelected = this.selectedTables.has(table.id);
      const tableName = this.truncateTableName(table.name || table.id);
      
      return `
        <div class="table-item ${isSelected ? 'selected' : ''}"
             data-table-id="${table.id}"
             data-table-name="${table.name || table.id}"
             draggable="false">
          <div class="table-header">
            <div class="table-checkbox">
              <input type="checkbox" 
                     id="table-${table.id}"
                     ${isSelected ? 'checked' : ''}
                     data-table-id="${table.id}">
            </div>
            <div class="table-info">
              <div class="table-name" title="${table.name || table.id}">
                📊 ${tableName}
              </div>
              <div class="table-meta">
                ${this.renderTableMeta(table)}
              </div>
            </div>
            <div class="table-actions">
              <button class="table-expand-btn" 
                      data-table-id="${table.id}"
                      title="查看字段">
                🔽
              </button>
            </div>
          </div>
          <div class="table-fields" id="fields-${table.id}" style="display: none;">
            ${this.renderTableFields(table)}
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = tablesHtml;
    this.setupTableItemListeners();
    this.setupDragAndDrop();
  }

  renderTableMeta(table) {
    const metaItems = [];
    
    if (this.options.showRowCount && table.rowCount !== undefined) {
      metaItems.push(`📋 ${this.formatNumber(table.rowCount)} 行`);
    }
    
    if (this.options.showFieldCount && table.fields) {
      metaItems.push(`🔤 ${table.fields.length} 字段`);
    }

    return metaItems.length > 0 ? metaItems.join(' • ') : '';
  }

  renderTableFields(table) {
    if (!table.fields || table.fields.length === 0) {
      return '<div class="no-fields">无字段信息</div>';
    }

    const fieldsHtml = table.fields.slice(0, 10).map(field => {
      const fieldType = this.getFieldTypeIcon(field.type);
      const isKey = field.isPrimaryKey || field.isForeignKey;
      const keyIcon = isKey ? '🔑' : '';
      
      return `
        <div class="field-item drag-source"
             data-drag-type="field"
             data-drag-id="${table.id}.${field.name}"
             data-drag-data='${JSON.stringify({
               tableId: table.id,
               tableName: table.name,
               name: field.name,
               type: field.type,
               isPrimaryKey: field.isPrimaryKey,
               isForeignKey: field.isForeignKey
             })}'
             title="拖拽到字段区域创建连接">
          <span class="field-type">${fieldType}</span>
          <span class="field-name">${field.name}</span>
          <span class="field-key">${keyIcon}</span>
        </div>
      `;
    }).join('');

    const remainingFields = Math.max(0, table.fields.length - 10);
    const moreFieldsHtml = remainingFields > 0 ? `
      <div class="more-fields">
        还有 ${remainingFields} 个字段...
      </div>
    ` : '';

    return fieldsHtml + moreFieldsHtml;
  }

  getFieldTypeIcon(fieldType) {
    const typeIcons = {
      'string': '📝',
      'number': '🔢',
      'date': '📅',
      'boolean': '✅',
      'object': '📦',
      'array': '📋'
    };

    return typeIcons[fieldType] || '❓';
  }

  setupTableItemListeners() {
    // 复选框事件
    this.container.querySelectorAll('.table-checkbox input').forEach(checkbox => {
      checkbox.addEventListener('change', (e) => {
        const tableId = e.target.dataset.tableId;
        this.toggleTableSelection(tableId, e.target.checked);
      });
    });

    // 表项点击事件（点击整行切换选择状态）
    this.container.querySelectorAll('.table-item').forEach(tableItem => {
      tableItem.addEventListener('click', (e) => {
        // 避免与复选框和按钮冲突
        if (e.target.type === 'checkbox' || e.target.classList.contains('table-expand-btn')) {
          return;
        }

        const tableId = tableItem.dataset.tableId;
        const checkbox = this.container.querySelector(`#table-${tableId}`);
        checkbox.checked = !checkbox.checked;
        this.toggleTableSelection(tableId, checkbox.checked);
      });
    });

    // 展开/收起字段按钮
    this.container.querySelectorAll('.table-expand-btn').forEach(button => {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        const tableId = button.dataset.tableId;
        this.toggleTableFields(tableId);
      });
    });
  }

  setupDragAndDrop() {
    // 设置表项为拖拽源
    this.container.querySelectorAll('.table-item').forEach(tableItem => {
      const tableId = tableItem.dataset.tableId;
      const table = this.tables.find(t => t.id === tableId);
      
      if (table) {
        this.dragAndDropManager.addDragSource(tableItem, {
          type: 'table',
          id: table.id,
          data: table
        });
      }
    });
  }

  toggleTableSelection(tableId, isSelected) {
    if (isSelected) {
      this.selectedTables.add(tableId);
      this.options.onTableSelect(this.getTableById(tableId));
    } else {
      this.selectedTables.delete(tableId);
      this.options.onTableDeselect(this.getTableById(tableId));
    }

    this.updateTableItemUI(tableId);
    this.updateStats();
  }

  toggleTableFields(tableId) {
    const fieldsPanel = this.container.querySelector(`#fields-${tableId}`);
    const expandBtn = this.container.querySelector(`[data-table-id="${tableId}"].table-expand-btn`);
    
    if (fieldsPanel.style.display === 'none') {
      fieldsPanel.style.display = 'block';
      expandBtn.textContent = '🔼';
      expandBtn.title = '收起字段';
    } else {
      fieldsPanel.style.display = 'none';
      expandBtn.textContent = '🔽';
      expandBtn.title = '查看字段';
    }
  }

  updateTableItemUI(tableId) {
    const tableItem = this.container.querySelector(`[data-table-id="${tableId}"].table-item`);
    const checkbox = this.container.querySelector(`#table-${tableId}`);
    
    if (tableItem && checkbox) {
      const isSelected = this.selectedTables.has(tableId);
      tableItem.classList.toggle('selected', isSelected);
      checkbox.checked = isSelected;
    }
  }

  selectAllTables() {
    this.filteredTables.forEach(table => {
      if (!this.selectedTables.has(table.id)) {
        this.selectedTables.add(table.id);
        this.options.onTableSelect(table);
      }
    });
    
    this.renderTables();
    this.updateStats();
  }

  deselectAllTables() {
    this.filteredTables.forEach(table => {
      if (this.selectedTables.has(table.id)) {
        this.selectedTables.delete(table.id);
        this.options.onTableDeselect(table);
      }
    });
    
    this.renderTables();
    this.updateStats();
  }

  updateStats() {
    const tableCountEl = this.container.querySelector('#table-count');
    const selectedCountEl = this.container.querySelector('#selected-count');
    
    tableCountEl.textContent = `${this.filteredTables.length} 个表`;
    selectedCountEl.textContent = `已选择: ${this.selectedTables.size}`;
  }

  getTableById(tableId) {
    return this.tables.find(t => t.id === tableId);
  }

  truncateTableName(name) {
    if (name.length <= this.options.maxTableNameLength) {
      return name;
    }
    return name.substring(0, this.options.maxTableNameLength - 3) + '...';
  }

  formatNumber(num) {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  }

  setDragAndDropManager(manager) {
    this.dragAndDropManager = manager;
  }

  // 公共API
  getSelectedTables() {
    return this.tables.filter(table => this.selectedTables.has(table.id));
  }

  getSelectedTableIds() {
    return Array.from(this.selectedTables);
  }

  refresh() {
    this.renderTables();
  }

  destroy() {
    this.container.innerHTML = '';
  }
}

// 导出组件
window.TableSelector = TableSelector;