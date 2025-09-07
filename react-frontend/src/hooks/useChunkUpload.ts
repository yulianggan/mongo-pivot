import { useState, useCallback, useRef, useEffect } from 'react';
import { useMutation } from 'react-query';
import { streamUploader } from '@/utils/chunkUpload';
import type { UploadProgressInfo, UploadError } from '@/types/upload';
import toast from 'react-hot-toast';

interface UseChunkUploadOptions {
  onUploadComplete?: (response: any) => void;
  onUploadError?: (error: Error) => void;
  onProgress?: (progress: UploadProgressInfo) => void;
}

interface UseChunkUploadReturn {
  // 上传状态
  isUploading: boolean;
  isPaused: boolean;
  progress: UploadProgressInfo | null;
  error: UploadError | null;
  
  // 上传控制
  uploadFile: (file: File, options?: { sheet?: string; startRow?: number }) => void;
  pauseUpload: () => void;
  resumeUpload: () => void;
  cancelUpload: () => void;
  
  // 工具函数
  formatFileSize: (bytes: number) => string;
  formatTime: (seconds: number) => string;
}

export function useChunkUpload(options: UseChunkUploadOptions = {}): UseChunkUploadReturn {
  const [isUploading, setIsUploading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState<UploadProgressInfo | null>(null);
  const [error, setError] = useState<UploadError | null>(null);
  
  const currentUploadIdRef = useRef<string | null>(null);
  const uploadOptionsRef = useRef<{ sheet?: string; startRow?: number }>({});

  // 进度更新回调
  const handleProgress = useCallback((progressInfo: UploadProgressInfo) => {
    setProgress(progressInfo);
    options.onProgress?.(progressInfo);

    // 更新上传状态
    switch (progressInfo.status) {
      case 'uploading':
        setIsUploading(true);
        setIsPaused(false);
        break;
      case 'paused':
      case 'pausing':
        setIsUploading(false);
        setIsPaused(true);
        break;
      case 'completed':
        setIsUploading(false);
        setIsPaused(false);
        toast.success(`文件上传成功: ${progressInfo.filename}`);
        break;
      case 'failed':
        setIsUploading(false);
        setIsPaused(false);
        if (progressInfo.error) {
          const uploadError: UploadError = {
            code: 'UNKNOWN_ERROR',
            message: progressInfo.error,
            retryable: true,
          };
          setError(uploadError);
          toast.error(`上传失败: ${progressInfo.error}`);
        }
        break;
      case 'cancelled':
        setIsUploading(false);
        setIsPaused(false);
        toast('上传已取消', { icon: '⚠️' });
        break;
    }
  }, [options]);

  // 上传文件的 mutation
  const uploadMutation = useMutation(
    async ({ file, uploadOptions }: { file: File; uploadOptions: { sheet?: string; startRow?: number } }) => {
      const uploadId = await streamUploader.uploadFile(file, {
        ...uploadOptions,
        onProgress: handleProgress,
      });
      return uploadId;
    },
    {
      onSuccess: (response) => {
        options.onUploadComplete?.(response);
        setError(null);
      },
      onError: (error: Error) => {
        const uploadError: UploadError = {
          code: 'UNKNOWN_ERROR',
          message: error.message,
          retryable: true,
        };
        setError(uploadError);
        options.onUploadError?.(error);
      },
    }
  );

  // 上传文件
  const uploadFile = useCallback((file: File, options: { sheet?: string; startRow?: number } = {}) => {
    if (!file) {
      toast.error('请选择要上传的文件');
      return;
    }

    // 文件大小检查（2GB限制）
    const maxSize = 2 * 1024 * 1024 * 1024; // 2GB
    if (file.size > maxSize) {
      toast.error('文件大小不能超过2GB');
      return;
    }

    // 文件类型检查
    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/excel',
      'application/x-excel',
    ];
    
    if (!allowedTypes.includes(file.type) && !file.name.match(/\.(csv|xlsx|xls)$/i)) {
      toast.error('请上传CSV或Excel文件');
      return;
    }

    setError(null);
    setProgress(null);
    uploadOptionsRef.current = options;
    
    // 开始上传
    uploadMutation.mutate({ file, uploadOptions: options });
  }, [uploadMutation]);

  // 暂停上传
  const pauseUpload = useCallback(() => {
    if (currentUploadIdRef.current) {
      streamUploader.pauseUpload(currentUploadIdRef.current);
      setIsPaused(true);
    }
  }, []);

  // 恢复上传
  const resumeUpload = useCallback(() => {
    if (currentUploadIdRef.current) {
      streamUploader.resumeUpload(currentUploadIdRef.current);
      setIsPaused(false);
    }
  }, []);

  // 取消上传
  const cancelUpload = useCallback(() => {
    if (currentUploadIdRef.current) {
      streamUploader.cancelUpload(currentUploadIdRef.current);
      setIsUploading(false);
      setIsPaused(false);
      setProgress(null);
    }
  }, []);

  // 格式化文件大小
  const formatFileSize = useCallback((bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }, []);

  // 格式化时间
  const formatTime = useCallback((seconds: number): string => {
    if (seconds === Infinity || isNaN(seconds) || seconds < 0) {
      return '--:--';
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  // 清理函数
  useEffect(() => {
    return () => {
      if (currentUploadIdRef.current) {
        streamUploader.cancelUpload(currentUploadIdRef.current);
      }
    };
  }, []);

  return {
    // 状态
    isUploading,
    isPaused,
    progress,
    error,
    
    // 控制函数
    uploadFile,
    pauseUpload,
    resumeUpload,
    cancelUpload,
    
    // 工具函数
    formatFileSize,
    formatTime,
  };
}

// 导出默认配置
export const CHUNK_UPLOAD_CONFIG = {
  MAX_FILE_SIZE: 2 * 1024 * 1024 * 1024, // 2GB
  CHUNK_SIZE: 5 * 1024 * 1024, // 5MB
  MAX_CONCURRENCY: 3,
  MAX_RETRIES: 3,
  UPLOAD_TIMEOUT: 30000, // 30 seconds
};