/**
 * 拖拽管理器组件
 * Drag and Drop Manager Component
 */

class DragAndDropManager {
  constructor(container, options = {}) {
    this.container = container;
    this.options = {
      onDragStart: options.onDragStart || (() => {}),
      onDragEnd: options.onDragEnd || (() => {}),
      onDrop: options.onDrop || (() => {}),
      dragThreshold: options.dragThreshold || 3,
      dragDelay: options.dragDelay || 200,
      ...options
    };

    this.dragState = {
      isDragging: false,
      dragItem: null,
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0,
      dragElement: null,
      dropTargets: [],
      validDropTargets: []
    };

    this.dragGhost = null;
    this.dropZones = [];
    this.dragSources = [];

    this.init();
  }

  init() {
    this.setupEventListeners();
    this.createDragGhost();
  }

  setupEventListeners() {
    // 使用事件委托处理拖拽相关事件
    this.container.addEventListener('mousedown', this.handleMouseDown.bind(this));
    this.container.addEventListener('mousemove', this.handleMouseMove.bind(this));
    this.container.addEventListener('mouseup', this.handleMouseUp.bind(this));
    
    // 触摸设备支持
    this.container.addEventListener('touchstart', this.handleTouchStart.bind(this));
    this.container.addEventListener('touchmove', this.handleTouchMove.bind(this));
    this.container.addEventListener('touchend', this.handleTouchEnd.bind(this));

    // 防止默认拖拽行为
    this.container.addEventListener('dragstart', (e) => e.preventDefault());
    
    // 键盘事件（ESC取消拖拽）
    document.addEventListener('keydown', this.handleKeyDown.bind(this));
  }

  createDragGhost() {
    this.dragGhost = document.createElement('div');
    this.dragGhost.className = 'drag-ghost';
    this.dragGhost.style.cssText = `
      position: fixed;
      pointer-events: none;
      z-index: 10000;
      opacity: 0.8;
      transform: translate(-50%, -50%);
      display: none;
      background: #fff;
      border: 2px solid #007bff;
      border-radius: 4px;
      padding: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      font-size: 12px;
      max-width: 200px;
    `;
    document.body.appendChild(this.dragGhost);
  }

  handleMouseDown(e) {
    if (e.button !== 0) return; // 只处理左键
    
    const dragSource = this.findDragSource(e.target);
    if (!dragSource) return;

    e.preventDefault();
    this.initiateDrag(dragSource, e.clientX, e.clientY);
  }

  handleTouchStart(e) {
    const dragSource = this.findDragSource(e.target);
    if (!dragSource) return;

    e.preventDefault();
    const touch = e.touches[0];
    this.initiateDrag(dragSource, touch.clientX, touch.clientY);
  }

  initiateDrag(dragSource, x, y) {
    const dragData = this.getDragData(dragSource);
    if (!dragData) return;

    this.dragState = {
      isDragging: false,
      dragItem: dragData,
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      dragElement: dragSource,
      dropTargets: this.findDropTargets(),
      validDropTargets: []
    };

    // 添加拖拽类
    dragSource.classList.add('drag-source-active');
    
    // 延迟启动拖拽，避免误触
    setTimeout(() => {
      if (this.dragState.dragItem) {
        this.startDrag();
      }
    }, this.options.dragDelay);
  }

  startDrag() {
    if (!this.dragState.dragItem) return;

    this.dragState.isDragging = true;
    this.container.classList.add('dragging-active');
    
    // 创建拖拽幽灵
    this.updateDragGhost();
    this.dragGhost.style.display = 'block';
    
    // 通知外部开始拖拽
    this.options.onDragStart(this.dragState.dragItem);
    
    // 高亮有效放置目标
    this.highlightValidDropTargets();
  }

  handleMouseMove(e) {
    if (!this.dragState.dragItem) return;

    this.dragState.currentX = e.clientX;
    this.dragState.currentY = e.clientY;

    // 检查是否开始拖拽
    if (!this.dragState.isDragging) {
      const distance = this.getDragDistance();
      if (distance > this.options.dragThreshold) {
        this.startDrag();
      }
    }

    if (this.dragState.isDragging) {
      this.updateDragPosition();
      this.updateDropTargetHighlight();
    }
  }

