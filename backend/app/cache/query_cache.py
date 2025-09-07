"""
查询结果缓存模块
专门用于缓存MongoDB查询结果，包括多表连接查询
"""
import json
import logging
from typing import Any, Optional, Dict, List
from datetime import datetime
from .manager import CacheManager

logger = logging.getLogger(__name__)

class QueryResultCache:
    """查询结果缓存管理器"""
    
    def __init__(self, cache_manager: CacheManager):
        """
        初始化查询结果缓存
        
        Args:
            cache_manager: 缓存管理器实例
        """
        self.cache = cache_manager
        self.query_prefix = "query_result"
        self.schema_prefix = "collection_schema"
        
    def get_query_result(self, query_signature: str) -> Optional[Dict]:
        """
        获取查询结果缓存
        
        Args:
            query_signature: 查询签名
            
        Returns:
            缓存的查询结果，如果不存在返回None
        """
        result = self.cache.get(self.query_prefix, query_signature)
        if result:
            logger.debug(f"查询缓存命中 (signature: {query_signature[:32]}...)")
        else:
            logger.debug(f"查询缓存未命中 (signature: {query_signature[:32]}...)")
        return result
    
    def set_query_result(self, 
                        query_signature: str, 
                        result: Dict, 
                        ttl: int = 1800) -> bool:
        """
        缓存查询结果（30分钟默认TTL）
        
        Args:
            query_signature: 查询签名
            result: 查询结果
            ttl: 过期时间（秒）
            
        Returns:
            是否设置成功
        """
        # 添加时间戳和元数据
        cache_data = {
            **result,
            "timestamp": datetime.now().isoformat(),
            "cache_version": "1.0"
        }
        
        success = self.cache.set(self.query_prefix, query_signature, cache_data, ttl)
        if success:
            logger.info(f"查询结果缓存成功 (signature: {query_signature[:32]}..., ttl: {ttl}s)")
        else:
            logger.error(f"查询结果缓存失败 (signature: {query_signature[:32]}...)")
        return success
    
    def generate_query_signature(self, request: Dict) -> str:
        """
        生成查询签名
        
        Args:
            request: 查询请求数据
            
        Returns:
            查询签名（用于缓存键）
        """
        # 创建标准化的查询标识
        normalized_request = {
            "collections": sorted(request.get("collections", [])),
            "join_config": self._normalize_join_config(request.get("join_config")),
            "filters": self._normalize_filters(request.get("filters")),
            "fields": {
                "row": sorted(request.get("row_fields", [])),
                "column": sorted(request.get("column_fields", [])),
                "value": sorted(request.get("value_fields", []))
            },
            "aggregations": request.get("aggregation_functions", {}),
            "limit": request.get("limit")
        }
        
        # 生成JSON字符串作为签名
        signature = json.dumps(normalized_request, sort_keys=True, separators=(',', ':'))
        logger.debug(f"生成查询签名: {signature[:100]}...")
        return signature
    
    def _normalize_join_config(self, join_config: Optional[Dict]) -> Optional[Dict]:
        """
        标准化连接配置
        
        Args:
            join_config: 连接配置
            
        Returns:
            标准化的连接配置
        """
        if not join_config:
            return None
            
        return {
            "left_collection": join_config["left_collection"],
            "right_collection": join_config["right_collection"],
            "join_type": join_config["join_type"],
            "conditions": sorted([
                {
                    "left_field": c["left_field"],
                    "right_field": c["right_field"],
                    "operator": c.get("operator", "eq")
                }
                for c in join_config.get("join_conditions", [])
            ], key=lambda x: f"{x['left_field']}_{x['right_field']}")
        }
    
    def _normalize_filters(self, filters: Optional[Dict]) -> Optional[Dict]:
        """
        标准化过滤器配置
        
        Args:
            filters: 过滤器配置
            
        Returns:
            标准化的过滤器配置
        """
        if not filters:
            return None
            
        # 递归排序字典键以确保一致性
        def sort_dict(data):
            if isinstance(data, dict):
                return {k: sort_dict(v) for k, v in sorted(data.items())}
            elif isinstance(data, list):
                return [sort_dict(item) for item in data]
            else:
                return data
        
        return sort_dict(filters)
    
    def invalidate_collection_queries(self, collection_name: str) -> int:
        """
        失效涉及指定集合的所有查询缓存
        
        Args:
            collection_name: 集合名称
            
        Returns:
            失效的缓存数量
        """
        pattern = f"{self.query_prefix}:*{collection_name}*"
        invalidated_count = self.cache.invalidate_pattern(pattern)
        logger.info(f"失效集合 '{collection_name}' 相关缓存: {invalidated_count} 个")
        return invalidated_count
    
    def invalidate_all_queries(self) -> int:
        """
        失效所有查询缓存
        
        Returns:
            失效的缓存数量
        """
        pattern = f"{self.query_prefix}:*"
        invalidated_count = self.cache.invalidate_pattern(pattern)
        logger.info(f"失效所有查询缓存: {invalidated_count} 个")
        return invalidated_count
    
    def get_cache_info(self, query_signature: str) -> Dict[str, Any]:
        """
        获取查询缓存信息
        
        Args:
            query_signature: 查询签名
            
        Returns:
            缓存信息
        """
        key = self.cache._generate_key(self.query_prefix, query_signature)
        ttl = self.cache.get_ttl(self.query_prefix, query_signature)
        exists = self.cache.exists(self.query_prefix, query_signature)
        
        return {
            "signature": query_signature,
            "cache_key": key,
            "exists": exists,
            "ttl": ttl,
            "expires_at": datetime.fromtimestamp(datetime.now().timestamp() + ttl).isoformat() if ttl > 0 else None
        }