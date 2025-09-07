/**
 * 关系图谱组件
 * Relationship Graph Component
 */

class RelationshipGraph {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = {
      width: options.width || 800,
      height: options.height || 600,
      nodeWidth: options.nodeWidth || 180,
      nodeHeight: options.nodeHeight || 80,
      nodeSpacing: options.nodeSpacing || 50,
      layerSpacing: options.layerSpacing || 150,
      onNodeClick: options.onNodeClick || (() => {}),
      onEdgeClick: options.onEdgeClick || (() => {}),
      onNodeDrag: options.onNodeDrag || (() => {}),
      enableZoom: options.enableZoom !== false,
      enablePan: options.enablePan !== false,
      enableDrag: options.enableDrag !== false,
      ...options
    };

    this.svg = null;
    this.g = null;
    this.zoom = null;
    this.nodes = new Map();
    this.edges = new Map();
    this.selectedNode = null;
    this.selectedEdge = null;
    this.isDragging = false;
    this.dragNode = null;
    
    // 图形元素缓存
    this.nodeElements = new Map();
    this.edgeElements = new Map();
    
    this.init();
  }

  init() {
    this.render();
    this.setupSVG();
    this.setupZoom();
    this.setupEventListeners();
  }

  render() {
    this.container.className = 'relationship-graph-container';
    this.container.innerHTML = `
      <svg id="graph-svg" class="graph-svg">
        <defs>
          <!-- 箭头标记 -->
          <marker id="arrowhead" markerWidth="10" markerHeight="7" 
                  refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="#666" />
          </marker>
          
          <!-- 选中箭头标记 -->
          <marker id="arrowhead-selected" markerWidth="10" markerHeight="7" 
                  refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="#007bff" />
          </marker>
          
          <!-- 节点阴影滤镜 -->
          <filter id="node-shadow" height="130%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="3" />
            <feOffset dx="2" dy="2" result="offsetblur" />
            <feFlood flood-color="#000000" flood-opacity="0.1" />
            <feComposite in2="offsetblur" operator="in" />
            <feMerge>
              <feMergeNode />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        
        <!-- 连接线层 -->
        <g id="edges-layer" class="edges-layer"></g>
        
        <!-- 节点层 -->
        <g id="nodes-layer" class="nodes-layer"></g>
        
        <!-- 拖拽预览层 -->
        <g id="preview-layer" class="preview-layer"></g>
      </svg>
    `;

    this.svg = this.container.querySelector('#graph-svg');
    this.edgesLayer = this.container.querySelector('#edges-layer');
    this.nodesLayer = this.container.querySelector('#nodes-layer');
    this.previewLayer = this.container.querySelector('#preview-layer');
  }

  setupSVG() {
    // 设置SVG尺寸
    this.svg.setAttribute('width', '100%');
    this.svg.setAttribute('height', '100%');
    this.svg.setAttribute('viewBox', `0 0 ${this.options.width} ${this.options.height}`);
    
    // 创建主要的变换组
    this.g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.svg.appendChild(this.g);
  }

  setupZoom() {
    if (!this.options.enableZoom) return;

    let scale = 1;
    let translateX = 0;
    let translateY = 0;

    const updateTransform = () => {
      this.g.setAttribute('transform', `translate(${translateX},${translateY}) scale(${scale})`);
    };

    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      
      const rect = this.svg.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      
      // 计算缩放中心
      const svgX = (mouseX - translateX) / scale;
      const svgY = (mouseY - translateY) / scale;
      
      // 计算缩放比例
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      const newScale = Math.max(0.1, Math.min(5, scale * delta));
      
      // 调整平移以保持鼠标位置
      translateX = mouseX - svgX * newScale;
      translateY = mouseY - svgY * newScale;
      scale = newScale;
      
      updateTransform();
    });

    // 双击重置缩放
    this.svg.addEventListener('dblclick', () => {
      scale = 1;
      translateX = 0;
      translateY = 0;
      updateTransform();
    });
  }

  setupEventListeners() {
    // 节点拖拽支持
    if (this.options.enableDrag) {
      this.setupNodeDrag();
    }
  }

  setupNodeDrag() {
    let isDraggingNode = false;
    let dragNodeId = null;
    let dragOffset = { x: 0, y: 0 };

    this.svg.addEventListener('mousedown', (e) => {
      const nodeElement = e.target.closest('.table-node');
      if (!nodeElement) return;

      const nodeId = nodeElement.dataset.nodeId;
      const node = this.nodes.get(nodeId);
      if (!node) return;

      isDraggingNode = true;
      dragNodeId = nodeId;
      
      const rect = this.svg.getBoundingClientRect();
      dragOffset.x = (e.clientX - rect.left) - node.position.x;
      dragOffset.y = (e.clientY - rect.top) - node.position.y;
      
      nodeElement.classList.add('dragging');
      e.preventDefault();
    });

    this.svg.addEventListener('mousemove', (e) => {
      if (!isDraggingNode || !dragNodeId) return;

      const rect = this.svg.getBoundingClientRect();
      const newX = (e.clientX - rect.left) - dragOffset.x;
      const newY = (e.clientY - rect.top) - dragOffset.y;

      const node = this.nodes.get(dragNodeId);
      if (node) {
        node.position.x = newX;
        node.position.y = newY;
        this.updateNodePosition(dragNodeId);
        this.updateConnectedEdges(dragNodeId);
        this.options.onNodeDrag(dragNodeId, { x: newX, y: newY });
      }
    });

    this.svg.addEventListener('mouseup', () => {
      if (isDraggingNode && dragNodeId) {
        const nodeElement = this.container.querySelector(`[data-node-id="${dragNodeId}"]`);
        if (nodeElement) {
          nodeElement.classList.remove('dragging');
        }
      }
      
      isDraggingNode = false;
      dragNodeId = null;
    });
  }

  setData(data) {
    this.clear();
    
    if (data.tables) {
      data.tables.forEach(table => {
        this.addTable(table);
      });
    }

    if (data.joins) {
      data.joins.forEach(join => {
        this.addJoin(join);
      });
    }

    this.autoLayout();
    this.renderGraph();
  }

  addTable(table) {
    const node = {
      id: table.id,
      table: table,
      position: { x: 0, y: 0 },
      isSelected: false,
      isHighlighted: false
    };

    this.nodes.set(table.id, node);
  }

  addJoin(join) {
    const edge = {
      id: join.id,
      source: join.leftTable,
      target: join.rightTable,
      join: join,
      path: [],
      isSelected: false,
      isHighlighted: false
    };

    this.edges.set(join.id, edge);
  }

  autoLayout() {
    if (this.nodes.size === 0) return;

    // 简单的层次布局算法
    const layers = this.calculateLayers();
    this.positionNodes(layers);
  }

  calculateLayers() {
    const layers = [];
    const visited = new Set();
    const inDegree = new Map();

    // 计算入度
    this.nodes.forEach((node, id) => {
      inDegree.set(id, 0);
    });

    this.edges.forEach(edge => {
      inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    });

    // 拓扑排序
    let currentLayer = [];
    inDegree.forEach((degree, id) => {
      if (degree === 0) {
        currentLayer.push(id);
      }
    });

    while (currentLayer.length > 0) {
      layers.push(currentLayer);
      const nextLayer = [];

      currentLayer.forEach(nodeId => {
        visited.add(nodeId);
        
        this.edges.forEach(edge => {
          if (edge.source === nodeId) {
            const newDegree = inDegree.get(edge.target) - 1;
            inDegree.set(edge.target, newDegree);
            
            if (newDegree === 0 && !visited.has(edge.target)) {
              nextLayer.push(edge.target);
            }
          }
        });
      });

      currentLayer = nextLayer;
    }

    // 处理孤立节点
    this.nodes.forEach((node, id) => {
      if (!visited.has(id)) {
        if (layers.length === 0) {
          layers.push([]);
        }
        layers[0].push(id);
      }
    });

    return layers;
  }

  positionNodes(layers) {
    const layerHeight = this.options.layerSpacing;
    const nodeSpacing = this.options.nodeSpacing;
    
    layers.forEach((layer, layerIndex) => {
      const y = (layerIndex + 0.5) * layerHeight;
      const totalWidth = layer.length * this.options.nodeWidth + (layer.length - 1) * nodeSpacing;
      const startX = (this.options.width - totalWidth) / 2;

      layer.forEach((nodeId, nodeIndex) => {
        const x = startX + nodeIndex * (this.options.nodeWidth + nodeSpacing) + this.options.nodeWidth / 2;
        const node = this.nodes.get(nodeId);
        if (node) {
          node.position = { x, y };
        }
      });
    });
  }

  renderGraph() {
    this.renderEdges();
    this.renderNodes();
  }

  renderNodes() {
    this.nodesLayer.innerHTML = '';
    this.nodeElements.clear();

    this.nodes.forEach((node, nodeId) => {
      const nodeElement = this.createNodeElement(node);
      this.nodesLayer.appendChild(nodeElement);
      this.nodeElements.set(nodeId, nodeElement);
    });
  }

  createNodeElement(node) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.classList.add('table-node');
    g.dataset.nodeId = node.id;

    // 节点背景
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', node.position.x - this.options.nodeWidth / 2);
    rect.setAttribute('y', node.position.y - this.options.nodeHeight / 2);
    rect.setAttribute('width', this.options.nodeWidth);
    rect.setAttribute('height', this.options.nodeHeight);
    rect.setAttribute('rx', 8);
    rect.setAttribute('fill', '#ffffff');
    rect.setAttribute('stroke', '#ddd');
    rect.setAttribute('stroke-width', 2);
    rect.setAttribute('filter', 'url(#node-shadow)');

    // 表名文本
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', node.position.x);
    text.setAttribute('y', node.position.y - 15);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '14');
    text.setAttribute('font-weight', 'bold');
    text.setAttribute('fill', '#333');
    text.textContent = this.truncateTableName(node.table.name);

    // 字段数文本
    const fieldCount = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    fieldCount.setAttribute('x', node.position.x);
    fieldCount.setAttribute('y', node.position.y + 5);
    fieldCount.setAttribute('text-anchor', 'middle');
    fieldCount.setAttribute('font-size', '12');
    fieldCount.setAttribute('fill', '#666');
    fieldCount.textContent = `${node.table.fields?.length || 0} 字段`;

    // 行数文本
    const rowCount = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    rowCount.setAttribute('x', node.position.x);
    rowCount.setAttribute('y', node.position.y + 25);
    rowCount.setAttribute('text-anchor', 'middle');
    rowCount.setAttribute('font-size', '12');
    rowCount.setAttribute('fill', '#999');
    rowCount.textContent = this.formatRowCount(node.table.rowCount);

    g.appendChild(rect);
    g.appendChild(text);
    g.appendChild(fieldCount);
    g.appendChild(rowCount);

    // 添加点击事件
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      this.selectNode(nodeId);
      this.options.onNodeClick(node);
    });

    return g;
  }

  renderEdges() {
    this.edgesLayer.innerHTML = '';
    this.edgeElements.clear();

    this.edges.forEach((edge, edgeId) => {
      const edgeElement = this.createEdgeElement(edge);
      this.edgesLayer.appendChild(edgeElement);
      this.edgeElements.set(edgeId, edgeElement);
    });
  }

  createEdgeElement(edge) {
    const sourceNode = this.nodes.get(edge.source);
    const targetNode = this.nodes.get(edge.target);
    
    if (!sourceNode || !targetNode) return null;

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.classList.add('table-edge');
    g.dataset.edgeId = edge.id;

    // 计算连接点
    const startPoint = this.getConnectionPoint(sourceNode.position, targetNode.position, 'source');
    const endPoint = this.getConnectionPoint(targetNode.position, sourceNode.position, 'target');

    // 创建路径
    const path = this.createConnectionPath(startPoint, endPoint);
    edge.path = path;

    const pathElement = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pathElement.setAttribute('d', this.pathToString(path));
    pathElement.setAttribute('fill', 'none');
    pathElement.setAttribute('stroke', '#666');
    pathElement.setAttribute('stroke-width', 2);
    pathElement.setAttribute('marker-end', 'url(#arrowhead)');

    // 连接类型标签
    const midPoint = path[Math.floor(path.length / 2)];
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', midPoint.x);
    label.setAttribute('y', midPoint.y - 10);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('font-size', '11');
    label.setAttribute('font-weight', 'bold');
    label.setAttribute('fill', '#333');
    label.textContent = edge.join.joinType;

    // 背景矩形
    const labelBBox = label.getBBox();
    const labelBg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    labelBg.setAttribute('x', labelBBox.x - 4);
    labelBg.setAttribute('y', labelBBox.y - 2);
    labelBg.setAttribute('width', labelBBox.width + 8);
    labelBg.setAttribute('height', labelBBox.height + 4);
    labelBg.setAttribute('fill', 'white');
    labelBg.setAttribute('stroke', '#ddd');
    labelBg.setAttribute('rx', 3);

    g.appendChild(pathElement);
    g.insertBefore(labelBg, g.firstChild);
    g.appendChild(label);

    // 添加点击事件
    g.addEventListener('click', (e) => {
      e.stopPropagation();
      this.selectEdge(edge.id);
      this.options.onEdgeClick(edge);
    });

    return g;
  }

  getConnectionPoint(fromPos, toPos, type) {
    const dx = toPos.x - fromPos.x;
    const dy = toPos.y - fromPos.y;
    const angle = Math.atan2(dy, dx);

    const nodeWidth = this.options.nodeWidth;
    const nodeHeight = this.options.nodeHeight;

    let offsetX, offsetY;

    if (type === 'source') {
      // 从源节点的右边缘出发
      offsetX = nodeWidth / 2;
      offsetY = 0;
    } else {
      // 到目标节点的左边缘
      offsetX = -nodeWidth / 2;
      offsetY = 0;
    }

    // 旋转偏移量
    const rotatedOffsetX = offsetX * Math.cos(angle) - offsetY * Math.sin(angle);
    const rotatedOffsetY = offsetX * Math.sin(angle) + offsetY * Math.cos(angle);

    return {
      x: fromPos.x + rotatedOffsetX,
      y: fromPos.y + rotatedOffsetY
    };
  }

  createConnectionPath(start, end) {
    // 使用贝塞尔曲线创建平滑连接
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    // 控制点偏移量
    const controlOffset = Math.min(distance * 0.3, 100);
    
    const path = [
      start,
      { 
        x: start.x + controlOffset, 
        y: start.y 
      },
      { 
        x: end.x - controlOffset, 
        y: end.y 
      },
      end
    ];

    return path;
  }

  pathToString(path) {
    if (path.length < 2) return '';
    
    let d = `M ${path[0].x} ${path[0].y}`;
    
    if (path.length === 4) {
      // 贝塞尔曲线
      d += ` C ${path[1].x} ${path[1].y}, ${path[2].x} ${path[2].y}, ${path[3].x} ${path[3].y}`;
    } else {
      // 直线
      path.slice(1).forEach(point => {
        d += ` L ${point.x} ${point.y}`;
      });
    }
    
    return d;
  }

  updateNodePosition(nodeId) {
    const node = this.nodes.get(nodeId);
    const element = this.nodeElements.get(nodeId);
    
    if (node && element) {
      const rect = element.querySelector('rect');
      const texts = element.querySelectorAll('text');
      
      rect.setAttribute('x', node.position.x - this.options.nodeWidth / 2);
      rect.setAttribute('y', node.position.y - this.options.nodeHeight / 2);
      
      texts.forEach(text => {
        const currentX = parseFloat(text.getAttribute('x'));
        const currentY = parseFloat(text.getAttribute('y'));
        
        if (currentX === node.position.x) {
          // 这是居中的文本
          text.setAttribute('x', node.position.x);
          text.setAttribute('y', node.position.y + (currentY - node.position.y));
        }
      });
    }
  }

  updateConnectedEdges(nodeId) {
    this.edges.forEach((edge, edgeId) => {
      if (edge.source === nodeId || edge.target === nodeId) {
        const element = this.edgeElements.get(edgeId);
        if (element) {
          const newElement = this.createEdgeElement(edge);
          this.edgesLayer.replaceChild(newElement, element);
          this.edgeElements.set(edgeId, newElement);
        }
      }
    });
  }

  selectNode(nodeId) {
    // 清除之前的选择
    this.clearSelection();
    
    const node = this.nodes.get(nodeId);
    const element = this.nodeElements.get(nodeId);
    
    if (node && element) {
      node.isSelected = true;
      this.selectedNode = nodeId;
      
      // 高亮节点
      element.classList.add('selected');
      const rect = element.querySelector('rect');
      rect.setAttribute('stroke', '#007bff');
      rect.setAttribute('stroke-width', '3');
      
      // 高亮相关连接
      this.highlightConnectedEdges(nodeId);
    }
  }

  selectEdge(edgeId) {
    this.clearSelection();
    
    const edge = this.edges.get(edgeId);
    const element = this.edgeElements.get(edgeId);
    
    if (edge && element) {
      edge.isSelected = true;
      this.selectedEdge = edgeId;
      
      // 高亮连接线
      element.classList.add('selected');
      const path = element.querySelector('path');
      path.setAttribute('stroke', '#007bff');
      path.setAttribute('stroke-width', '3');
      path.setAttribute('marker-end', 'url(#arrowhead-selected)');
    }
  }

  highlightConnectedEdges(nodeId) {
    this.edges.forEach((edge, edgeId) => {
      if (edge.source === nodeId || edge.target === nodeId) {
        const element = this.edgeElements.get(edgeId);
        if (element) {
          element.classList.add('highlighted');
          const path = element.querySelector('path');
          path.setAttribute('stroke', '#007bff');
          path.setAttribute('stroke-width', '2');
        }
      }
    });
  }

  clearSelection() {
    // 清除节点选择
    if (this.selectedNode) {
      const node = this.nodes.get(this.selectedNode);
      const element = this.nodeElements.get(this.selectedNode);
      
      if (node && element) {
        node.isSelected = false;
        element.classList.remove('selected');
        const rect = element.querySelector('rect');
        rect.setAttribute('stroke', '#ddd');
        rect.setAttribute('stroke-width', '2');
      }
      
      this.selectedNode = null;
    }

    // 清除边选择
    if (this.selectedEdge) {
      const edge = this.edges.get(this.selectedEdge);
      const element = this.edgeElements.get(this.selectedEdge);
      
      if (edge && element) {
        edge.isSelected = false;
        element.classList.remove('selected');
        const path = element.querySelector('path');
        path.setAttribute('stroke', '#666');
        path.setAttribute('stroke-width', '2');
        path.setAttribute('marker-end', 'url(#arrowhead)');
      }
      
      this.selectedEdge = null;
    }

    // 清除高亮
    this.clearHighlights();
  }

  clearHighlights() {
    this.edges.forEach((edge, edgeId) => {
      const element = this.edgeElements.get(edgeId);
      if (element) {
        element.classList.remove('highlighted');
        if (!edge.isSelected) {
          const path = element.querySelector('path');
          path.setAttribute('stroke', '#666');
          path.setAttribute('stroke-width', '2');
        }
      }
    });
  }

  clear() {
    this.nodes.clear();
    this.edges.clear();
    this.nodeElements.clear();
    this.edgeElements.clear();
    this.selectedNode = null;
    this.selectedEdge = null;
    
    if (this.nodesLayer) this.nodesLayer.innerHTML = '';
    if (this.edgesLayer) this.edgesLayer.innerHTML = '';
    if (this.previewLayer) this.previewLayer.innerHTML = '';
  }

  truncateTableName(name) {
    return name.length > 20 ? name.substring(0, 17) + '...' : name;
  }

  formatRowCount(count) {
    if (count === undefined || count === null) return '';
    if (count >= 1000000) return (count / 1000000).toFixed(1) + 'M rows';
    if (count >= 1000) return (count / 1000).toFixed(1) + 'K rows';
    return count + ' rows';
  }

  // 公共API
  zoomIn() {
    const event = new WheelEvent('wheel', { deltaY: -100 });
    this.svg.dispatchEvent(event);
  }

  zoomOut() {
    const event = new WheelEvent('wheel', { deltaY: 100 });
    this.svg.dispatchEvent(event);
  }

  fitToView() {
    if (this.nodes.size === 0) return;

    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;

    this.nodes.forEach(node => {
      const x = node.position.x;
      const y = node.position.y;
      
      minX = Math.min(minX, x - this.options.nodeWidth / 2);
      minY = Math.min(minY, y - this.options.nodeHeight / 2);
      maxX = Math.max(maxX, x + this.options.nodeWidth / 2);
      maxY = Math.max(maxY, y + this.options.nodeHeight / 2);
    });

    const padding = 50;
    const contentWidth = maxX - minX + 2 * padding;
    const contentHeight = maxY - minY + 2 * padding;

    const containerWidth = this.container.clientWidth;
    const containerHeight = this.container.clientHeight;

    const scale = Math.min(containerWidth / contentWidth, containerHeight / contentHeight);
    const translateX = (containerWidth - contentWidth * scale) / 2 - minX * scale + padding * scale;
    const translateY = (containerHeight - contentHeight * scale) / 2 - minY * scale + padding * scale;

    this.g.setAttribute('transform', `translate(${translateX},${translateY}) scale(${scale})`);
  }

  resetLayout() {
    this.autoLayout();
    this.renderGraph();
  }

  destroy() {
    this.clear();
    if (this.container) {
      this.container.innerHTML = '';
    }
  }
}

// 导出组件
window.RelationshipGraph = RelationshipGraph;