  handleTouchMove(e) {
    if (!this.dragState.dragItem) return;

    e.preventDefault();
    const touch = e.touches[0];
    this.dragState.currentX = touch.clientX;
    this.dragState.currentY = touch.clientY;

    if (!this.dragState.isDragging) {
      const distance = this.getDragDistance();
      if (distance > this.options.dragThreshold) {
        this.startDrag();
      }
    }

    if (this.dragState.isDragging) {
      this.updateDragPosition();
      this.updateDropTargetHighlight();
    }
  }

  handleMouseUp(e) {
    this.endDrag(e.clientX, e.clientY);
  }

  handleTouchEnd(e) {
    if (!this.dragState.dragItem) return;

    const touch = e.changedTouches[0];
    this.endDrag(touch.clientX, touch.clientY);
  }

  endDrag(x, y) {
    if (!this.dragState.dragItem) return;

    if (this.dragState.isDragging) {
      const dropTarget = this.findDropTarget(x, y);
      
      if (dropTarget && this.isValidDrop(this.dragState.dragItem, dropTarget)) {
        this.handleDrop(dropTarget, this.dragState.dragItem);
      }
    }

    this.cleanupDrag();
  }

  handleKeyDown(e) {
    if (e.key === 'Escape' && this.dragState.dragItem) {
      this.cleanupDrag();
    }
  }

  cleanupDrag() {
    if (this.dragState.dragElement) {
      this.dragState.dragElement.classList.remove('drag-source-active');
    }

    this.dragGhost.style.display = 'none';
    this.container.classList.remove('dragging-active');
    
    // 清除放置目标高亮
    this.clearDropTargetHighlights();

    // 通知外部拖拽结束
    if (this.dragState.isDragging) {
      this.options.onDragEnd();
    }

    this.dragState = {
      isDragging: false,
      dragItem: null,
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0,
      dragElement: null,
      dropTargets: [],
      validDropTargets: []
    };
  }

  findDragSource(element) {
    let current = element;
    while (current && current !== this.container) {
      if (current.classList.contains('drag-source')) {
        return current;
      }
      current = current.parentElement;
    }
    return null;
  }

  findDropTarget(x, y) {
    const element = document.elementFromPoint(x, y);
    if (!element) return null;

    let current = element;
    while (current && current !== this.container) {
      if (current.classList.contains('drop-target')) {
        return current;
      }
      current = current.parentElement;
    }
    return null;
  }

  getDragData(element) {
    const dragType = element.dataset.dragType;
    const dragId = element.dataset.dragId;
    const dragData = element.dataset.dragData;

    if (!dragType || !dragId) return null;

    try {
      return {
        type: dragType,
        id: dragId,
        data: dragData ? JSON.parse(dragData) : null,
        element: element
      };
    } catch (error) {
      console.error('解析拖拽数据失败:', error);
      return null;
    }
  }

  getDropData(element) {
    const dropType = element.dataset.dropType;
    const dropId = element.dataset.dropId;
    const dropData = element.dataset.dropData;

    if (!dropType) return null;

    try {
      return {
        type: dropType,
        id: dropId,
        data: dropData ? JSON.parse(dropData) : null,
        element: element
      };
    } catch (error) {
      console.error('解析放置数据失败:', error);
      return null;
    }
  }

  findDropTargets() {
    return Array.from(this.container.querySelectorAll('.drop-target'));
  }

  isValidDrop(dragItem, dropTarget) {
    const dropData = this.getDropData(dropTarget);
    if (!dropData) return false;

    // 检查拖拽类型和放置类型是否匹配
    const isCompatible = this.checkCompatibility(dragItem, dropData);
    if (!isCompatible) return false;

    // 检查业务逻辑（避免自连接等）
    return this.checkBusinessLogic(dragItem, dropData);
  }

  checkCompatibility(dragItem, dropData) {
    // 字段只能拖拽到字段
    if (dragItem.type === 'field' && dropData.type !== 'field') {
      return false;
    }

    // 表只能拖拽到表
    if (dragItem.type === 'table' && dropData.type !== 'table') {
      return false;
    }

    return true;
  }

