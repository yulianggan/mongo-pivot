from typing import List, Dict, Any, Optional
from pymongo import MongoClient
from pymongo.database import Database
from pymongo.collection import Collection
import logging
from datetime import datetime

# 导入模型（处理相对导入）
try:
    from app.models.multi_table import (
        JoinConfig, JoinCondition, JoinType, JoinOperator,
        MultiTablePivotRequest
    )
except ImportError:
    # 处理直接运行的情况
    import sys
    import os
    sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
    from backend.app.models.multi_table import (
        JoinConfig, JoinCondition, JoinType, JoinOperator,
        MultiTablePivotRequest
    )

logger = logging.getLogger(__name__)

class AggregationPipelineBuilder:
    """MongoDB聚合管道构建器，用于多表连接和透视分析"""
    
    def __init__(self, db_client: MongoClient):
        self.client = db_client
        # 获取数据库实例
        import os
        MONGO_DB = os.getenv("MONGO_DB", "ozondatas")
        self.db = db_client[MONGO_DB]
        self.pipeline = []
    
    def build_join_pipeline(self, join_config: JoinConfig) -> List[Dict[str, Any]]:
        """构建连接聚合管道"""
        pipeline = []
        
        # 1. 预过滤左表数据
        if join_config.left_filters:
            pipeline.append({"$match": join_config.left_filters})
        
        # 2. 执行lookup连接
        lookup_stage = self._build_lookup_stage(join_config)
        pipeline.append(lookup_stage)
        
        # 3. 根据连接类型处理结果
        pipeline.extend(self._handle_join_type(join_config.join_type))
        
        return pipeline
    
    def _build_lookup_stage(self, join_config: JoinConfig) -> Dict[str, Any]:
        """构建lookup连接阶段"""
        # 构建let变量
        let_vars = {}
        for condition in join_config.join_conditions:
            let_vars[f"left_{condition.left_field.replace('.', '_')}"] = f"${condition.left_field}"
        
        # 构建lookup子管道
        sub_pipeline = self._build_lookup_pipeline(join_config)
        
        return {
            "$lookup": {
                "from": join_config.right_collection,
                "let": let_vars,
                "pipeline": sub_pipeline,
                "as": "joined_docs"
            }
        }
    
    def _build_lookup_pipeline(self, join_config: JoinConfig) -> List[Dict]:
        """构建lookup子管道"""
        sub_pipeline = []
        
        # 添加右表过滤条件
        if join_config.right_filters:
            sub_pipeline.append({"$match": join_config.right_filters})
        
        # 构建连接条件
        match_conditions = []
        for condition in join_config.join_conditions:
            match_expr = self._build_match_expression(condition)
            match_conditions.append(match_expr)
        
        if match_conditions:
            if len(match_conditions) == 1:
                sub_pipeline.append({"$match": {"$expr": match_conditions[0]}})
            else:
                sub_pipeline.append({"$match": {"$expr": {"$and": match_conditions}}})
        
        return sub_pipeline
    
    def _build_match_expression(self, condition: JoinCondition) -> Dict:
        """构建匹配表达式"""
        left_var = f"$$left_{condition.left_field.replace('.', '_')}"
        right_field = f"${condition.right_field}"
        
        # 处理操作符
        operator_map = {
            JoinOperator.EQ: "$eq",
            JoinOperator.NE: "$ne",
            JoinOperator.GT: "$gt",
            JoinOperator.GTE: "$gte",
            JoinOperator.LT: "$lt",
            JoinOperator.LTE: "$lte"
        }
        
        mongo_operator = operator_map.get(condition.operator, "$eq")
        return {mongo_operator: [left_var, right_field]}
    
    def _handle_join_type(self, join_type: JoinType) -> List[Dict]:
        """根据连接类型处理结果"""
        stages = []
        
        if join_type == JoinType.INNER:
            # 内连接：只保留有匹配的记录
            stages.append({"$match": {"joined_docs": {"$ne": []}}})
        elif join_type == JoinType.LEFT:
            # 左连接：保留所有左表记录，没有匹配的右表字段为null
            # MongoDB的lookup已经处理了这种情况，无需额外操作
            pass
        elif join_type == JoinType.RIGHT:
            # 右连接：只保留右表有匹配的记录，但左表字段可以为null
            stages.append({"$match": {"joined_docs": {"$ne": []}}})
            # 展开右表记录
            stages.append({"$unwind": "$joined_docs"})
            # 使用右表作为主文档
            stages.append({
                "$replaceRoot": {
                    "newRoot": {
                        "$mergeObjects": [
                            "$joined_docs",
                            {"_left_data": "$$ROOT"}
                        ]
                    }
                }
            })
        elif join_type == JoinType.OUTER:
            # 全外连接：保留所有记录，使用preserveNullAndEmptyArrays
            # 这需要在unwind阶段处理
            pass
        
        return stages
    
    def build_pivot_pipeline(self, pivot_request: MultiTablePivotRequest) -> List[Dict[str, Any]]:
        """构建透视表聚合管道"""
        pipeline = []
        
        # 1. 展开连接的文档（保留空数组用于左连接）
        unwind_stage = {
            "$unwind": {
                "path": "$joined_docs",
                "preserveNullAndEmptyArrays": True
            }
        }
        pipeline.append(unwind_stage)
        
        # 2. 重塑文档结构，合并左右表字段
        pipeline.append(self._build_reshape_stage(pivot_request))
        
        # 3. 应用过滤条件
        if pivot_request.filters:
            pipeline.append({"$match": pivot_request.filters})
        
        # 4. 分组聚合
        group_stage = {
            "$group": {
                "_id": self._build_group_id(pivot_request),
                **self._build_aggregation_fields(pivot_request)
            }
        }
        pipeline.append(group_stage)
        
        # 5. 重塑为透视表格式
        pipeline.extend(self._build_pivot_reshape(pivot_request))
        
        # 6. 添加限制
        if pivot_request.limit:
            pipeline.append({"$limit": pivot_request.limit})
        
        return pipeline
    
    def _build_reshape_stage(self, pivot_request: MultiTablePivotRequest) -> Dict:
        """构建文档重塑阶段"""
        # 合并左右表字段到顶层
        reshape_expr = {
            "$addFields": {}
        }
        
        # 添加左表字段
        for field in (pivot_request.row_fields + pivot_request.column_fields + pivot_request.value_fields):
            if not field.startswith("joined_docs."):
                # 这是左表字段，已经存在
                continue
        
        # 添加右表字段到顶层
        for field in (pivot_request.row_fields + pivot_request.column_fields + pivot_request.value_fields):
            if field.startswith("joined_docs."):
                # 提取右表字段名
                right_field = field.replace("joined_docs.", "")
                reshape_expr["$addFields"][field] = f"$joined_docs.{right_field}"
        
        # 如果没有需要重塑的字段，返回空操作
        if not reshape_expr["$addFields"]:
            return {"$addFields": {"_no_op": 1}}
        
        return reshape_expr
    
    def _build_group_id(self, pivot_request: MultiTablePivotRequest) -> Dict:
        """构建分组ID"""
        group_id = {}
        
        # 添加行字段
        for i, field in enumerate(pivot_request.row_fields):
            # 处理嵌套字段名
            safe_field = field.replace(".", "_")
            group_id[f"row_{safe_field}"] = f"${field}"
        
        # 添加列字段
        for i, field in enumerate(pivot_request.column_fields):
            safe_field = field.replace(".", "_")
            group_id[f"col_{safe_field}"] = f"${field}"
        
        return group_id
    
    def _build_aggregation_fields(self, pivot_request: MultiTablePivotRequest) -> Dict:
        """构建聚合字段"""
        agg_fields = {}
        
        for field, func in pivot_request.aggregation_functions.items():
            agg_functions = {
                "sum": "$sum",
                "avg": "$avg",
                "count": "$sum",
                "min": "$min",
                "max": "$max"
            }
            
            if func == "count":
                agg_fields[f"value_{field.replace('.', '_')}"] = {"$sum": 1}
            else:
                mongo_func = agg_functions.get(func, "$sum")
                agg_fields[f"value_{field.replace('.', '_')}"] = {mongo_func: f"${field}"}
        
        return agg_fields
    
    def _build_pivot_reshape(self, pivot_request: MultiTablePivotRequest) -> List[Dict]:
        """构建透视表格式重塑"""
        stages = []
        
        # 添加排序阶段（按行字段排序）
        sort_fields = {}
        for field in pivot_request.row_fields:
            safe_field = field.replace(".", "_")
            sort_fields[f"_id.row_{safe_field}"] = 1
        
        if sort_fields:
            stages.append({"$sort": sort_fields})
        
        return stages
    
    def validate_collections(self, collections: List[str]) -> bool:
        """验证集合是否存在"""
        try:
            db_collections = self.db.list_collection_names()
            for collection in collections:
                if collection not in db_collections:
                    raise ValueError(f"集合 '{collection}' 不存在")
            return True
        except Exception as e:
            logger.error(f"集合验证失败: {str(e)}")
            raise
    
    def get_query_stats(self, pipeline: List[Dict], collection: Collection) -> Dict:
        """获取查询统计信息"""
        try:
            # 执行explain获取执行统计
            explain_result = collection.aggregate(pipeline + [{"$limit": 1}], explain=True)
            
            stats = {
                "pipeline_stages": len(pipeline),
                "timestamp": datetime.now().isoformat(),
                "collection": collection.name
            }
            
            # 解析explain结果
            if isinstance(explain_result, dict):
                stats["execution_stats"] = explain_result.get("executionStats", {})
                stats["query_planner"] = explain_result.get("queryPlanner", {})
            
            return stats
            
        except Exception as e:
            logger.warning(f"获取查询统计失败: {str(e)}")
            return {"error": str(e)}

