import React from 'react';
import { Upload, Pause, Play, X, FileSpreadsheet, AlertCircle, CheckCircle } from 'lucide-react';
import type { UploadProgressInfo } from '@/types/upload';

interface UploadProgressProps {
  progress: UploadProgressInfo | null;
  onPause?: () => void;
  onResume?: () => void;
  onCancel?: () => void;
  className?: string;
}

export const UploadProgress: React.FC<UploadProgressProps> = ({
  progress,
  onPause,
  onResume,
  onCancel,
  className = '',
}) => {
  if (!progress) return null;

  const {
    filename,
    totalSize,
    uploadedSize,
    percentage,
    speed,
    remainingTime,
    status,
    chunks,
    error,
  } = progress;

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatSpeed = (bytesPerSecond: number): string => {
    if (bytesPerSecond === 0) return '0 B/s';
    return formatFileSize(bytesPerSecond) + '/s';
  };

  const formatTime = (seconds: number): string => {
    if (seconds === Infinity || isNaN(seconds) || seconds < 0) {
      return '--:--';
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusColor = () => {
    switch (status) {
      case 'completed':
        return 'text-green-600';
      case 'failed':
        return 'text-red-600';
      case 'uploading':
        return 'text-blue-600';
      case 'paused':
      case 'pausing':
        return 'text-yellow-600';
      default:
        return 'text-gray-600';
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'uploading':
        return <Upload className="w-5 h-5 text-blue-600 animate-pulse" />;
      case 'paused':
      case 'pausing':
        return <Pause className="w-5 h-5 text-yellow-600" />;
      default:
        return <FileSpreadsheet className="w-5 h-5 text-gray-600" />;
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'initializing':
        return '准备上传...';
      case 'uploading':
        return '正在上传...';
      case 'paused':
        return '已暂停';
      case 'pausing':
        return '正在暂停...';
      case 'finalizing':
        return '正在完成上传...';
      case 'completed':
        return '上传完成';
      case 'failed':
        return '上传失败';
      case 'cancelled':
        return '已取消';
      default:
        return '未知状态';
    }
  };

  const canPause = status === 'uploading';
  const canResume = status === 'paused';
  const canCancel = ['uploading', 'paused'].includes(status);

  return (
    <div className={`bg-white rounded-lg border border-gray-200 p-4 shadow-sm ${className}`}>
      {/* 头部信息 */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-3">
          {getStatusIcon()}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate" title={filename}>
              {filename}
            </p>
            <p className={`text-sm ${getStatusColor()}`}>
              {getStatusText()}
            </p>
          </div>
        </div>
        
        {/* 控制按钮 */}
        <div className="flex items-center space-x-2">
          {canPause && (
            <button
              onClick={onPause}
              className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
              title="暂停上传"
            >
              <Pause className="w-4 h-4" />
            </button>
          )}
          {canResume && (
            <button
              onClick={onResume}
              className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
              title="继续上传"
            >
              <Play className="w-4 h-4" />
            </button>
          )}
          {canCancel && (
            <button
              onClick={onCancel}
              className="p-1 text-gray-400 hover:text-red-600 transition-colors"
              title="取消上传"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 进度条 */}
      <div className="mb-3">
        <div className="flex justify-between text-sm text-gray-600 mb-1">
          <span>{formatFileSize(uploadedSize)} / {formatFileSize(totalSize)}</span>
          <span>{percentage.toFixed(1)}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className={`h-2 rounded-full transition-all duration-300 ${
              status === 'failed' ? 'bg-red-500' :
              status === 'completed' ? 'bg-green-500' :
              'bg-blue-500'
            }`}
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>
      </div>

      {/* 统计信息 */}
      <div className="grid grid-cols-3 gap-3 text-xs text-gray-500">
        <div className="text-center">
          <div className="font-medium">速度</div>
          <div>{formatSpeed(speed)}</div>
        </div>
        <div className="text-center">
          <div className="font-medium">剩余时间</div>
          <div>{formatTime(remainingTime)}</div>
        </div>
        <div className="text-center">
          <div className="font-medium">分块</div>
          <div>{chunks.completed}/{chunks.total}</div>
        </div>
      </div>

      {/* 错误信息 */}
      {error && (
        <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* 分块详情（调试用，可选显示） */}
      {process.env.NODE_ENV === 'development' && chunks && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          <details className="text-xs text-gray-500">
            <summary className="cursor-pointer hover:text-gray-700">
              分块详情（开发模式）
            </summary>
            <div className="mt-2 space-y-1">
              <div>总分块数: {chunks.total}</div>
              <div>已完成: {chunks.completed}</div>
              <div>上传中: {chunks.uploading}</div>
              <div>失败: {chunks.failed}</div>
            </div>
          </details>
        </div>
      )}
    </div>
  );
};

export default UploadProgress;