  checkBusinessLogic(dragItem, dropData) {
    // 避免自连接
    if (dragItem.type === 'table' && dragItem.id === dropData.id) {
      return false;
    }

    // 避免字段自连接
    if (dragItem.type === 'field') {
      const dragTableId = dragItem.data?.tableId;
      const dropTableId = dropData.data?.tableId;
      const dragFieldName = dragItem.data?.name;
      const dropFieldName = dropData.data?.name;

      if (dragTableId === dropTableId && dragFieldName === dropFieldName) {
        return false;
      }
    }

    return true;
  }

  handleDrop(dropTarget, dragItem) {
    const dropData = this.getDropData(dropTarget);
    if (!dropData) return;

    this.options.onDrop(dropData, dragItem);
  }

  updateDragPosition() {
    if (!this.dragGhost || !this.dragState.isDragging) return;

    this.dragGhost.style.left = this.dragState.currentX + 'px';
    this.dragGhost.style.top = this.dragState.currentY + 'px';
  }

  updateDragGhost() {
    if (!this.dragState.dragItem) return;

    const content = this.generateDragGhostContent(this.dragState.dragItem);
    this.dragGhost.innerHTML = content;
  }

  generateDragGhostContent(dragItem) {
    switch (dragItem.type) {
      case 'table':
        return `
          <div class="drag-ghost-table">
            <strong>📊 ${dragItem.data?.name || dragItem.id}</strong>
            <div class="drag-ghost-info">数据表</div>
          </div>
        `;
      
      case 'field':
        return `
          <div class="drag-ghost-field">
            <strong>📋 ${dragItem.data?.name || dragItem.id}</strong>
            <div class="drag-ghost-info">${dragItem.data?.type || '字段'}</div>
          </div>
        `;
      
      case 'join':
        return `
          <div class="drag-ghost-join">
            <strong>🔗 连接</strong>
            <div class="drag-ghost-info">${dragItem.data?.joinType || 'JOIN'}</div>
          </div>
        `;
      
      default:
        return `<div class="drag-ghost-default">${dragItem.type}</div>`;
    }
  }

  highlightValidDropTargets() {
    if (!this.dragState.dragItem) return;

    this.dragState.validDropTargets = [];

    this.dragState.dropTargets.forEach(target => {
      if (this.isValidDrop(this.dragState.dragItem, target)) {
        target.classList.add('drop-target-valid');
        this.dragState.validDropTargets.push(target);
      } else {
        target.classList.add('drop-target-invalid');
      }
    });
  }

  updateDropTargetHighlight() {
    // 清除之前的高亮
    this.dragState.validDropTargets.forEach(target => {
      target.classList.remove('drop-target-active');
    });

    // 高亮当前悬停的放置目标
    const currentTarget = this.findDropTarget(this.dragState.currentX, this.dragState.currentY);
    if (currentTarget && this.dragState.validDropTargets.includes(currentTarget)) {
      currentTarget.classList.add('drop-target-active');
    }
  }

  clearDropTargetHighlights() {
    this.dragState.dropTargets.forEach(target => {
      target.classList.remove('drop-target-valid', 'drop-target-invalid', 'drop-target-active');
    });
  }

  getDragDistance() {
    const dx = this.dragState.currentX - this.dragState.startX;
    const dy = this.dragState.currentY - this.dragState.startY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // 公共API
  addDragSource(element, dragData) {
    element.classList.add('drag-source');
    element.draggable = false; // 禁用原生拖拽
    
    if (dragData) {
      element.dataset.dragType = dragData.type;
      element.dataset.dragId = dragData.id;
      element.dataset.dragData = JSON.stringify(dragData.data);
    }
  }

  addDropTarget(element, dropData) {
    element.classList.add('drop-target');
    
    if (dropData) {
      element.dataset.dropType = dropData.type;
      element.dataset.dropId = dropData.id;
      element.dataset.dropData = JSON.stringify(dropData.data);
    }
  }

  removeDragSource(element) {
    element.classList.remove('drag-source', 'drag-source-active');
    delete element.dataset.dragType;
    delete element.dataset.dragId;
    delete element.dataset.dragData;
  }

  removeDropTarget(element) {
    element.classList.remove('drop-target', 'drop-target-valid', 'drop-target-invalid', 'drop-target-active');
    delete element.dataset.dropType;
    delete element.dataset.dropId;
    delete element.dataset.dropData;
  }

  destroy() {
    if (this.dragGhost) {
      document.body.removeChild(this.dragGhost);
    }
  }
}

// 导出组件
window.DragAndDropManager = DragAndDropManager;