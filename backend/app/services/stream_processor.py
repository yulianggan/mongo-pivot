"""
流式文件处理服务
提供大文件分片上传、流式处理和内存管理功能
"""
import asyncio
import aiofiles
import tempfile
import uuid
from pathlib import Path
from typing import Dict, List, Optional, Set, Any
from dataclasses import dataclass, field
from datetime import datetime
from fastapi import HTTPException, UploadFile
import logging
import json
import psutil
from io import BytesIO
import chardet
import polars as pl
import pandas as pd

# 导入现有的内存管理器
from polars_engine import MemoryManager, PerformanceMonitor

logger = logging.getLogger(__name__)


@dataclass
class UploadSession:
    """上传会话信息"""
    upload_id: str
    filename: str
    total_chunks: int
    temp_dir: Path
    received_chunks: Set[int] = field(default_factory=set)
    created_at: datetime = field(default_factory=datetime.now)
    file_size: int = 0
    file_type: str = ""
    encoding: str = "utf-8"
    separator: str = ","
    status: str = "initialized"  # initialized, uploading, completed, failed
    chunk_size: int = 5 * 1024 * 1024  # 5MB default
    retry_count: int = 0
    max_retries: int = 3
    
    @property
    def is_complete(self) -> bool:
        """检查是否所有分片都已接收"""
        return len(self.received_chunks) == self.total_chunks
    
    @property
    def progress(self) -> float:
        """获取上传进度百分比"""
        if self.total_chunks == 0:
            return 0.0
        return (len(self.received_chunks) / self.total_chunks) * 100
    
    def to_dict(self) -> Dict[str, Any]:
        """转换为字典格式"""
        return {
            "upload_id": self.upload_id,
            "filename": self.filename,
            "total_chunks": self.total_chunks,
            "received_chunks": len(self.received_chunks),
            "progress": self.progress,
            "is_complete": self.is_complete,
            "created_at": self.created_at.isoformat(),
            "file_size": self.file_size,
            "file_type": self.file_type,
            "encoding": self.encoding,
            "separator": self.separator,
            "status": self.status,
            "chunk_size": self.chunk_size
        }


