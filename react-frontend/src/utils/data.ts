import type { FieldInfo, ComputedField } from '@/types';

export function flattenObject(obj: any, prefix = ''): Record<string, any> {
  const flattened: Record<string, any> = {};
  
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const newKey = prefix ? `${prefix}.${key}` : key;
      const value = obj[key];
      
      if (value === null || value === undefined) {
        flattened[newKey] = null;
      } else if (Array.isArray(value)) {
        flattened[newKey] = value.length;
      } else if (typeof value === 'object' && !(value instanceof Date)) {
        Object.assign(flattened, flattenObject(value, newKey));
      } else {
        flattened[newKey] = value;
      }
    }
  }
  
  return flattened;
}

export function discoverFields(data: any[]): FieldInfo[] {
  const fields = new Map<string, FieldInfo>();
  
  data.forEach((item, index) => {
    const flattened = flattenObject(item);
    
    Object.entries(flattened).forEach(([key, value]) => {
      if (!fields.has(key)) {
        let type: FieldInfo['type'] = 'string';
        
        if (value === null || value === undefined) {
          type = 'string';
        } else if (typeof value === 'number') {
          type = 'number';
        } else if (typeof value === 'boolean') {
          type = 'boolean';
        } else if (value instanceof Date) {
          type = 'date';
        } else if (typeof value === 'object') {
          type = 'object';
        }
        
        fields.set(key, {
          name: key.split('.').pop() || key,
          type,
          path: key,
          sample: index === 0 ? value : undefined,
        });
      }
    });
  });
  
  return Array.from(fields.values());
}

export function parseNumber(value: any): number {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number' && isFinite(value)) return value;
  
  if (typeof value === 'string') {
    let str = value.replace(/\u00A0/g, ' ').trim().replace(/\s+/g, '');
    
    // Handle different number formats
    if (str.includes(',') && str.includes('.')) {
      if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
        // European format: 1.234,56
        str = str.replace(/\./g, '').replace(',', '.');
      } else {
        // US format: 1,234.56
        str = str.replace(/,/g, '');
      }
    } else if (str.includes(',')) {
      // Only commas, assume decimal separator
      str = str.replace(/\./g, '').replace(',', '.');
    }
    
    const num = parseFloat(str);
    return isNaN(num) ? 0 : num;
  }
  
  const num = Number(value);
  return isNaN(num) ? 0 : num;
}

export function formatValue(value: any, type: string = 'string'): string {
  if (value === null || value === undefined) return '';
  
  switch (type) {
    case 'number':
      return parseNumber(value).toLocaleString();
    case 'currency':
      return new Intl.NumberFormat('zh-CN', {
        style: 'currency',
        currency: 'CNY',
      }).format(parseNumber(value));
    case 'percentage':
      return `${(parseNumber(value) * 100).toFixed(2)}%`;
    case 'date':
      return new Date(value).toLocaleDateString('zh-CN');
    default:
      return String(value);
  }
}

export function computeField(row: any, computedField: ComputedField): number {
  try {
    // Simple expression evaluator for basic arithmetic
    const expression = computedField.expression
      .replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (match) => {
        const value = row[match];
        return value !== undefined ? parseNumber(value).toString() : '0';
      });
    
    // Use Function constructor for safe evaluation
    const func = new Function('return ' + expression);
    const result = func();
    
    return typeof result === 'number' && isFinite(result) ? result : 0;
  } catch (error) {
    console.warn(`Error computing field ${computedField.name}:`, error);
    return 0;
  }
}

export function aggregateValues(values: number[], method: 'sum' | 'count' | 'avg' | 'min' | 'max'): number {
  if (values.length === 0) return 0;
  
  switch (method) {
    case 'sum':
      return values.reduce((sum, val) => sum + val, 0);
    case 'count':
      return values.length;
    case 'avg':
      return values.reduce((sum, val) => sum + val, 0) / values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
    default:
      return 0;
  }
}

export function validateJSON(str: string): boolean {
  try {
    JSON.parse(str);
    return true;
  } catch {
    return false;
  }
}

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

export function downloadCSV(data: any[], filename: string): void {
  const headers = Object.keys(data[0] || {});
  const csvContent = [
    headers.join(','),
    ...data.map(row => 
      headers.map(header => {
        const value = row[header];
        return typeof value === 'string' && value.includes(',') 
          ? `"${value.replace(/"/g, '""')}"`
          : value;
      }).join(',')
    )
  ].join('\n');
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}