from fastapi import APIRouter, HTTPException, Depends, Query
from typing import List, Dict, Any, Optional
import logging
import time
from datetime import datetime

from pymongo import MongoClient
from app.models.multi_table import (
    MultiTablePivotRequest, MultiTableQueryResponse,
    CollectionSchema, JoinFieldSuggestion, QueryExplainResponse,
    JoinConfig
)
from app.services.mongo_join import AggregationPipelineBuilder, MongoJoinCache
from app.services.key_matcher import CompositeKeyMatcher
from app.services.validation import validate_multi_table_request, MultiTableValidator, CollectionValidator

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v2/multi-table", tags=["multi-table"])

# 依赖注入
def get_db_client() -> MongoClient:
    """获取MongoDB客户端"""
    import sys
    import os
    sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))))
    from backend.db import get_client
    return get_client()

def get_pipeline_builder(db_client: MongoClient = Depends(get_db_client)) -> AggregationPipelineBuilder:
    """获取聚合管道构建器"""
    return AggregationPipelineBuilder(db_client)

def get_cache(db_client: MongoClient = Depends(get_db_client)) -> MongoJoinCache:
    """获取缓存服务"""
    return MongoJoinCache(db_client)

def get_key_matcher() -> CompositeKeyMatcher:
    """获取键匹配器"""
    return CompositeKeyMatcher()

@router.post("/query", response_model=MultiTableQueryResponse)
async def multi_table_query(
    request: MultiTablePivotRequest,
    use_cache: bool = Query(True, description="是否使用缓存"),
    cache_ttl: int = Query(3600, description="缓存TTL(秒)"),
    builder: AggregationPipelineBuilder = Depends(get_pipeline_builder),
    cache: MongoJoinCache = Depends(get_cache)
):
    """
    多表连接透视查询
    
    支持多种连接类型和聚合函数，提供高性能的多表数据分析能力。
    """
    start_time = time.time()
    
    try:
        # 验证请求参数
        validation_result = validate_multi_table_request(request)
        if not validation_result.is_valid:
            error_messages = []
            for error in validation_result.errors:
                error_messages.append(f"{error['field']}: {error['message']}")
            raise HTTPException(status_code=400, detail=f"请求验证失败: {'; '.join(error_messages)}")
        
        # 如果有警告，记录日志
        if validation_result.warnings:
            for warning in validation_result.warnings:
                logger.warning(f"请求警告 - {warning['field']}: {warning['message']}")
        
        # 验证集合存在性
        collections_to_validate = [
            request.join_config.left_collection,
            request.join_config.right_collection
        ]
        # 检查集合是否在允许的集合列表中
        from backend.db import list_collections
        allowed_collections = list_collections()
        
        for collection in collections_to_validate:
            if collection not in allowed_collections:
                raise ValueError(f"集合 '{collection}' 不在允许的集合列表中")
        
        # 生成缓存键
        cache_key = None
        if use_cache:
            import hashlib
            import json
            request_dict = request.dict()
            request_str = json.dumps(request_dict, sort_keys=True, default=str)
            cache_key = hashlib.md5(request_str.encode()).hexdigest()
            
            # 尝试从缓存获取
            cached_result = cache.get_cached_result(cache_key)
            if cached_result:
                logger.info(f"从缓存返回结果: {cache_key}")
                return MultiTableQueryResponse(**cached_result)
        
        # 构建聚合管道
        logger.info(f"构建多表连接管道: {request.join_config.left_collection} -> {request.join_config.right_collection}")
        
        join_pipeline = builder.build_join_pipeline(request.join_config)
        pivot_pipeline = builder.build_pivot_pipeline(request)
        
        # 合并管道
        full_pipeline = join_pipeline + pivot_pipeline
        
        # 执行查询
        from backend.db import get_collection
        collection = get_collection(request.join_config.left_collection)
        cursor = collection.aggregate(full_pipeline, allowDiskUse=True)
        result = list(cursor)
        
        # 获取查询统计
        stats = builder.get_query_stats(full_pipeline, collection)
        
        # 构建响应
        response_data = {
            "data": result,
            "stats": {
                **stats,
                "execution_time": round(time.time() - start_time, 3),
                "result_count": len(result),
                "timestamp": datetime.now().isoformat()
            },
            "pipeline": full_pipeline
        }
        
        # 缓存结果
        if use_cache and cache_key:
            cache.cache_result(cache_key, response_data, cache_ttl)
        
        logger.info(f"多表查询完成: 结果数={len(result)}, 执行时间={response_data['stats']['execution_time']}s")
        
        return MultiTableQueryResponse(**response_data)
        
    except ValueError as e:
        logger.error(f"集合验证失败: {str(e)}")
        raise HTTPException(status_code=400, detail=f"集合验证失败: {str(e)}")
    except Exception as e:
        logger.error(f"多表查询错误: {str(e)}")
        raise HTTPException(status_code=500, detail=f"查询执行失败: {str(e)}")

