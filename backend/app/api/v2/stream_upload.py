from fastapi import APIRouter, HTTPException, UploadFile, File, Form, BackgroundTasks
from fastapi.responses import JSONResponse
from typing import Optional, Dict, Any
from pathlib import Path
import asyncio
import logging
import tempfile
import aiofiles
from datetime import datetime

from ...services.polars_stream_integration import (
    polars_stream_processor, 
    streaming_file_manager,
    ProcessingError,
    InsertionError
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v2/stream", tags=["stream-upload"])


@router.post("/upload/initialize")
async def initialize_upload(
    filename: str = Form(...),
    total_size: int = Form(...),
    file_type: str = Form("auto"),
    collection_name: Optional[str] = Form(None)
) -> Dict[str, Any]:
    """
    初始化流式上传会话
    
    Args:
        filename: 文件名
        total_size: 文件总大小（字节）
        file_type: 文件类型
        collection_name: 目标MongoDB集合名称
        
    Returns:
        上传会话信息
    """
    try:
        # 生成会话ID
        session_id = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{filename}"
        
        # 创建上传会话
        session_info = streaming_file_manager.create_upload_session(
            session_id=session_id,
            filename=filename,
            total_size=total_size
        )
        
        # 添加额外信息
        session_info["file_type"] = file_type
        session_info["collection_name"] = collection_name
        
        logger.info(f"Initialized upload session: {session_id} for {filename} ({total_size} bytes)")
        
        return {
            "success": True,
            "session_id": session_id,
            "session_info": session_info,
            "message": "上传会话初始化成功"
        }
        
    except ValueError as e:
        logger.error(f"Upload initialization failed: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Upload initialization error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"上传初始化失败: {str(e)}")


@router.post("/upload/chunk")
async def upload_chunk(
    session_id: str = Form(...),
    chunk_index: int = Form(...),
    chunk: UploadFile = File(...),
    chunk_size: int = Form(...)
) -> Dict[str, Any]:
    """
    上传文件分片
    
    Args:
        session_id: 上传会话ID
        chunk_index: 分片索引
        chunk: 分片文件
        chunk_size: 分片大小
        
    Returns:
        分片上传结果
    """
    try:
        # 获取上传会话
        session_info = streaming_file_manager.get_session(session_id)
        if not session_info:
            raise HTTPException(status_code=404, detail="上传会话不存在")
        
        if session_info["status"] != "uploading":
            raise HTTPException(status_code=400, detail="上传会话状态异常")
        
        # 保存分片文件
        session_dir = session_info["session_dir"]
        chunk_path = session_dir / f"chunk_{chunk_index:06d}"
        
        # 异步写入分片
        content = await chunk.read()
        async with aiofiles.open(chunk_path, 'wb') as f:
            await f.write(content)
        
        # 更新会话信息
        session_info["uploaded_chunks"].add(chunk_index)
        
        logger.info(f"Uploaded chunk {chunk_index} for session {session_id}: {len(content)} bytes")
        
        return {
            "success": True,
            "chunk_index": chunk_index,
            "chunk_size": len(content),
            "uploaded_chunks": len(session_info["uploaded_chunks"]),
            "message": "分片上传成功"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Chunk upload error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"分片上传失败: {str(e)}")


@router.post("/upload/finalize")
async def finalize_upload(
    background_tasks: BackgroundTasks,
    session_id: str = Form(...),
    process_immediately: bool = Form(True),
    collection_name: Optional[str] = Form(None)
) -> Dict[str, Any]:
    """
    完成上传并触发处理
    
    Args:
        session_id: 上传会话ID
        process_immediately: 是否立即开始处理
        collection_name: MongoDB集合名称（如果未在上传初始化时指定）
        
    Returns:
        完成上传结果
    """
    try:
        # 获取上传会话
        session_info = streaming_file_manager.get_session(session_id)
        if not session_info:
            raise HTTPException(status_code=404, detail="上传会话不存在")
        
        if session_info["status"] != "uploading":
            raise HTTPException(status_code=400, detail="上传会话状态异常")
        
        # 合并分片文件
        session_dir = session_info["session_dir"]
        final_file_path = session_dir / session_info["filename"]
        
        # 按顺序合并所有分片
        async with aiofiles.open(final_file_path, 'wb') as final_file:
            chunk_index = 0
            while True:
                chunk_path = session_dir / f"chunk_{chunk_index:06d}"
                if not chunk_path.exists():
                    break
                
                # 读取分片并写入最终文件
                async with aiofiles.open(chunk_path, 'rb') as chunk_file:
                    content = await chunk_file.read()
                    await final_file.write(content)
                
                chunk_index += 1
        
        # 更新会话状态
        streaming_file_manager.update_session_status(session_id, "completed")
        
        # 获取目标集合名称
        target_collection = collection_name or session_info.get("collection_name")
        
        result = {
            "success": True,
            "session_id": session_id,
            "file_path": str(final_file_path),
            "file_size": final_file_path.stat().st_size,
            "collection_name": target_collection,
            "message": "文件上传完成"
        }
        
        # 如果要求立即处理，在后台任务中开始处理
        if process_immediately and target_collection:
            background_tasks.add_task(
                process_uploaded_file,
                session_id=session_id,
                file_path=final_file_path,
                collection_name=target_collection,
                file_type=session_info.get("file_type", "auto")
            )
            result["message"] = "文件上传完成，正在后台处理"
        
        logger.info(f"Finalized upload session {session_id}: {final_file_path} ({final_file_path.stat().st_size} bytes)")
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Upload finalization error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"上传完成失败: {str(e)}")


@router.get("/upload/status/{session_id}")
async def get_upload_status(session_id: str) -> Dict[str, Any]:
    """
    获取上传会话状态
    
    Args:
        session_id: 上传会话ID
        
    Returns:
        会话状态信息
    """
    try:
        session_info = streaming_file_manager.get_session(session_id)
        if not session_info:
            raise HTTPException(status_code=404, detail="上传会话不存在")
        
        return {
            "success": True,
            "session_id": session_id,
            "status": session_info["status"],
            "filename": session_info["filename"],
            "total_size": session_info["total_size"],
            "uploaded_chunks": len(session_info["uploaded_chunks"]),
            "created_at": session_info["created_at"].isoformat(),
            "message": "会话状态获取成功"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get upload status error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"获取会话状态失败: {str(e)}")


@router.post("/upload/cancel/{session_id}")
async def cancel_upload(session_id: str) -> Dict[str, Any]:
    """
    取消上传会话
    
    Args:
        session_id: 上传会话ID
        
    Returns:
        取消结果
    """
    try:
        session_info = streaming_file_manager.get_session(session_id)
        if not session_info:
            raise HTTPException(status_code=404, detail="上传会话不存在")
        
        # 更新会话状态
        streaming_file_manager.update_session_status(session_id, "cancelled")
        
        # 清理会话
        streaming_file_manager.cleanup_session(session_id)
        
        logger.info(f"Cancelled upload session: {session_id}")
        
        return {
            "success": True,
            "session_id": session_id,
            "message": "上传会话已取消"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Cancel upload error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"取消上传失败: {str(e)}")


@router.get("/processing/progress/{session_id}")
async def get_processing_progress(session_id: str) -> Dict[str, Any]:
    """
    获取处理进度
    
    Args:
        session_id: 处理会话ID（与上传会话ID相同）
        
    Returns:
        处理进度信息
    """
    try:
        # 这里可以集成更复杂的进度跟踪逻辑
        # 目前返回基本的状态信息
        session_info = streaming_file_manager.get_session(session_id)
        if not session_info:
            raise HTTPException(status_code=404, detail="会话不存在")
        
        # 获取流处理器统计信息
        stream_stats = polars_stream_processor.get_performance_stats()
        
        return {
            "success": True,
            "session_id": session_id,
            "status": session_info["status"],
            "stream_stats": stream_stats,
            "message": "处理进度获取成功"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get processing progress error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"获取处理进度失败: {str(e)}")


# 后台处理函数
async def process_uploaded_file(session_id: str, file_path: Path, collection_name: str, file_type: str):
    """
    后台处理上传的文件
    
    Args:
        session_id: 会话ID
        file_path: 文件路径
        collection_name: MongoDB集合名称
        file_type: 文件类型
    """
    try:
        logger.info(f"Starting background processing for session {session_id}: {file_path}")
        
        # 更新会话状态
        streaming_file_manager.update_session_status(session_id, "processing")
        
        # 处理文件并插入到MongoDB
        result = await polars_stream_processor.process_file_to_mongodb(
            file_path=file_path,
            collection_name=collection_name,
            file_type=file_type,
            batch_size=1000
        )
        
        # 更新会话状态
        streaming_file_manager.update_session_status(session_id, "processed")
        
        logger.info(f"Background processing completed for session {session_id}: {result}")
        
    except Exception as e:
        logger.error(f"Background processing failed for session {session_id}: {str(e)}")
        streaming_file_manager.update_session_status(session_id, "error")
        
        # 记录错误信息到会话
        session_info = streaming_file_manager.get_session(session_id)
        if session_info:
            session_info["error"] = str(e)


# 清理函数
@router.post("/cleanup/{session_id}")
async def cleanup_session(session_id: str) -> Dict[str, Any]:
    """
    清理会话资源
    
    Args:
        session_id: 会话ID
        
    Returns:
        清理结果
    """
    try:
        streaming_file_manager.cleanup_session(session_id)
        
        return {
            "success": True,
            "session_id": session_id,
            "message": "会话资源已清理"
        }
        
    except Exception as e:
        logger.error(f"Cleanup error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"清理会话失败: {str(e)}")


@router.post("/cleanup-all")
async def cleanup_all_sessions() -> Dict[str, Any]:
    """
    清理所有会话资源
    
    Returns:
        清理结果
    """
    try:
        await streaming_file_manager.cleanup_all_sessions()
        
        return {
            "success": True,
            "message": "所有会话资源已清理"
        }
        
    except Exception as e:
        logger.error(f"Cleanup all error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"清理所有会话失败: {str(e)}")