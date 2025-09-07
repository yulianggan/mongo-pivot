import React, { useCallback, useState, useRef } from 'react';
import { Upload, FileText, AlertCircle, X, Sheet } from 'lucide-react';
import { useDragDrop } from '@/hooks/useDragDrop';
import { useChunkUpload } from '@/hooks/useChunkUpload';
import UploadProgress from './UploadProgress';
import type { UploadProgressInfo } from '@/types/upload';

interface FileUploaderProps {
  onUploadComplete?: (data: any) => void;
  onUploadError?: (error: Error) => void;
  className?: string;
  accept?: string;
  maxSize?: number;
}

interface ExcelOptions {
  sheet?: string;
  startRow?: number;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  onUploadComplete,
  onUploadError,
  className = '',
  accept = '.csv,.xlsx,.xls',
  maxSize = 2 * 1024 * 1024 * 1024, // 2GB
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [excelOptions, setExcelOptions] = useState<ExcelOptions>({});
  const [showOptions, setShowOptions] = useState(false);

  const {
    isUploading,
    isPaused,
    progress,
    error,
    uploadFile,
    pauseUpload,
    resumeUpload,
    cancelUpload,
  } = useChunkUpload({
    onUploadComplete: (response) => {
      setSelectedFile(null);
      onUploadComplete?.(response);
    },
    onUploadError: (error) => {
      onUploadError?.(error);
    },
  });

  // 文件验证
  const validateFile = useCallback((file: File): string | null => {
    if (!file) {
      return '请选择文件';
    }

    if (file.size > maxSize) {
      return `文件大小不能超过 ${formatFileSize(maxSize)}`;
    }

    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/excel',
      'application/x-excel',
    ];

    const allowedExtensions = /\.(csv|xlsx|xls)$/i;
    
    if (!allowedTypes.includes(file.type) && !file.name.match(allowedExtensions)) {
      return '请上传CSV或Excel文件';
    }

    return null;
  }, [maxSize]);

  // 处理文件选择
  const handleFileSelect = useCallback((file: File) => {
    const error = validateFile(file);
    if (error) {
      return error;
    }

    setSelectedFile(file);
    setExcelOptions({});
    setShowOptions(file.type.includes('sheet') || file.name.match(/\.(xlsx|xls)$/i));
    return null;
  }, [validateFile]);

  // 拖拽处理
  const { isDragging, dragProps } = useDragDrop({
    onDrop: (files) => {
      if (files.length > 0) {
        const error = handleFileSelect(files[0]);
        if (error) {
          alert(error);
        }
      }
    },
    accept,
  });

  // 文件输入变化
  const handleFileInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const error = handleFileSelect(file);
      if (error) {
        alert(error);
        event.target.value = '';
      }
    }
  }, [handleFileSelect]);

  // 开始上传
  const handleUpload = useCallback(() => {
    if (selectedFile) {
      uploadFile(selectedFile, excelOptions);
    }
  }, [selectedFile, excelOptions, uploadFile]);

  // 取消选择
  const handleCancel = useCallback(() => {
    setSelectedFile(null);
    setExcelOptions({});
    setShowOptions(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // 如果正在上传，显示进度
  if (progress) {
    return (
      <div className={className}>
        <UploadProgress
          progress={progress}
          onPause={pauseUpload}
          onResume={resumeUpload}
          onCancel={cancelUpload}
        />
      </div>
    );
  }

  return (
    <div className={className}>
      {/* 隐藏的文件输入 */}
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* 拖拽区域 */}
      <div
        {...dragProps}
        className={`
          relative border-2 border-dashed rounded-lg p-6 text-center transition-all duration-200
          ${isDragging 
            ? 'border-blue-400 bg-blue-50' 
            : 'border-gray-300 hover:border-gray-400'
          }
          ${selectedFile ? 'bg-gray-50' : 'bg-white'}
        `}
      >
        {selectedFile ? (
          // 已选择文件
          <div className="space-y-4">
            <div className="flex items-center justify-center space-x-3">
              <FileText className="w-8 h-8 text-blue-600" />
              <div className="text-left">
                <p className="font-medium text-gray-900 truncate" title={selectedFile.name}>
                  {selectedFile.name}
                </p>
                <p className="text-sm text-gray-500">
                  {formatFileSize(selectedFile.size)}
                </p>
              </div>
            </div>

            {/* Excel选项 */}
            {showOptions && (
              <div className="bg-blue-50 rounded-lg p-4 text-left">
                <div className="flex items-center space-x-2 mb-3">
                  <Sheet className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-900">Excel导入选项</span>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      工作表名称（可选）
                    </label>
                    <input
                      type="text"
                      value={excelOptions.sheet || ''}
                      onChange={(e) => setExcelOptions(prev => ({ ...prev, sheet: e.target.value }))}
                      placeholder="留空使用第一个工作表"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      起始行数（可选）
                    </label>
                    <input
                      type="number"
                      value={excelOptions.startRow || ''}
                      onChange={(e) => setExcelOptions(prev => ({ 
                        ...prev, 
                        startRow: e.target.value ? parseInt(e.target.value) : undefined 
                      }))}
                      placeholder="从第1行开始"
                      min="1"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 错误信息 */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-red-600" />
                  <span className="text-sm text-red-700">{error.message}</span>
                </div>
              </div>
            )}

            {/* 操作按钮 */}
            <div className="flex space-x-3">
              <button
                onClick={handleUpload}
                disabled={isUploading}
                className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isUploading ? '上传中...' : '开始上传'}
              </button>
              <button
                onClick={handleCancel}
                disabled={isUploading}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                取消
              </button>
            </div>
          </div>
        ) : (
          // 未选择文件
          <div className="space-y-4">
            <div className="flex justify-center">
              <Upload className={`w-12 h-12 ${isDragging ? 'text-blue-600' : 'text-gray-400'}`} />
            </div>
            
            <div className="space-y-2">
              <p className="text-lg font-medium text-gray-900">
                {isDragging ? '释放文件以上传' : '拖拽文件到此处或点击选择'}
              </p>
              <p className="text-sm text-gray-500">
                支持 CSV 和 Excel 文件，最大 {formatFileSize(maxSize)}
              </p>
            </div>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              选择文件
            </button>

            <div className="text-xs text-gray-400">
              支持 .csv, .xlsx, .xls 格式
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FileUploader;