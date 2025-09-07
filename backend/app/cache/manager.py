"""
Redis缓存管理器
提供统一的缓存操作接口，支持数据压缩和序列化
"""
import redis
import json
import hashlib
import pickle
import gzip
import logging
from typing import Any, Optional, Dict, List
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)

class CacheManager:
    """Redis缓存管理器"""
    
    def __init__(self, 
                 redis_url: str = "redis://localhost:6379/0",
                 default_ttl: int = 3600,
                 compression_threshold: int = 1024):
        """
        初始化缓存管理器
        
        Args:
            redis_url: Redis连接URL
            default_ttl: 默认缓存过期时间（秒）
            compression_threshold: 数据压缩阈值（字节）
        """
        try:
            self.redis_client = redis.from_url(redis_url, decode_responses=False)
            # 测试连接
            self.redis_client.ping()
            logger.info(f"Redis缓存连接成功: {redis_url}")
        except Exception as e:
            logger.error(f"Redis连接失败: {e}")
            raise
            
        self.default_ttl = default_ttl
        self.compression_threshold = compression_threshold
    
    def _generate_key(self, prefix: str, identifier: str) -> str:
        """
        生成缓存键
        
        Args:
            prefix: 键前缀
            identifier: 标识符
            
        Returns:
            生成的缓存键
        """
        key_hash = hashlib.md5(identifier.encode()).hexdigest()
        return f"{prefix}:{key_hash}"
    
    def _serialize_data(self, data: Any) -> bytes:
        """
        序列化数据
        
        Args:
            data: 要序列化的数据
            
        Returns:
            序列化后的字节数据
        """
        serialized = pickle.dumps(data)
        
        # 大数据压缩
        if len(serialized) > self.compression_threshold:
            serialized = gzip.compress(serialized)
            
        return serialized
    
    def _deserialize_data(self, data: bytes) -> Any:
        """
        反序列化数据
        
        Args:
            data: 要反序列化的字节数据
            
        Returns:
            反序列化后的数据
        """
        try:
            # 尝试解压缩
            try:
                data = gzip.decompress(data)
            except:
                pass  # 数据未压缩
            
            return pickle.loads(data)
        except Exception as e:
            logger.error(f"数据反序列化失败: {e}")
            raise ValueError(f"Failed to deserialize data: {e}")
    
    def get(self, prefix: str, identifier: str) -> Optional[Any]:
        """
        获取缓存数据
        
        Args:
            prefix: 键前缀
            identifier: 标识符
            
        Returns:
            缓存数据，如果不存在返回None
        """
        key = self._generate_key(prefix, identifier)
        try:
            cached_data = self.redis_client.get(key)
            if cached_data:
                return self._deserialize_data(cached_data)
            return None
        except Exception as e:
            logger.error(f"缓存获取失败 (key: {key}): {e}")
            return None
    
    def set(self, prefix: str, identifier: str, data: Any, ttl: Optional[int] = None) -> bool:
        """
        设置缓存数据
        
        Args:
            prefix: 键前缀
            identifier: 标识符
            data: 要缓存的数据
            ttl: 过期时间（秒），None使用默认值
            
        Returns:
            是否设置成功
        """
        key = self._generate_key(prefix, identifier)
        ttl = ttl or self.default_ttl
        
        try:
            serialized_data = self._serialize_data(data)
            result = self.redis_client.setex(key, ttl, serialized_data)
            if result:
                logger.debug(f"缓存设置成功 (key: {key}, ttl: {ttl}s)")
            return bool(result)
        except Exception as e:
            logger.error(f"缓存设置失败 (key: {key}): {e}")
            return False
    
    def delete(self, prefix: str, identifier: str) -> bool:
        """
        删除缓存数据
        
        Args:
            prefix: 键前缀
            identifier: 标识符
            
        Returns:
            是否删除成功
        """
        key = self._generate_key(prefix, identifier)
        try:
            result = self.redis_client.delete(key)
            if result:
                logger.debug(f"缓存删除成功 (key: {key})")
            return bool(result)
        except Exception as e:
            logger.error(f"缓存删除失败 (key: {key}): {e}")
            return False
    
    def invalidate_pattern(self, pattern: str) -> int:
        """
        按模式批量删除缓存
        
        Args:
            pattern: 匹配模式（支持Redis通配符）
            
        Returns:
            删除的键数量
        """
        try:
            keys = self.redis_client.keys(pattern)
            if keys:
                deleted_count = self.redis_client.delete(*keys)
                logger.info(f"批量删除缓存成功 (pattern: {pattern}, count: {deleted_count})")
                return deleted_count
            return 0
        except Exception as e:
            logger.error(f"批量删除缓存失败 (pattern: {pattern}): {e}")
            return 0
    
    def exists(self, prefix: str, identifier: str) -> bool:
        """
        检查缓存是否存在
        
        Args:
            prefix: 键前缀
            identifier: 标识符
            
        Returns:
            是否存在
        """
        key = self._generate_key(prefix, identifier)
        try:
            return bool(self.redis_client.exists(key))
        except Exception as e:
            logger.error(f"缓存存在性检查失败 (key: {key}): {e}")
            return False
    
    def get_ttl(self, prefix: str, identifier: str) -> int:
        """
        获取缓存剩余过期时间
        
        Args:
            prefix: 键前缀
            identifier: 标识符
            
        Returns:
            剩余过期时间（秒），-1表示永不过期，-2表示不存在
        """
        key = self._generate_key(prefix, identifier)
        try:
            return self.redis_client.ttl(key)
        except Exception as e:
            logger.error(f"获取缓存TTL失败 (key: {key}): {e}")
            return -2
    
    def get_stats(self) -> Dict[str, Any]:
        """
        获取Redis统计信息
        
        Returns:
            Redis统计信息
        """
        try:
            info = self.redis_client.info()
            return {
                "used_memory": info.get("used_memory_human", "0B"),
                "connected_clients": info.get("connected_clients", 0),
                "total_commands_processed": info.get("total_commands_processed", 0),
                "keyspace_hits": info.get("keyspace_hits", 0),
                "keyspace_misses": info.get("keyspace_misses", 0),
                "hit_ratio": info.get("keyspace_hits", 0) / max(info.get("keyspace_hits", 0) + info.get("keyspace_misses", 0), 1),
                "uptime_in_seconds": info.get("uptime_in_seconds", 0),
                "used_memory_peak": info.get("used_memory_peak_human", "0B")
            }
        except Exception as e:
            logger.error(f"获取Redis统计信息失败: {e}")
            return {}
    
    def flush_all(self) -> bool:
        """
        清空所有缓存
        
        Returns:
            是否清空成功
        """
        try:
            self.redis_client.flushdb()
            logger.info("缓存已清空")
            return True
        except Exception as e:
            logger.error(f"清空缓存失败: {e}")
            return False