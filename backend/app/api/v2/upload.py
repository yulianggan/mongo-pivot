"""
文件分片上传API端点
提供大文件的分片上传、状态查询和处理功能
"""
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Depends
from typing import Dict, Any, Optional, List
from pydantic import BaseModel
import logging
import asyncio
import os
from datetime import datetime

# 导入流式处理器
from app.services.stream_processor import (
    get_stream_processor, initialize_stream_processor, StreamProcessor
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/upload", tags=["upload"])


# Pydantic模型用于请求和响应
class InitializeUploadRequest(BaseModel):
    filename: str
    total_chunks: int
    file_size: int = 0
    file_type: str = ""
    chunk_size: int = 5 * 1024 * 1024  # 5MB default


class InitializeUploadResponse(BaseModel):
    upload_id: str
    filename: str
    total_chunks: int
    chunk_size: int
    status: str
    message: str


class ChunkUploadResponse(BaseModel):
    chunk_index: int
    received: int
    total: int
    complete: bool
    progress: float
    chunk_size: int
    duplicate: bool = False


class FinalizeUploadResponse(BaseModel):
    upload_id: str
    filename: str
    file_path: str
    file_size: int
    file_type: str
    encoding: str
    separator: str
    status: str
    performance_stats: Dict[str, Any]


class UploadStatusResponse(BaseModel):
    upload_id: str
    filename: str
    total_chunks: int
    received_chunks: int
    progress: float
    is_complete: bool
    created_at: str
    file_size: int
    file_type: str
    encoding: str
    separator: str
    status: str
    chunk_size: int


class ProcessFileRequest(BaseModel):
    collection_name: str
    sheet: Optional[str] = None
    start_row: int = 1


class ProcessFileResponse(BaseModel):
    upload_id: str
    filename: str
    file_path: str
    collection: str
    encoding: str
    separator: str
    file_size: int
    status: str
    performance_stats: Dict[str, Any]


def get_processor() -> StreamProcessor:
    """获取流式处理器实例的依赖注入"""
    processor = get_stream_processor()
    if processor is None:
        # 如果未初始化，使用默认参数初始化
        processor = initialize_stream_processor()
    return processor


@router.post("/initialize", response_model=InitializeUploadResponse)
async def initialize_upload(
    request: InitializeUploadRequest,
    processor: StreamProcessor = Depends(get_processor)
) -> Dict[str, Any]:
    """
    初始化分片上传会话
    
    Args:
        request: 初始化请求参数
        processor: 流式处理器实例
        
    Returns:
        Dict: 初始化结果信息
    """
    try:
        logger.info(f"Initializing upload for file: {request.filename}, "
                   f"total chunks: {request.total_chunks}, size: {request.file_size}")
        
        # 验证请求参数
        if request.total_chunks <= 0:
            raise HTTPException(status_code=400, detail="总分片数必须大于0")
        
        if not request.filename or not request.filename.strip():
            raise HTTPException(status_code=400, detail="文件名不能为空")
        
        # 初始化上传会话
        session = await processor.initialize_upload(
            filename=request.filename,
            total_chunks=request.total_chunks,
            file_size=request.file_size,
            file_type=request.file_type
        )
        
        return InitializeUploadResponse(
            upload_id=session.upload_id,
            filename=session.filename,
            total_chunks=session.total_chunks,
            chunk_size=session.chunk_size,
            status=session.status,
            message=f"上传会话已创建，请开始上传分片"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to initialize upload: {e}")
        raise HTTPException(status_code=500, detail=f"初始化上传失败: {str(e)}")


@router.post("/chunk", response_model=ChunkUploadResponse)
async def upload_chunk(
    upload_id: str = Form(...),
    chunk_index: int = Form(...),
    chunk: UploadFile = File(...),
    processor: StreamProcessor = Depends(get_processor)
) -> Dict[str, Any]:
    """
    上传文件分片
    
    Args:
        upload_id: 上传会话ID
        chunk_index: 分片索引
        chunk: 分片文件
        processor: 流式处理器实例
        
    Returns:
        Dict: 分片上传结果信息
    """
    try:
        logger.info(f"Receiving chunk {chunk_index} for upload {upload_id}")
        
        # 验证文件
        if not chunk or chunk.size == 0:
            raise HTTPException(status_code=400, detail="分片文件不能为空")
        
        # 接收分片
        result = await processor.receive_chunk(upload_id, chunk_index, chunk)
        
        return ChunkUploadResponse(**result)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to upload chunk {chunk_index} for upload {upload_id}: {e}")
        raise HTTPException(status_code=500, detail=f"分片上传失败: {str(e)}")


@router.post("/finalize", response_model=FinalizeUploadResponse)
async def finalize_upload(
    upload_id: str,
    processor: StreamProcessor = Depends(get_processor)
) -> Dict[str, Any]:
    """
    完成分片上传并合并文件
    
    Args:
        upload_id: 上传会话ID
        processor: 流式处理器实例
        
    Returns:
        Dict: 上传完成结果信息
    """
    try:
        logger.info(f"Finalizing upload {upload_id}")
        
        # 完成上传
        result = await processor.finalize_upload(upload_id)
        
        return FinalizeUploadResponse(**result)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to finalize upload {upload_id}: {e}")
        raise HTTPException(status_code=500, detail=f"上传完成失败: {str(e)}")


@router.get("/status/{upload_id}", response_model=UploadStatusResponse)
async def get_upload_status(
    upload_id: str,
    processor: StreamProcessor = Depends(get_processor)
) -> Dict[str, Any]:
    """
    获取上传会话状态
    
    Args:
        upload_id: 上传会话ID
        processor: 流式处理器实例
        
    Returns:
        Dict: 上传状态信息
    """
    try:
        status = processor.get_session_status(upload_id)
        
        if status is None:
            raise HTTPException(status_code=404, detail="上传会话不存在")
        
        return UploadStatusResponse(**status)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get upload status for {upload_id}: {e}")
        raise HTTPException(status_code=500, detail=f"获取上传状态失败: {str(e)}")


@router.get("/sessions", response_model=List[UploadStatusResponse])
async def list_upload_sessions(
    processor: StreamProcessor = Depends(get_processor)
) -> List[Dict[str, Any]]:
    """
    获取所有活动的上传会话
    
    Args:
        processor: 流式处理器实例
        
    Returns:
        List[Dict]: 活动会话列表
    """
    try:
        sessions = processor.list_active_sessions()
        
        return [UploadStatusResponse(**session) for session in sessions]
        
    except Exception as e:
        logger.error(f"Failed to list upload sessions: {e}")
        raise HTTPException(status_code=500, detail=f"获取会话列表失败: {str(e)}")


@router.post("/process/{upload_id}", response_model=ProcessFileResponse)
async def process_uploaded_file(
    upload_id: str,
    request: ProcessFileRequest,
    processor: StreamProcessor = Depends(get_processor)
) -> Dict[str, Any]:
    """
    处理已上传的文件并准备导入到MongoDB
    
    Args:
        upload_id: 上传会话ID
        request: 文件处理请求参数
        processor: 流式处理器实例
        
    Returns:
        Dict: 文件处理结果信息
    """
    try:
        logger.info(f"Processing uploaded file {upload_id} for collection {request.collection_name}")
        
        # 处理文件
        result = await processor.process_uploaded_file(upload_id, request.collection_name)
        
        return ProcessFileResponse(**result)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to process uploaded file {upload_id}: {e}")
        raise HTTPException(status_code=500, detail=f"文件处理失败: {str(e)}")


@router.delete("/cancel/{upload_id}")
async def cancel_upload(
    upload_id: str,
    processor: StreamProcessor = Depends(get_processor)
) -> Dict[str, Any]:
    """
    取消上传会话
    
    Args:
        upload_id: 上传会话ID
        processor: 流式处理器实例
        
    Returns:
        Dict: 取消结果信息
    """
    try:
        logger.info(f"Cancelling upload {upload_id}")
        
        # 获取会话状态
        status = processor.get_session_status(upload_id)
        if status is None:
            raise HTTPException(status_code=404, detail="上传会话不存在")
        
        # 清理会话
        await processor._cleanup_session(upload_id)
        
        return {
            "upload_id": upload_id,
            "status": "cancelled",
            "message": "上传会话已取消"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to cancel upload {upload_id}: {e}")
        raise HTTPException(status_code=500, detail=f"取消上传失败: {str(e)}")


@router.get("/health")
async def upload_health():
    """
    上传服务健康检查
    
    Returns:
        Dict: 健康状态信息
    """
    try:
        processor = get_stream_processor()
        
        # 检查磁盘空间
        import shutil
        temp_dir = processor.temp_dir if processor else "/tmp"
        disk_usage = shutil.disk_usage(temp_dir)
        
        return {
            "status": "healthy",
            "service": "upload",
            "timestamp": datetime.now().isoformat(),
            "active_sessions": len(processor.active_uploads) if processor else 0,
            "disk_space": {
                "total": disk_usage.total,
                "used": disk_usage.used,
                "free": disk_usage.free,
                "percent": (disk_usage.used / disk_usage.total) * 100
            },
            "memory_usage": processor.memory_manager.get_memory_usage() if processor else 0
        }
        
    except Exception as e:
        logger.error(f"Upload health check failed: {e}")
        return {
            "status": "unhealthy",
            "service": "upload",
            "error": str(e),
            "timestamp": datetime.now().isoformat()
        }


# 错误处理中间件
@router.middleware("http")
async def upload_error_handler(request, call_next):
    """
    上传服务错误处理中间件
    """
    try:
        response = await call_next(request)
        return response
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Upload service error: {e}")
        raise HTTPException(status_code=500, detail=f"上传服务错误: {str(e)}")


# 初始化函数
async def initialize_upload_service():
    """
    初始化上传服务
    """
    try:
        # 获取临时目录配置
        temp_dir = os.getenv("UPLOAD_TEMP_DIR", "/tmp/mongo_pivot_uploads")
        max_memory_gb = float(os.getenv("UPLOAD_MAX_MEMORY_GB", "2.0"))
        
        # 初始化流式处理器
        initialize_stream_processor(temp_dir=temp_dir, max_memory_gb=max_memory_gb)
        
        logger.info(f"上传服务已初始化，临时目录: {temp_dir}, 内存限制: {max_memory_gb}GB")
        
    except Exception as e:
        logger.error(f"Failed to initialize upload service: {e}")
        raise