@router.get("/collections/{collection}/schema", response_model=CollectionSchema)
async def get_collection_schema(
    collection: str,
    sample_size: int = Query(100, ge=10, le=1000, description="采样文档数量"),
    db_client: MongoClient = Depends(get_db_client)
):
    """
    获取集合结构信息，用于连接字段选择
    
    分析集合中的文档结构，返回字段类型、分布等信息。
    """
    try:
        # 验证集合存在
        from backend.db import list_collections, get_collection
        allowed_collections = list_collections()
        
        if collection not in allowed_collections:
            raise HTTPException(status_code=404, detail=f"集合 '{collection}' 不存在或不允许访问")
        
        # 获取集合并采样文档
        coll = get_collection(collection)
        sample_docs = list(coll.aggregate([
            {"$sample": {"size": sample_size}},
            {"$project": {"_id": 0}}
        ]))
        
        if not sample_docs:
            raise HTTPException(status_code=404, detail=f"集合 '{collection}' 为空")
        
        # 分析模式
        schema = await analyze_collection_schema(sample_docs, collection)
        
        return CollectionSchema(
            collection=collection,
            schema=schema,
            sample_count=len(sample_docs)
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取集合模式失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"分析集合结构失败: {str(e)}")

@router.post("/query/explain", response_model=QueryExplainResponse)
async def explain_multi_table_query(
    request: MultiTablePivotRequest,
    builder: AggregationPipelineBuilder = Depends(get_pipeline_builder)
):
    """
    多表查询执行计划分析
    
    分析查询的执行计划，提供性能优化建议。
    """
    try:
        # 验证请求参数
        validation_result = validate_multi_table_request(request)
        if not validation_result.is_valid:
            error_messages = []
            for error in validation_result.errors:
                error_messages.append(f"{error['field']}: {error['message']}")
            raise HTTPException(status_code=400, detail=f"请求验证失败: {'; '.join(error_messages)}")
        
        # 验证集合存在性
        collections_to_validate = [
            request.join_config.left_collection,
            request.join_config.right_collection
        ]
        # 检查集合是否在允许的集合列表中
        from backend.db import list_collections
        allowed_collections = list_collections()
        
        for collection in collections_to_validate:
            if collection not in allowed_collections:
                raise ValueError(f"集合 '{collection}' 不在允许的集合列表中")
        
        # 构建管道
        join_pipeline = builder.build_join_pipeline(request.join_config)
        pivot_pipeline = builder.build_pivot_pipeline(request)
        full_pipeline = join_pipeline + pivot_pipeline
        
        # 获取执行计划
        from backend.db import get_collection
        collection = get_collection(request.join_config.left_collection)
        
        # 使用explain分析执行计划
        explain_result = collection.aggregate(
            full_pipeline + [{"$limit": 1}], 
            explain=True
        )
        
        # 生成优化建议
        optimization_suggestions = generate_optimization_suggestions(explain_result, full_pipeline)
        
        return QueryExplainResponse(
            execution_plan=explain_result if isinstance(explain_result, dict) else {},
            pipeline=full_pipeline,
            optimization_suggestions=optimization_suggestions
        )
        
    except ValueError as e:
        logger.error(f"集合验证失败: {str(e)}")
        raise HTTPException(status_code=400, detail=f"集合验证失败: {str(e)}")
    except Exception as e:
        logger.error(f"查询分析失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"查询分析失败: {str(e)}")

@router.get("/fields/suggestions", response_model=List[JoinFieldSuggestion])
async def get_join_field_suggestions(
    left_collection: str = Query(..., description="左表集合名称"),
    right_collection: str = Query(..., description="右表集合名称"),
    confidence_threshold: float = Query(0.7, ge=0.0, le=1.0, description="置信度阈值"),
    sample_size: int = Query(100, ge=10, le=1000, description="采样文档数量"),
    db_client: MongoClient = Depends(get_db_client),
    key_matcher: CompositeKeyMatcher = Depends(get_key_matcher)
):
    """
    获取连接字段建议
    
    基于字段名、类型、数据分布等特征，智能推荐连接字段。
    """
    try:
        db = db_client.get_database()
        
        # 验证集合存在
        from backend.db import list_collections, get_collection
        allowed_collections = list_collections()
        
        if left_collection not in allowed_collections:
            raise HTTPException(status_code=404, detail=f"左表集合 '{left_collection}' 不存在或不允许访问")
        if right_collection not in allowed_collections:
            raise HTTPException(status_code=404, detail=f"右表集合 '{right_collection}' 不存在或不允许访问")
        
        # 获取两个集合的采样数据
        left_coll = get_collection(left_collection)
        right_coll = get_collection(right_collection)
        
        left_sample = list(left_coll.aggregate([
            {"$sample": {"size": sample_size}},
            {"$project": {"_id": 0}}
        ]))
        
        right_sample = list(right_coll.aggregate([
            {"$sample": {"size": sample_size}},
            {"$project": {"_id": 0}}
        ]))
        
        if not left_sample or not right_sample:
            raise HTTPException(status_code=404, detail="采样数据不足，无法生成建议")
        
        # 分析模式
        left_schema = await analyze_collection_schema(left_sample, left_collection)
        right_schema = await analyze_collection_schema(right_sample, right_collection)
        
        # 设置匹配器的阈值
        key_matcher.similarity_threshold = confidence_threshold
        
        # 生成建议
        suggestions = key_matcher.suggest_join_fields(left_schema, right_schema)
        
        logger.info(f"生成连接字段建议: {left_collection} -> {right_collection}, 建议数={len(suggestions)}")
        
        return suggestions
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"生成字段建议失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"生成连接字段建议失败: {str(e)}")

@router.post("/join/recommendations")
async def get_join_recommendations(
    left_collection: str,
    right_collection: str,
    db_client: MongoClient = Depends(get_db_client),
    key_matcher: CompositeKeyMatcher = Depends(get_key_matcher)
):
    """
    获取连接配置推荐
    
    基于集合结构分析，推荐完整的连接配置。
    """
    try:
        db = db_client.get_database()
        
        # 验证集合存在
        from backend.db import list_collections, get_collection
        allowed_collections = list_collections()
        
        if left_collection not in allowed_collections:
            raise HTTPException(status_code=404, detail=f"左表集合 '{left_collection}' 不存在或不允许访问")
        if right_collection not in allowed_collections:
            raise HTTPException(status_code=404, detail=f"右表集合 '{right_collection}' 不存在或不允许访问")
        
        # 获取采样数据
        left_coll = get_collection(left_collection)
        right_coll = get_collection(right_collection)
        
        left_sample = list(left_coll.aggregate([
            {"$sample": {"size": 100}},
            {"$project": {"_id": 0}}
        ]))
        
        right_sample = list(right_coll.aggregate([
            {"$sample": {"size": 100}},
            {"$project": {"_id": 0}}
        ]))
        
        if not left_sample or not right_sample:
            raise HTTPException(status_code=404, detail="采样数据不足，无法生成推荐")
        
        # 分析模式
        left_schema = await analyze_collection_schema(left_sample, left_collection)
        right_schema = await analyze_collection_schema(right_sample, right_collection)
        
        # 生成推荐
        recommendation = key_matcher.generate_join_recommendations(
            left_collection, right_collection, left_schema, right_schema
        )
        
        return recommendation
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"生成连接推荐失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"生成连接推荐失败: {str(e)}")

@router.get("/cache/stats")
async def get_cache_stats(
    cache: MongoJoinCache = Depends(get_cache)
):
    """
    获取缓存统计信息
    
    返回连接查询缓存的使用情况。
    """
    try:
        stats = cache.get_cache_stats()
        return stats
    except Exception as e:
        logger.error(f"获取缓存统计失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"获取缓存统计失败: {str(e)}")

@router.delete("/cache")
async def clear_cache(
    cache_key: Optional[str] = Query(None, description="要清除的缓存键，为空则清除所有缓存"),
    cache: MongoJoinCache = Depends(get_cache)
):
    """
    清除缓存
    
    清除指定的缓存条目或所有缓存。
    """
    try:
        success = cache.clear_cache(cache_key)
        
        if cache_key:
            message = f"缓存键 '{cache_key}' 清除成功" if success else f"缓存键 '{cache_key}' 不存在"
        else:
            message = "所有缓存已清除"
        
        return {
            "success": success,
            "message": message,
            "cleared_key": cache_key
        }
        
    except Exception as e:
        logger.error(f"清除缓存失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"清除缓存失败: {str(e)}")

# 辅助函数
async def analyze_collection_schema(sample_docs: List[Dict], collection_name: str) -> Dict[str, Any]:
    """分析集合模式"""
    
    if not sample_docs:
        return {}
    
    schema = {}
    
    # 收集所有可能的字段
    all_fields = set()
    for doc in sample_docs:
        all_fields.update(doc.keys())
    
    # 分析每个字段
    for field in all_fields:
        field_info = {
            'type': 'unknown',
            'sample_values': [],
            'null_count': 0,
            'unique_count': 0,
            'total_count': len(sample_docs)
        }
        
        values = []
        for doc in sample_docs:
            if field in doc:
                value = doc[field]
                values.append(value)
                
                # 收集样本值（最多5个不同的值）
                if len(field_info['sample_values']) < 5 and value not in field_info['sample_values']:
                    field_info['sample_values'].append(value)
            else:
                field_info['null_count'] += 1
        
        # 分析数据类型
        if values:
            field_info['type'] = infer_field_type(values)
            field_info['unique_count'] = len(set(values))
        
        schema[field] = field_info
    
    return schema

def infer_field_type(values: List[Any]) -> str:
    """推断字段类型"""
    
    if not values:
        return 'unknown'
    
    # 检查是否为数字
    try:
        float_values = [float(v) for v in values if v is not None]
        if len(float_values) == len(values):
            # 检查是否为整数
            if all(v == int(v) for v in float_values):
                return 'int'
            else:
                return 'float'
    except (ValueError, TypeError):
        pass
    
    # 检查是否为布尔值
    bool_values = [v for v in values if v is not None]
    if all(v in [True, False, 'true', 'false', 'True', 'False', 1, 0] for v in bool_values):
        return 'boolean'
    
    # 检查是否为日期
    for value in values:
        if value is not None:
            try:
                # 尝试解析为日期
                import dateutil.parser
                dateutil.parser.parse(str(value))
                return 'date'
            except:
                pass
    
    # 默认为字符串
    return 'string'

def generate_optimization_suggestions(explain_result: Dict, pipeline: List[Dict]) -> List[str]:
    """生成优化建议"""
    
    suggestions = []
    
    # 基本建议
    suggestions.append("确保连接字段上有适当的索引")
    suggestions.append("考虑在过滤条件中使用索引字段")
    suggestions.append("对于大数据集，考虑使用分片或分区")
    
    # 基于执行统计的建议
    if isinstance(explain_result, dict):
        execution_stats = explain_result.get('executionStats', {})
        
        if execution_stats.get('totalDocsExamined', 0) > 10000:
            suggestions.append("检查查询是否扫描了过多文档，考虑添加索引")
        
        if execution_stats.get('totalKeysExamined', 0) == 0:
            suggestions.append("查询未使用索引，建议为连接字段创建索引")
    
    # 管道优化建议
    if len(pipeline) > 10:
        suggestions.append("聚合管道阶段较多，考虑简化查询逻辑")
    
    # 内存使用建议
    suggestions.append("监控查询内存使用情况，必要时调整allowDiskUse设置")
    
    return suggestions