class MongoJoinCache:
    """MongoDB连接结果缓存"""
    
    def __init__(self, db_client: MongoClient, cache_collection: str = "join_cache"):
        self.client = db_client
        # 获取数据库实例
        import os
        MONGO_DB = os.getenv("MONGO_DB", "ozondatas")
        self.db = db_client[MONGO_DB]
        self.cache_collection = self.db[cache_collection]
        self._ensure_indexes()
    
    def _ensure_indexes(self):
        """确保缓存集合有适当的索引"""
        try:
            self.cache_collection.create_index("cache_key", unique=True)
            self.cache_collection.create_index("expire_at", expireAfterSeconds=0)
        except Exception as e:
            logger.warning(f"创建缓存索引失败: {str(e)}")
    
    def get_cached_result(self, cache_key: str) -> Optional[Dict]:
        """获取缓存的结果"""
        try:
            doc = self.cache_collection.find_one({
                "cache_key": cache_key,
                "$or": [
                    {"expire_at": {"$gt": datetime.now()}},
                    {"expire_at": {"$exists": False}}
                ]
            })
            
            if doc:
                logger.info(f"缓存命中: {cache_key}")
                return doc.get("result")
            
            return None
            
        except Exception as e:
            logger.error(f"获取缓存失败: {str(e)}")
            return None
    
    def cache_result(self, cache_key: str, result: Any, ttl_seconds: int = 3600) -> bool:
        """缓存查询结果"""
        try:
            expire_at = datetime.now().timestamp() + ttl_seconds
            
            self.cache_collection.replace_one(
                {"cache_key": cache_key},
                {
                    "cache_key": cache_key,
                    "result": result,
                    "created_at": datetime.now(),
                    "expire_at": datetime.fromtimestamp(expire_at),
                    "ttl_seconds": ttl_seconds
                },
                upsert=True
            )
            
            logger.info(f"缓存结果: {cache_key}, TTL: {ttl_seconds}s")
            return True
            
        except Exception as e:
            logger.error(f"缓存结果失败: {str(e)}")
            return False
    
    def clear_cache(self, cache_key: str = None) -> bool:
        """清除缓存"""
        try:
            if cache_key:
                result = self.cache_collection.delete_one({"cache_key": cache_key})
                return result.deleted_count > 0
            else:
                result = self.cache_collection.delete_many({})
                return result.deleted_count > 0
                
        except Exception as e:
            logger.error(f"清除缓存失败: {str(e)}")
            return False
    
    def get_cache_stats(self) -> Dict:
        """获取缓存统计信息"""
        try:
            total_count = self.cache_collection.count_documents({})
            
            # 计算即将过期的缓存数量
            soon_expire = self.cache_collection.count_documents({
                "expire_at": {
                    "$gt": datetime.now(),
                    "$lt": datetime.now().timestamp() + 3600  # 1小时内过期
                }
            })
            
            return {
                "total_entries": total_count,
                "soon_to_expire": soon_expire,
                "collection": self.cache_collection.name
            }
            
        except Exception as e:
            logger.error(f"获取缓存统计失败: {str(e)}")
            return {"error": str(e)}