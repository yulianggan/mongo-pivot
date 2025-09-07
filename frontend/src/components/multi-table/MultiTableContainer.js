/**
 * 多表连接主容器组件
 * Multi-table join main container component
 */

class MultiTableContainer {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = {
      apiBase: options.apiBase || '',
      onTablesChange: options.onTablesChange || (() => {}),
      onJoinsChange: options.onJoinsChange || (() => {}),
      onValidationChange: options.onValidationChange || (() => {}),
      ...options
    };
    
    this.state = {
      tables: [],
      joins: [],
      selectedTables: [],
      draggedItem: null,
      isDragging: false,
      validationResult: null,
      previewResult: null,
      isLoading: false,
      error: null
    };
    
    this.components = {};
    this.dragAndDropManager = null;
    this.validationService = null;
    this.previewService = null;
    
    this.init();
  }
  
  init() {
    this.render();
    this.initializeComponents();
    this.setupEventListeners();
    this.loadAvailableTables();
  }
  
  render() {
    this.container.innerHTML = `
      <div class="multi-table-container">
        <div class="multi-table-header">
          <h2>多表连接配置</h2>
          <div class="header-actions">
            <button id="mt-validate" class="secondary">验证连接</button>
            <button id="mt-preview" class="secondary">预览结果</button>
            <button id="mt-save-config" class="secondary">保存配置</button>
            <button id="mt-load-config" class="secondary">加载配置</button>
            <button id="mt-apply-joins" class="primary">应用连接</button>
          </div>
        </div>
        
        <div class="multi-table-layout">
          <!-- 左侧：表选择和列表 -->
          <div class="tables-panel">
            <div class="panel-section">
              <h3>可用数据表</h3>
              <div class="table-search">
                <input type="text" id="table-search" placeholder="搜索表名..." />
                <button id="refresh-tables" class="secondary">刷新</button>
              </div>
              <div id="available-tables" class="tables-list"></div>
            </div>
            
            <div class="panel-section">
              <h3>连接模板</h3>
              <div id="join-templates" class="templates-list"></div>
            </div>
          </div>
          
          <!-- 中间：关系图谱 -->
          <div class="graph-panel">
            <div class="graph-toolbar">
              <div class="graph-controls">
                <button id="graph-zoom-in" title="放大">🔍+</button>
                <button id="graph-zoom-out" title="缩小">🔍-</button>
                <button id="graph-fit" title="适应窗口"> Fit</button>
                <button id="graph-reset" title="重置布局">🔄</button>
              </div>
              <div class="graph-info">
                <span id="graph-stats">表: 0, 连接: 0</span>
              </div>
            </div>
            <div id="relationship-graph" class="relationship-graph">
              <!-- SVG画布将在这里动态创建 -->
            </div>
          </div>
          
          <!-- 右侧：配置面板 -->
          <div class="config-panel">
            <div class="panel-tabs">
              <button class="tab-button active" data-tab="join-config">连接配置</button>
              <button class="tab-button" data-tab="field-mapping">字段映射</button>
              <button class="tab-button" data-tab="filters">过滤条件</button>
              <button class="tab-button" data-tab="preview">结果预览</button>
            </div>
            
            <div class="tab-content">
              <div id="join-config-tab" class="tab-panel active">
                <!-- 连接配置内容 -->
              </div>
              <div id="field-mapping-tab" class="tab-panel">
                <!-- 字段映射内容 -->
              </div>
              <div id="filters-tab" class="tab-panel">
                <!-- 过滤条件内容 -->
              </div>
              <div id="preview-tab" class="tab-panel">
                <!-- 结果预览内容 -->
              </div>
            </div>
          </div>
        </div>
        
        <!-- 底部状态栏 -->
        <div class="status-bar">
          <div class="status-left">
            <span id="status-text">就绪</span>
          </div>
          <div class="status-right">
            <span id="validation-status"></span>
            <span id="connection-status"></span>
          </div>
        </div>
      </div>
    `;
  }
  
  initializeComponents() {
    // 初始化拖拽管理器
    this.dragAndDropManager = new DragAndDropManager(this.container, {
      onDragStart: this.handleDragStart.bind(this),
      onDragEnd: this.handleDragEnd.bind(this),
      onDrop: this.handleDrop.bind(this)
    });
    
    // 初始化验证服务
    this.validationService = new JoinValidationService({
      apiBase: this.options.apiBase
    });
    
    // 初始化预览服务
    this.previewService = new JoinPreviewService({
      apiBase: this.options.apiBase
    });
    
    // 初始化表选择组件
    this.components.tableSelector = new TableSelector('available-tables', {
      onTableSelect: this.handleTableSelect.bind(this),
      onTableDeselect: this.handleTableDeselect.bind(this)
    });
    
    // 初始化关系图谱组件
    this.components.relationshipGraph = new RelationshipGraph('relationship-graph', {
      onNodeClick: this.handleNodeClick.bind(this),
      onEdgeClick: this.handleEdgeClick.bind(this),
      onNodeDrag: this.handleNodeDrag.bind(this)
    });
    
    // 初始化连接配置组件
    this.components.joinConfig = new JoinConfigPanel('join-config-tab', {
      onJoinTypeChange: this.handleJoinTypeChange.bind(this),
      onConditionChange: this.handleConditionChange.bind(this),
      onJoinRemove: this.handleJoinRemove.bind(this)
    });
    
    // 初始化字段映射组件
    this.components.fieldMapping = new FieldMappingPanel('field-mapping-tab', {
      onFieldSelect: this.handleFieldSelect.bind(this),
      onFieldDeselect: this.handleFieldDeselect.bind(this)
    });
    
    // 初始化过滤条件组件
    this.components.filters = new FilterPanel('filters-tab', {
      onFilterChange: this.handleFilterChange.bind(this)
    });
    
    // 初始化结果预览组件
    this.components.preview = new PreviewPanel('preview-tab', {
      onPreviewRefresh: this.handlePreviewRefresh.bind(this)
    });
  }
  
  setupEventListeners() {
    // 头部操作按钮
    this.container.querySelector('#mt-validate').addEventListener('click', () => this.validateJoins());
    this.container.querySelector('#mt-preview').addEventListener('click', () => this.previewResults());
    this.container.querySelector('#mt-save-config').addEventListener('click', () => this.saveConfiguration());
    this.container.querySelector('#mt-load-config').addEventListener('click', () => this.loadConfiguration());
    this.container.querySelector('#mt-apply-joins').addEventListener('click', () => this.applyJoins());
    
    // 表格搜索
    this.container.querySelector('#table-search').addEventListener('input', (e) => {
      this.filterTables(e.target.value);
    });
    
    // 刷新表列表
    this.container.querySelector('#refresh-tables').addEventListener('click', () => {
      this.loadAvailableTables();
    });
    
    // 图谱工具栏
    this.container.querySelector('#graph-zoom-in').addEventListener('click', () => {
      this.components.relationshipGraph.zoomIn();
    });
    
    this.container.querySelector('#graph-zoom-out').addEventListener('click', () => {
      this.components.relationshipGraph.zoomOut();
    });
    
    this.container.querySelector('#graph-fit').addEventListener('click', () => {
      this.components.relationshipGraph.fitToView();
    });
    
    this.container.querySelector('#graph-reset').addEventListener('click', () => {
      this.components.relationshipGraph.resetLayout();
    });
    
    // 标签页切换
    this.container.querySelectorAll('.tab-button').forEach(button => {
      button.addEventListener('click', (e) => {
        this.switchTab(e.target.dataset.tab);
      });
    });
  }
  
  async loadAvailableTables() {
    try {
      this.setLoading(true);
      this.setStatus('正在加载可用数据表...');
      
      const response = await fetch(`${this.options.apiBase}/api/collections`);
      const data = await response.json();
      
      if (data.collections && Array.isArray(data.collections)) {
        // 获取每个集合的字段信息
        const tables = await Promise.all(
          data.collections.map(async (collectionName) => {
            try {
              const schemaResponse = await fetch(`${this.options.apiBase}/api/schema/${collectionName}`);
              const schemaData = await schemaResponse.json();
              
              return {
                id: collectionName,
                name: collectionName,
                collection: collectionName,
                fields: schemaData.fields || [],
                rowCount: schemaData.rowCount || 0,
                sampleData: schemaData.sampleData || {}
              };
            } catch (error) {
              console.warn(`无法获取集合 ${collectionName} 的架构信息:`, error);
              return {
                id: collectionName,
                name: collectionName,
                collection: collectionName,
                fields: [],
                rowCount: 0,
                sampleData: {}
              };
            }
          })
        );
        
        this.state.tables = tables;
        this.components.tableSelector.setTables(tables);
        this.updateGraphStats();
        this.setStatus(`已加载 ${tables.length} 个数据表`);
      }
    } catch (error) {
      console.error('加载数据表失败:', error);
      this.setError('加载数据表失败: ' + error.message);
      this.setStatus('加载失败');
    } finally {
      this.setLoading(false);
    }
  }
  
  handleTableSelect(table) {
    if (!this.state.selectedTables.includes(table.id)) {
      this.state.selectedTables.push(table.id);
      this.updateRelationshipGraph();
      this.options.onTablesChange(this.state.selectedTables);
    }
  }
  
  handleTableDeselect(table) {
    const index = this.state.selectedTables.indexOf(table.id);
    if (index > -1) {
      this.state.selectedTables.splice(index, 1);
      // 移除相关的连接配置
      this.state.joins = this.state.joins.filter(join => 
        join.leftTable !== table.id && join.rightTable !== table.id
      );
      this.updateRelationshipGraph();
      this.options.onTablesChange(this.state.selectedTables);
    }
  }
  
  handleDragStart(dragItem) {
    this.state.draggedItem = dragItem;
    this.state.isDragging = true;
    this.container.classList.add('dragging');
  }
  
  handleDragEnd() {
    this.state.draggedItem = null;
    this.state.isDragging = false;
    this.container.classList.remove('dragging');
  }
  
  handleDrop(target, dragItem) {
    if (dragItem.type === 'field' && target.type === 'field') {
      // 创建字段连接
      this.createFieldJoin(dragItem.data, target.data);
    } else if (dragItem.type === 'table' && target.type === 'table') {
      // 创建表连接
      this.createTableJoin(dragItem.data, target.data);
    }
  }
  
  createFieldJoin(sourceField, targetField) {
    // 查找或创建对应的表连接
    let join = this.state.joins.find(j => 
      (j.leftTable === sourceField.tableId && j.rightTable === targetField.tableId) ||
      (j.leftTable === targetField.tableId && j.rightTable === sourceField.tableId)
    );
    
    if (!join) {
      join = {
        id: `join_${Date.now()}`,
        leftTable: sourceField.tableId,
        rightTable: targetField.tableId,
        joinType: 'INNER',
        conditions: []
      };
      this.state.joins.push(join);
    }
    
    // 添加连接条件
    const condition = {
      id: `condition_${Date.now()}`,
      leftTable: sourceField.tableId,
      leftField: sourceField.name,
      rightTable: targetField.tableId,
      rightField: targetField.name,
      operator: '='
    };
    
    join.conditions.push(condition);
    this.updateJoinConfig();
    this.updateRelationshipGraph();
  }
  
  createTableJoin(sourceTable, targetTable) {
    const join = {
      id: `join_${Date.now()}`,
      leftTable: sourceTable.id,
      rightTable: targetTable.id,
      joinType: 'INNER',
      conditions: []
    };
    
    this.state.joins.push(join);
    this.updateJoinConfig();
    this.updateRelationshipGraph();
  }
  
  handleJoinTypeChange(joinId, joinType) {
    const join = this.state.joins.find(j => j.id === joinId);
    if (join) {
      join.joinType = joinType;
      this.updateRelationshipGraph();
      this.options.onJoinsChange(this.state.joins);
    }
  }
  
  handleConditionChange(joinId, conditionId, condition) {
    const join = this.state.joins.find(j => j.id === joinId);
    if (join) {
      const conditionIndex = join.conditions.findIndex(c => c.id === conditionId);
      if (conditionIndex > -1) {
        join.conditions[conditionIndex] = condition;
        this.validateJoins();
      }
    }
  }
  
  handleJoinRemove(joinId) {
    this.state.joins = this.state.joins.filter(j => j.id !== joinId);
    this.updateJoinConfig();
    this.updateRelationshipGraph();
    this.options.onJoinsChange(this.state.joins);
  }
  
  updateRelationshipGraph() {
    const selectedTableData = this.state.tables.filter(t => 
      this.state.selectedTables.includes(t.id)
    );
    
    this.components.relationshipGraph.setData({
      tables: selectedTableData,
      joins: this.state.joins
    });
    
    this.updateGraphStats();
  }
  
  updateJoinConfig() {
    this.components.joinConfig.setJoins(this.state.joins);
  }
  
  updateGraphStats() {
    const stats = this.container.querySelector('#graph-stats');
    stats.textContent = `表: ${this.state.selectedTables.length}, 连接: ${this.state.joins.length}`;
  }
  
  async validateJoins() {
    try {
      this.setStatus('正在验证连接配置...');
      
      const validationResult = await this.validationService.validate({
        tables: this.state.tables.filter(t => this.state.selectedTables.includes(t.id)),
        joins: this.state.joins
      });
      
      this.state.validationResult = validationResult;
      this.updateValidationStatus(validationResult);
      this.options.onValidationChange(validationResult);
      
      if (validationResult.isValid) {
        this.setStatus('连接配置验证通过');
      } else {
        this.setStatus(`验证失败: ${validationResult.errors.length} 个错误`);
      }
    } catch (error) {
      console.error('验证失败:', error);
      this.setError('验证失败: ' + error.message);
    }
  }
  
  async previewResults() {
    if (!this.state.validationResult || !this.state.validationResult.isValid) {
      this.setError('请先验证连接配置');
      return;
    }
    
    try {
      this.setLoading(true);
      this.setStatus('正在生成预览结果...');
      
      const previewResult = await this.previewService.preview({
        tables: this.state.tables.filter(t => this.state.selectedTables.includes(t.id)),
        joins: this.state.joins,
        limit: 100 // 预览限制100条记录
      });
      
      this.state.previewResult = previewResult;
      this.components.preview.setPreviewData(previewResult);
      this.switchTab('preview');
      this.setStatus(`预览完成，显示 ${previewResult.rows.length} 条记录`);
    } catch (error) {
      console.error('预览失败:', error);
      this.setError('预览失败: ' + error.message);
    } finally {
      this.setLoading(false);
    }
  }
  
  updateValidationStatus(validationResult) {
    const statusEl = this.container.querySelector('#validation-status');
    
    if (validationResult.isValid) {
      statusEl.innerHTML = '✅ 配置有效';
      statusEl.className = 'validation-valid';
    } else {
      statusEl.innerHTML = `❌ ${validationResult.errors.length} 个错误`;
      statusEl.className = 'validation-invalid';
    }
  }
  
  switchTab(tabName) {
    // 更新标签按钮状态
    this.container.querySelectorAll('.tab-button').forEach(button => {
      button.classList.toggle('active', button.dataset.tab === tabName);
    });
    
    // 更新面板显示
    this.container.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `${tabName}-tab`);
    });
  }
  
  setLoading(loading) {
    this.state.isLoading = loading;
    this.container.classList.toggle('loading', loading);
  }
  
  setStatus(status) {
    const statusEl = this.container.querySelector('#status-text');
    statusEl.textContent = status;
  }
  
  setError(error) {
    this.state.error = error;
    this.setStatus(`错误: ${error}`);
    console.error('MultiTableContainer Error:', error);
  }
  
  filterTables(searchTerm) {
    this.components.tableSelector.filterTables(searchTerm);
  }
  
  // 公共API方法
  getConfiguration() {
    return {
      tables: this.state.tables.filter(t => this.state.selectedTables.includes(t.id)),
      joins: this.state.joins,
      selectedTables: this.state.selectedTables
    };
  }
  
  setConfiguration(config) {
    if (config.tables) {
      this.state.selectedTables = config.tables.map(t => t.id);
      this.components.tableSelector.setSelectedTables(this.state.selectedTables);
    }
    
    if (config.joins) {
      this.state.joins = config.joins;
      this.updateJoinConfig();
    }
    
    this.updateRelationshipGraph();
  }
  
  destroy() {
    // 清理组件
    Object.values(this.components).forEach(component => {
      if (component.destroy) {
        component.destroy();
      }
    });
    
    // 清理事件监听器
    this.container.innerHTML = '';
  }
}

// 导出组件
window.MultiTableContainer = MultiTableContainer;