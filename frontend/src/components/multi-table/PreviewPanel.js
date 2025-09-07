/**
 * 预览面板组件
 * Preview Panel Component
 */

class PreviewPanel {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = {
      onPreviewRefresh: options.onPreviewRefresh || (() => {}),
      maxPreviewRows: options.maxPreviewRows || 100,
      enableColumnResize: options.enableColumnResize !== false,
      enableSorting: options.enableSorting !== false,
      enableFiltering: options.enableFiltering !== false,
      showRowNumbers: options.showRowNumbers !== false,
      showColumnStats: options.showColumnStats !== false,
      ...options
    };

    this.previewData = null;
    this.filteredData = null;
    this.sortConfig = { column: null, direction: 'asc' };
    this.filterText = '';
    this.currentPage = 1;
    this.rowsPerPage = 20;

    this.init();
  }

  init() {
    this.render();
    this.setupEventListeners();
  }

  render() {
    this.container.className = 'preview-panel';
    this.container.innerHTML = `
      <div class="preview-header">
        <h3>结果预览</h3>
        <div class="preview-controls">
          <div class="preview-limit">
            <label>显示行数:</label>
            <select id="preview-limit-select">
              <option value="10">10行</option>
              <option value="20" selected>20行</option>
              <option value="50">50行</option>
              <option value="100">100行</option>
            </select>
          </div>
          <div class="preview-actions">
            <button id="refresh-preview-btn" class="secondary small">🔄 刷新</button>
            <button id="export-preview-btn" class="secondary small">📥 导出</button>
            <button id="copy-preview-btn" class="secondary small">📋 复制</button>
          </div>
        </div>
      </div>

      <div class="preview-toolbar">
        <div class="preview-search">
          <input type="text" id="preview-search-input" placeholder="搜索预览数据..." />
          <button id="clear-preview-search" class="secondary small">清除</button>
        </div>
        
        <div class="preview-stats">
          <span id="preview-stats-text">显示 0 / 0 行</span>
          <span id="preview-columns-text">0 列</span>
        </div>
      </div>

      <div class="preview-content">
        <div id="no-preview-data" class="no-preview-data">
          <div class="message-icon">📊</div>
          <div class="message-text">暂无预览数据</div>
          <div class="message-hint">请先执行连接预览操作</div>
        </div>
        
        <div id="preview-table-container" class="preview-table-container" style="display: none;">
          <table id="preview-table" class="preview-table">
            <thead id="preview-thead">
              <!-- 表头将在这里动态生成 -->
            </thead>
            <tbody id="preview-tbody">
              <!-- 数据行将在这里动态生成 -->
            </tbody>
          </table>
        </div>
      </div>

      <div class="preview-pagination" id="preview-pagination" style="display: none;">
        <div class="pagination-info">
          <span id="pagination-info-text">第 0-0 行，共 0 行</span>
        </div>
        <div class="pagination-controls">
          <button id="first-page-btn" class="secondary small">⏮️</button>
          <button id="prev-page-btn" class="secondary small">⬅️</button>
          <span id="page-info">第 0 页，共 0 页</span>
          <button id="next-page-btn" class="secondary small">➡️</button>
          <button id="last-page-btn" class="secondary small">⏭️</button>
        </div>
        <div class="page-size-control">
          <label>每页:</label>
          <select id="page-size-select">
            <option value="10">10</option>
            <option value="20" selected>20</option>
            <option value="50">50</option>
          </select>
        </div>
      </div>

      <div class="preview-column-stats" id="preview-column-stats" style="display: none;">
        <div class="column-stats-header">
          <h4>列统计信息</h4>
          <button id="close-column-stats" class="secondary small">关闭</button>
        </div>
        <div id="column-stats-content" class="column-stats-content">
          <!-- 列统计信息将在这里显示 -->
        </div>
      </div>
    `;

    this.setupEventListeners();
  }

  setupEventListeners() {
    // 刷新预览
    this.container.querySelector('#refresh-preview-btn').addEventListener('click', () => {
      this.options.onPreviewRefresh();
    });

    // 导出预览
    this.container.querySelector('#export-preview-btn').addEventListener('click', () => {
      this.exportPreviewData();
    });

    // 复制预览
    this.container.querySelector('#copy-preview-btn').addEventListener('click', () => {
      this.copyPreviewData();
    });

    // 搜索功能
    const searchInput = this.container.querySelector('#preview-search-input');
    searchInput.addEventListener('input', (e) => {
      this.filterText = e.target.value;
      this.applyFiltersAndSorting();
    });

    this.container.querySelector('#clear-preview-search').addEventListener('click', () => {
      searchInput.value = '';
      this.filterText = '';
      this.applyFiltersAndSorting();
    });

    // 显示行数变更
    this.container.querySelector('#preview-limit-select').addEventListener('change', (e) => {
      this.options.maxPreviewRows = parseInt(e.target.value);
      this.options.onPreviewRefresh();
    });

    // 分页控制
    this.container.querySelector('#first-page-btn').addEventListener('click', () => {
      this.goToPage(1);
    });

    this.container.querySelector('#prev-page-btn').addEventListener('click', () => {
      this.goToPage(this.currentPage - 1);
    });

    this.container.querySelector('#next-page-btn').addEventListener('click', () => {
      this.goToPage(this.currentPage + 1);
    });

    this.container.querySelector('#last-page-btn').addEventListener('click', () => {
      const totalPages = Math.ceil(this.getFilteredData().length / this.rowsPerPage);
      this.goToPage(totalPages);
    });

    // 每页行数变更
    this.container.querySelector('#page-size-select').addEventListener('change', (e) => {
      this.rowsPerPage = parseInt(e.target.value);
      this.currentPage = 1;
      this.renderTable();
    });

    // 关闭列统计
    this.container.querySelector('#close-column-stats').addEventListener('click', () => {
      this.hideColumnStats();
    });
  }

  setPreviewData(previewData) {
    this.previewData = previewData;
    this.filteredData = null;
    this.currentPage = 1;
    this.sortConfig = { column: null, direction: 'asc' };
    this.filterText = '';
    
    if (previewData) {
      this.showPreviewData();
    } else {
      this.hidePreviewData();
    }
  }

  showPreviewData() {
    this.container.querySelector('#no-preview-data').style.display = 'none';
    this.container.querySelector('#preview-table-container').style.display = 'block';
    this.container.querySelector('#preview-pagination').style.display = 'flex';
    
    this.renderTable();
    this.updateStats();
  }

  hidePreviewData() {
    this.container.querySelector('#no-preview-data').style.display = 'block';
    this.container.querySelector('#preview-table-container').style.display = 'none';
    this.container.querySelector('#preview-pagination').style.display = 'none';
    this.container.querySelector('#preview-column-stats').style.display = 'none';
  }

  renderTable() {
    if (!this.previewData) return;

    const data = this.getFilteredData();
    const columns = this.previewData.columns || [];
    const startIndex = (this.currentPage - 1) * this.rowsPerPage;
    const endIndex = startIndex + this.rowsPerPage;
    const pageData = data.slice(startIndex, endIndex);

    this.renderTableHeader(columns);
    this.renderTableBody(pageData, columns);
    this.updatePagination(data.length);
  }

  renderTableHeader(columns) {
    const thead = this.container.querySelector('#preview-thead');
    
    const headerRow = columns.map((column, index) => {
      const isSorted = this.sortConfig.column === index;
      const sortIcon = isSorted ? (this.sortConfig.direction === 'asc' ? '▲' : '▼') : '⇅';
      
      return `
        <th class="preview-header-cell ${isSorted ? 'sorted' : ''}" data-column-index="${index}">
          <div class="header-content">
            <span class="column-name">${column.name}</span>
            <span class="sort-icon" title="点击排序">${sortIcon}</span>
            <button class="column-stats-btn" data-column-index="${index}" title="列统计">📊</button>
          </div>
        </th>
      `;
    }).join('');

    thead.innerHTML = `
      <tr>
        ${this.options.showRowNumbers ? '<th class="row-number-header">#</th>' : ''}
        ${headerRow}
      </tr>
    `;

    this.setupHeaderListeners();
  }

  renderTableBody(data, columns) {
    const tbody = this.container.querySelector('#preview-tbody');
    
    if (data.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="${columns.length + (this.options.showRowNumbers ? 1 : 0)}" class="no-data-cell">
            没有符合条件的数据
          </td>
        </tr>
      `;
      return;
    }

    const rowsHtml = data.map((row, rowIndex) => {
      const cells = row.map((cell, cellIndex) => {
        const column = columns[cellIndex];
        const displayValue = this.formatCellValue(cell, column);
        const cellClass = this.getCellClass(cell, column);
        
        return `<td class="preview-data-cell ${cellClass}" title="${this.getCellTitle(cell, column)}">
                 ${displayValue}
               </td>`;
      }).join('');

      const rowNumber = this.options.showRowNumbers ? 
        `<td class="row-number-cell">${(this.currentPage - 1) * this.rowsPerPage + rowIndex + 1}</td>` : '';

      return `<tr class="preview-data-row">
               ${rowNumber}
               ${cells}
             </tr>`;
    }).join('');

    tbody.innerHTML = rowsHtml;
  }

  setupHeaderListeners() {
    // 排序功能
    this.container.querySelectorAll('.preview-header-cell').forEach(header => {
      header.addEventListener('click', (e) => {
        if (e.target.classList.contains('column-stats-btn')) return;
        
        const columnIndex = parseInt(header.dataset.columnIndex);
        this.sortByColumn(columnIndex);
      });
    });

    // 列统计按钮
    this.container.querySelectorAll('.column-stats-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const columnIndex = parseInt(btn.dataset.columnIndex);
        this.showColumnStats(columnIndex);
      });
    });
  }

  formatCellValue(cell, column) {
    if (cell === null || cell === undefined) {
      return '<span class="null-value">NULL</span>';
    }
    
    if (cell === '') {
      return '<span class="empty-value">(空)</span>';
    }

    // 根据数据类型格式化
    switch (column.type) {
      case 'number':
        return this.formatNumber(cell);
      case 'date':
        return this.formatDate(cell);
      case 'boolean':
        return cell ? '是' : '否';
      default:
        // 字符串截断显示
        const str = String(cell);
        if (str.length > 50) {
          return str.substring(0, 47) + '...';
        }
        return this.escapeHtml(str);
    }
  }

  formatNumber(num) {
    if (typeof num !== 'number') return num;
    
    // 处理小数
    if (num % 1 !== 0) {
      return num.toFixed(2);
    }
    
    // 大数字格式化
    if (Math.abs(num) >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    } else if (Math.abs(num) >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    
    return num.toLocaleString();
  }

  formatDate(dateStr) {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('zh-CN');
    } catch {
      return dateStr;
    }
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  getCellClass(cell, column) {
    let classes = [];
    
    if (cell === null || cell === undefined) {
      classes.push('null-cell');
    } else if (cell === '') {
      classes.push('empty-cell');
    }
    
    // 根据列类型添加样式
    switch (column.type) {
      case 'number':
        classes.push('number-cell');
        if (typeof cell === 'number') {
          if (cell > 0) classes.push('positive-number');
          else if (cell < 0) classes.push('negative-number');
        }
        break;
      case 'date':
        classes.push('date-cell');
        break;
      case 'boolean':
        classes.push('boolean-cell');
        break;
    }
    
    return classes.join(' ');
  }

  getCellTitle(cell, column) {
    if (cell === null || cell === undefined) return 'NULL';
    if (cell === '') return '空值';
    
    const str = String(cell);
    if (str.length > 50) {
      return str; // 显示完整值作为标题
    }
    
    return '';
  }

  sortByColumn(columnIndex) {
    if (!this.options.enableSorting) return;

    const currentColumn = this.sortConfig.column;
    let direction = 'asc';
    
    if (currentColumn === columnIndex) {
      direction = this.sortConfig.direction === 'asc' ? 'desc' : 'asc';
    }
    
    this.sortConfig = { column: columnIndex, direction };
    this.applyFiltersAndSorting();
  }

  applyFiltersAndSorting() {
    if (!this.previewData) return;

    let data = [...this.previewData.rows];
    const columns = this.previewData.columns || [];

    // 应用文本过滤
    if (this.filterText) {
      const searchLower = this.filterText.toLowerCase();
      data = data.filter(row => {
        return row.some(cell => {
          const cellStr = String(cell || '').toLowerCase();
          return cellStr.includes(searchLower);
        });
      });
    }

    // 应用排序
    if (this.sortConfig.column !== null) {
      const sortColumn = this.sortConfig.column;
      const sortDirection = this.sortConfig.direction;
      
      data.sort((a, b) => {
        const aVal = a[sortColumn];
        const bVal = b[sortColumn];
        
        // 处理null值
        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;
        
        // 根据列类型进行排序
        const column = columns[sortColumn];
        let comparison = 0;
        
        switch (column.type) {
          case 'number':
            comparison = Number(aVal) - Number(bVal);
            break;
          case 'date':
            comparison = new Date(aVal) - new Date(bVal);
            break;
          default:
            comparison = String(aVal).localeCompare(String(bVal));
        }
        
        return sortDirection === 'asc' ? comparison : -comparison;
      });
    }

    this.filteredData = data;
    this.currentPage = 1;
    this.renderTable();
  }

  getFilteredData() {
    if (this.filteredData !== null) {
      return this.filteredData;
    }
    return this.previewData ? this.previewData.rows : [];
  }

  updatePagination(totalRows) {
    const totalPages = Math.ceil(totalRows / this.rowsPerPage);
    
    // 更新分页信息
    const startRow = (this.currentPage - 1) * this.rowsPerPage + 1;
    const endRow = Math.min(this.currentPage * this.rowsPerPage, totalRows);
    
    this.container.querySelector('#pagination-info-text').textContent = 
      `第 ${startRow}-${endRow} 行，共 ${totalRows} 行`;
    
    this.container.querySelector('#page-info').textContent = 
      `第 ${this.currentPage} 页，共 ${totalPages} 页`;
    
    // 更新按钮状态
    this.container.querySelector('#first-page-btn').disabled = this.currentPage <= 1;
    this.container.querySelector('#prev-page-btn').disabled = this.currentPage <= 1;
    this.container.querySelector('#next-page-btn').disabled = this.currentPage >= totalPages;
    this.container.querySelector('#last-page-btn').disabled = this.currentPage >= totalPages;
  }

  goToPage(page) {
    const totalPages = Math.ceil(this.getFilteredData().length / this.rowsPerPage);
    
    if (page < 1 || page > totalPages) return;
    
    this.currentPage = page;
    this.renderTable();
  }

  showColumnStats(columnIndex) {
    if (!this.previewData || !this.options.showColumnStats) return;

    const column = this.previewData.columns[columnIndex];
    const data = this.getFilteredData();
    const columnData = data.map(row => row[columnIndex]);
    
    const stats = this.calculateColumnStats(columnData, column);
    this.renderColumnStats(column, stats);
  }

  calculateColumnStats(columnData, column) {
    const nonNullData = columnData.filter(val => val !== null && val !== undefined && val !== '');
    const nullCount = columnData.length - nonNullData.length;
    const uniqueValues = new Set(nonNullData);
    
    const stats = {
      totalCount: columnData.length,
      nonNullCount: nonNullData.length,
      nullCount: nullCount,
      uniqueCount: uniqueValues.size,
      nullPercentage: ((nullCount / columnData.length) * 100).toFixed(1),
      uniquePercentage: ((uniqueValues.size / nonNullData.length) * 100).toFixed(1)
    };

    // 根据数据类型计算额外统计
    switch (column.type) {
      case 'number':
        const numbers = nonNullData.map(Number).filter(n => !isNaN(n));
        if (numbers.length > 0) {
          stats.min = Math.min(...numbers);
          stats.max = Math.max(...numbers);
          stats.avg = numbers.reduce((a, b) => a + b, 0) / numbers.length;
          stats.sum = numbers.reduce((a, b) => a + b, 0);
        }
        break;
      
      case 'string':
        const stringLengths = nonNullData.map(str => String(str).length);
        stats.avgLength = (stringLengths.reduce((a, b) => a + b, 0) / stringLengths.length).toFixed(1);
        stats.maxLength = Math.max(...stringLengths);
        stats.minLength = Math.min(...stringLengths);
        break;
    }

    return stats;
  }

  renderColumnStats(column, stats) {
    const panel = this.container.querySelector('#preview-column-stats');
    const content = this.container.querySelector('#column-stats-content');
    
    panel.style.display = 'block';

    let statsHtml = `
      <div class="column-stats-basic">
        <h5>${column.name} (${column.type})</h5>
        <div class="stat-row">
          <span class="stat-label">总行数:</span>
          <span class="stat-value">${stats.totalCount.toLocaleString()}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">非空值:</span>
          <span class="stat-value">${stats.nonNullCount.toLocaleString()} (${(100 - stats.nullPercentage).toFixed(1)}%)</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">空值:</span>
          <span class="stat-value">${stats.nullCount.toLocaleString()} (${stats.nullPercentage}%)</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">唯一值:</span>
          <span class="stat-value">${stats.uniqueCount.toLocaleString()} (${stats.uniquePercentage}%)</span>
        </div>
      </div>
    `;

    // 根据类型添加额外统计
    if (stats.min !== undefined) {
      statsHtml += `
        <div class="column-stats-numeric">
          <h6>数值统计</h6>
          <div class="stat-row">
            <span class="stat-label">最小值:</span>
            <span class="stat-value">${stats.min.toLocaleString()}</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">最大值:</span>
            <span class="stat-value">${stats.max.toLocaleString()}</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">平均值:</span>
            <span class="stat-value">${stats.avg.toFixed(2)}</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">总和:</span>
            <span class="stat-value">${stats.sum.toLocaleString()}</span>
          </div>
        </div>
      `;
    } else if (stats.avgLength !== undefined) {
      statsHtml += `
        <div class="column-stats-string">
          <h6>字符串统计</h6>
          <div class="stat-row">
            <span class="stat-label">平均长度:</span>
            <span class="stat-value">${stats.avgLength}</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">最小长度:</span>
            <span class="stat-value">${stats.minLength}</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">最大长度:</span>
            <span class="stat-value">${stats.maxLength}</span>
          </div>
        </div>
      `;
    }

    content.innerHTML = statsHtml;
  }

  hideColumnStats() {
    this.container.querySelector('#preview-column-stats').style.display = 'none';
  }

  exportPreviewData() {
    if (!this.previewData) {
      alert('没有可导出的数据');
      return;
    }

    const data = this.getFilteredData();
    const columns = this.previewData.columns || [];
    
    // 构建CSV内容
    const headers = columns.map(col => col.name).join(',');
    const rows = data.map(row => {
      return row.map(cell => {
        const value = cell === null || cell === undefined ? '' : String(cell);
        // 处理包含逗号的值
        return value.includes(',') ? `"${value}"` : value;
      }).join(',');
    }).join('\n');
    
    const csvContent = headers + '\n' + rows;
    
    // 创建下载链接
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `preview-data-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    
    URL.revokeObjectURL(url);
  }

  copyPreviewData() {
    if (!this.previewData) {
      alert('没有可复制的数据');
      return;
    }

    const data = this.getFilteredData();
    const columns = this.previewData.columns || [];
    
    // 构建制表符分隔的文本
    const headers = columns.map(col => col.name).join('\t');
    const rows = data.map(row => {
      return row.map(cell => {
        const value = cell === null || cell === undefined ? '' : String(cell);
        return value.replace(/\t/g, ' '); // 替换制表符避免格式问题
      }).join('\t');
    }).join('\n');
    
    const textContent = headers + '\n' + rows;
    
    // 复制到剪贴板
    navigator.clipboard.writeText(textContent).then(() => {
      alert('数据已复制到剪贴板');
    }).catch(err => {
      console.error('复制失败:', err);
      alert('复制失败，请手动复制');
    });
  }

  updateStats() {
    if (!this.previewData) return;

    const data = this.getFilteredData();
    const columns = this.previewData.columns || [];
    
    this.container.querySelector('#preview-stats-text').textContent = 
      `显示 ${data.length} / ${this.previewData.rowCount} 行`;
    
    this.container.querySelector('#preview-columns-text').textContent = 
      `${columns.length} 列`;
  }

  refresh() {
    if (this.previewData) {
      this.renderTable();
    }
  }

  destroy() {
    this.container.innerHTML = '';
  }
}

// 导出组件
window.PreviewPanel = PreviewPanel;