class StreamProcessor:
    """流式文件处理器"""
    
    def __init__(self, temp_dir: str = None, max_memory_gb: float = 2.0):
        """
        初始化流式处理器
        
        Args:
            temp_dir: 临时文件目录
            max_memory_gb: 最大内存使用限制（GB）
        """
        self.temp_dir = Path(temp_dir or tempfile.gettempdir()) / "mongo_pivot_uploads"
        self.temp_dir.mkdir(exist_ok=True, parents=True)
        
        self.active_uploads: Dict[str, UploadSession] = {}
        self.memory_manager = MemoryManager(max_memory_gb)
        self.performance_monitor = PerformanceMonitor()
        
        # 清理超时会话（超过2小时）
        asyncio.create_task(self._cleanup_expired_sessions())
        
        logger.info(f"StreamProcessor initialized with temp_dir: {self.temp_dir}")
    
    async def initialize_upload(self, 
                              filename: str, 
                              total_chunks: int,
                              file_size: int = 0,
                              file_type: str = "") -> UploadSession:
        """
        初始化分片上传会话
        
        Args:
            filename: 文件名
            total_chunks: 总分片数
            file_size: 文件大小
            file_type: 文件类型
            
        Returns:
            UploadSession: 上传会话对象
        """
        upload_id = str(uuid.uuid4())
        session_temp_dir = self.temp_dir / upload_id
        session_temp_dir.mkdir(exist_ok=True, parents=True)
        
        session = UploadSession(
            upload_id=upload_id,
            filename=filename,
            total_chunks=total_chunks,
            temp_dir=session_temp_dir,
            file_size=file_size,
            file_type=file_type
        )
        
        self.active_uploads[upload_id] = session
        
        logger.info(f"Upload session initialized: {upload_id}, filename: {filename}, chunks: {total_chunks}")
        
        return session
    
    async def receive_chunk(self, 
                           upload_id: str, 
                           chunk_index: int, 
                           chunk_data: UploadFile) -> Dict[str, Any]:
        """
        接收并存储文件分片
        
        Args:
            upload_id: 上传会话ID
            chunk_index: 分片索引
            chunk_data: 分片数据
            
        Returns:
            Dict: 分片接收状态信息
        """
        if upload_id not in self.active_uploads:
            raise HTTPException(status_code=404, detail="上传会话不存在")
        
        session = self.active_uploads[upload_id]
        
        if session.status == "completed":
            raise HTTPException(status_code=400, detail="上传会话已完成")
        
        if chunk_index in session.received_chunks:
            logger.warning(f"Chunk {chunk_index} already received for upload {upload_id}")
            return {
                "chunk_index": chunk_index,
                "received": len(session.received_chunks),
                "total": session.total_chunks,
                "complete": session.is_complete,
                "duplicate": True
            }
        
        # 验证分片索引
        if chunk_index < 0 or chunk_index >= session.total_chunks:
            raise HTTPException(status_code=400, detail="无效的分片索引")
        
        # 存储分片文件
        chunk_path = session.temp_dir / f"chunk_{chunk_index:06d}"
        
        try:
            # 异步写入分片数据
            async with aiofiles.open(chunk_path, 'wb') as f:
                content = await chunk_data.read()
                await f.write(content)
            
            # 记录接收的分片
            session.received_chunks.add(chunk_index)
            session.status = "uploading"
            
            logger.info(f"Chunk {chunk_index} received for upload {upload_id}, size: {len(content)} bytes")
            
            return {
                "chunk_index": chunk_index,
                "received": len(session.received_chunks),
                "total": session.total_chunks,
                "complete": session.is_complete,
                "progress": session.progress,
                "chunk_size": len(content)
            }
            
        except Exception as e:
            logger.error(f"Failed to save chunk {chunk_index} for upload {upload_id}: {e}")
            # 清理失败的分片文件
            if chunk_path.exists():
                chunk_path.unlink(missing_ok=True)
            raise HTTPException(status_code=500, detail=f"分片存储失败: {str(e)}")
    
    async def finalize_upload(self, upload_id: str) -> Dict[str, Any]:
        """
        合并所有分片为完整文件并处理
        
        Args:
            upload_id: 上传会话ID
            
        Returns:
            Dict: 上传完成信息
        """
        if upload_id not in self.active_uploads:
            raise HTTPException(status_code=404, detail="上传会话不存在")
        
        session = self.active_uploads[upload_id]
        
        if not session.is_complete:
            missing_chunks = set(range(session.total_chunks)) - session.received_chunks
            raise HTTPException(
                status_code=400, 
                detail=f"缺少分片: {sorted(missing_chunks)}"
            )
        
        try:
            session.status = "completed"
            self.performance_monitor.start_monitoring()
            
            # 合并分片文件
            output_path = await self._merge_chunks(session)
            
            # 检测文件编码和格式
            await self._detect_file_properties(session, output_path)
            
            # 清理分片文件
            await self._cleanup_chunks(session)
            
            # 获取性能统计
            stats = self.performance_monitor.end_monitoring("upload_finalize")
            
            logger.info(f"Upload {upload_id} finalized, file: {output_path}")
            
            return {
                "upload_id": upload_id,
                "filename": session.filename,
                "file_path": str(output_path),
                "file_size": session.file_size,
                "file_type": session.file_type,
                "encoding": session.encoding,
                "separator": session.separator,
                "status": "completed",
                "performance_stats": stats
            }
            
        except Exception as e:
            session.status = "failed"
            logger.error(f"Failed to finalize upload {upload_id}: {e}")
            raise HTTPException(status_code=500, detail=f"上传完成失败: {str(e)}")
    
    async def _merge_chunks(self, session: UploadSession) -> Path:
        """
        合并所有分片为完整文件
        
        Args:
            session: 上传会话
            
        Returns:
            Path: 合并后的文件路径
        """
        output_path = session.temp_dir / session.filename
        
        try:
            async with aiofiles.open(output_path, 'wb') as output_file:
                for i in range(session.total_chunks):
                    chunk_path = session.temp_dir / f"chunk_{i:06d}"
                    
                    if not chunk_path.exists():
                        raise HTTPException(status_code=500, detail=f"分片 {i} 不存在")
                    
                    async with aiofiles.open(chunk_path, 'rb') as chunk_file:
                        while True:
                            chunk = await chunk_file.read(8192)  # 8KB chunks
                            if not chunk:
                                break
                            await output_file.write(chunk)
            
            # 更新文件大小
            session.file_size = output_path.stat().st_size
            
            logger.info(f"Chunks merged for upload {session.upload_id}, output: {output_path}")
            
            return output_path
            
        except Exception as e:
            logger.error(f"Failed to merge chunks for upload {session.upload_id}: {e}")
            # 清理失败的合并文件
            if output_path.exists():
                output_path.unlink(missing_ok=True)
            raise
    
    async def _detect_file_properties(self, session: UploadSession, file_path: Path):
        """
        检测文件属性（编码、分隔符等）
        
        Args:
            session: 上传会话
            file_path: 文件路径
        """
        try:
            # 读取文件头部进行编码检测
            async with aiofiles.open(file_path, 'rb') as f:
                sample = await f.read(4096)
            
            # 检测编码
            detected = chardet.detect(sample)
            session.encoding = detected.get('encoding', 'utf-8') if detected else 'utf-8'
            
            # 如果是CSV文件，检测分隔符
            if session.filename.lower().endswith(('.csv', '.tsv', '.txt')):
                try:
                    # 使用pandas检测分隔符
                    df_sample = pd.read_csv(
                        file_path,
                        encoding=session.encoding,
                        nrows=5,
                        engine='python'
                    )
                    # 这里可以添加更复杂的分隔符检测逻辑
                    session.separator = ","  # 默认逗号
                except:
                    session.separator = ","  # 默认逗号
            
            logger.info(f"File properties detected for upload {session.upload_id}: "
                       f"encoding={session.encoding}, separator={session.separator}")
            
        except Exception as e:
            logger.warning(f"Failed to detect file properties for upload {session.upload_id}: {e}")
            # 使用默认值
            session.encoding = "utf-8"
            session.separator = ","
    
    async def _cleanup_chunks(self, session: UploadSession):
        """
        清理分片文件
        
        Args:
            session: 上传会话
        """
        try:
            for i in range(session.total_chunks):
                chunk_path = session.temp_dir / f"chunk_{i:06d}"
                if chunk_path.exists():
                    chunk_path.unlink(missing_ok=True)
            
            logger.info(f"Chunks cleaned up for upload {session.upload_id}")
            
        except Exception as e:
            logger.warning(f"Failed to cleanup chunks for upload {session.upload_id}: {e}")
    
    async def _cleanup_expired_sessions(self):
        """
        定期清理过期的上传会话
        """
        while True:
            try:
                await asyncio.sleep(3600)  # 每小时检查一次
                
                current_time = datetime.now()
                expired_sessions = []
                
                for upload_id, session in self.active_uploads.items():
                    # 检查是否超过2小时或会话已完成/失败超过30分钟
                    session_age = (current_time - session.created_at).total_seconds()
                    
                    if (session_age > 7200 or  # 2小时
                        (session.status in ["completed", "failed"] and session_age > 1800)):  # 30分钟
                        expired_sessions.append(upload_id)
                
                # 清理过期会话
                for upload_id in expired_sessions:
                    await self._cleanup_session(upload_id)
                
                if expired_sessions:
                    logger.info(f"Cleaned up {len(expired_sessions)} expired upload sessions")
                    
            except Exception as e:
                logger.error(f"Error in cleanup task: {e}")
    
    async def _cleanup_session(self, upload_id: str):
        """
        清理上传会话
        
        Args:
            upload_id: 上传会话ID
        """
        try:
            if upload_id in self.active_uploads:
                session = self.active_uploads[upload_id]
                
                # 清理临时文件和目录
                if session.temp_dir.exists():
                    import shutil
                    shutil.rmtree(session.temp_dir, ignore_errors=True)
                
                # 从活动会话中移除
                del self.active_uploads[upload_id]
                
                logger.info(f"Upload session {upload_id} cleaned up")
                
        except Exception as e:
            logger.error(f"Failed to cleanup upload session {upload_id}: {e}")
    
    def get_session_status(self, upload_id: str) -> Optional[Dict[str, Any]]:
        """
        获取上传会话状态
        
        Args:
            upload_id: 上传会话ID
            
        Returns:
            Dict: 会话状态信息，如果不存在返回None
        """
        if upload_id not in self.active_uploads:
            return None
        
        return self.active_uploads[upload_id].to_dict()
    
    def list_active_sessions(self) -> List[Dict[str, Any]]:
        """
        获取所有活动的上传会话
        
        Returns:
            List[Dict]: 活动会话列表
        """
        return [session.to_dict() for session in self.active_uploads.values()]
    
    async def process_uploaded_file(self, upload_id: str, collection_name: str) -> Dict[str, Any]:
        """
        处理已上传的文件并导入到MongoDB
        
        Args:
            upload_id: 上传会话ID
            collection_name: 目标集合名称
            
        Returns:
            Dict: 处理结果信息
        """
        if upload_id not in self.active_uploads:
            raise HTTPException(status_code=404, detail="上传会话不存在")
        
        session = self.active_uploads[upload_id]
        
        if session.status != "completed":
            raise HTTPException(status_code=400, detail="上传会话未完成")
        
        file_path = session.temp_dir / session.filename
        
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="上传文件不存在")
        
        try:
            self.performance_monitor.start_monitoring()
            
            # 这里可以集成现有的文件处理逻辑
            # 暂时返回文件信息，实际处理逻辑可以后续添加
            result = {
                "upload_id": upload_id,
                "filename": session.filename,
                "file_path": str(file_path),
                "collection": collection_name,
                "encoding": session.encoding,
                "separator": session.separator,
                "file_size": session.file_size,
                "status": "ready_for_processing"
            }
            
            stats = self.performance_monitor.end_monitoring("file_processing")
            result["performance_stats"] = stats
            
            logger.info(f"File {session.filename} ready for processing to collection {collection_name}")
            
            return result
            
        except Exception as e:
            logger.error(f"Failed to process uploaded file {session.filename}: {e}")
            raise HTTPException(status_code=500, detail=f"文件处理失败: {str(e)}")


# 全局流式处理器实例
stream_processor: Optional[StreamProcessor] = None


def initialize_stream_processor(temp_dir: str = None, max_memory_gb: float = 2.0) -> StreamProcessor:
    """
    初始化全局流式处理器
    
    Args:
        temp_dir: 临时文件目录
        max_memory_gb: 最大内存使用限制（GB）
        
    Returns:
        StreamProcessor: 流式处理器实例
    """
    global stream_processor
    
    if stream_processor is None:
        stream_processor = StreamProcessor(temp_dir, max_memory_gb)
        logger.info(f"全局流式处理器已初始化，内存限制: {max_memory_gb}GB")
    
    return stream_processor


def get_stream_processor() -> Optional[StreamProcessor]:
    """
    获取流式处理器实例
    
    Returns:
        StreamProcessor: 流式处理器实例，如果未初始化返回None
    """
    return stream_processor