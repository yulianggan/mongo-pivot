from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field, validator
from datetime import datetime
import re
import logging

from app.models.multi_table import (
    JoinConfig, JoinCondition, JoinType, JoinOperator,
    MultiTablePivotRequest
)

logger = logging.getLogger(__name__)

class ValidationError(Exception):
    """验证错误异常"""
    def __init__(self, message: str, field: str = None, code: str = None):
        self.message = message
        self.field = field
        self.code = code
        super().__init__(message)

class ValidationResult(BaseModel):
    """验证结果"""
    is_valid: bool
    errors: List[Dict[str, Any]] = []
    warnings: List[Dict[str, Any]] = []
    suggestions: List[Dict[str, Any]] = []

class MultiTableValidator:
    """多表连接查询验证器"""
    
    def __init__(self):
        self.max_fields_limit = 50
        self.max_conditions_limit = 10
        self.max_pipeline_stages = 20
        self.reserved_field_names = {'_id', 'created_at', 'updated_at'}
    
    def validate_request(self, request: MultiTablePivotRequest) -> ValidationResult:
        """验证多表查询请求"""
        result = ValidationResult(is_valid=True)
        
        try:
            # 验证连接配置
            self._validate_join_config(request.join_config, result)
            
            # 验证字段配置
            self._validate_field_config(request, result)
            
            # 验证聚合函数
            self._validate_aggregation_functions(request, result)
            
            # 验证过滤条件
            self._validate_filters(request, result)
            
            # 验证限制参数
            self._validate_limits(request, result)
            
            # 性能验证
            self._validate_performance(request, result)
            
            # 安全性验证
            self._validate_security(request, result)
            
        except ValidationError as e:
            result.is_valid = False
            result.errors.append({
                'field': e.field,
                'message': e.message,
                'code': e.code or 'VALIDATION_ERROR'
            })
        
        return result
    
    def _validate_join_config(self, join_config: JoinConfig, result: ValidationResult):
        """验证连接配置"""
        
        # 验证集合名称
        if not join_config.left_collection or not join_config.left_collection.strip():
            result.errors.append({
                'field': 'join_config.left_collection',
                'message': '左表集合名称不能为空',
                'code': 'EMPTY_COLLECTION_NAME'
            })
            result.is_valid = False
        
        if not join_config.right_collection or not join_config.right_collection.strip():
            result.errors.append({
                'field': 'join_config.right_collection',
                'message': '右表集合名称不能为空',
                'code': 'EMPTY_COLLECTION_NAME'
            })
            result.is_valid = False
        
        # 验证集合名称格式
        collection_pattern = r'^[a-zA-Z][a-zA-Z0-9_]*$'
        if join_config.left_collection and not re.match(collection_pattern, join_config.left_collection):
            result.errors.append({
                'field': 'join_config.left_collection',
                'message': '集合名称格式无效，必须以字母开头，只能包含字母、数字和下划线',
                'code': 'INVALID_COLLECTION_NAME'
            })
            result.is_valid = False
        
        if join_config.right_collection and not re.match(collection_pattern, join_config.right_collection):
            result.errors.append({
                'field': 'join_config.right_collection',
                'message': '集合名称格式无效，必须以字母开头，只能包含字母、数字和下划线',
                'code': 'INVALID_COLLECTION_NAME'
            })
            result.is_valid = False
        
        # 验证连接条件
        if not join_config.join_conditions:
            result.errors.append({
                'field': 'join_config.join_conditions',
                'message': '至少需要指定一个连接条件',
                'code': 'NO_JOIN_CONDITIONS'
            })
            result.is_valid = False
        elif len(join_config.join_conditions) > self.max_conditions_limit:
            result.errors.append({
                'field': 'join_config.join_conditions',
                'message': f'连接条件数量不能超过{self.max_conditions_limit}个',
                'code': 'TOO_MANY_CONDITIONS'
            })
            result.is_valid = False
        
        # 验证每个连接条件
        for i, condition in enumerate(join_config.join_conditions):
            self._validate_join_condition(condition, i, result)
        
        # 验证连接类型
        valid_join_types = {JoinType.INNER, JoinType.LEFT, JoinType.RIGHT, JoinType.OUTER}
        if join_config.join_type not in valid_join_types:
            result.errors.append({
                'field': 'join_config.join_type',
                'message': f'无效的连接类型: {join_config.join_type}',
                'code': 'INVALID_JOIN_TYPE'
            })
            result.is_valid = False
    
    def _validate_join_condition(self, condition: JoinCondition, index: int, result: ValidationResult):
        """验证单个连接条件"""
        
        # 验证字段名称
        if not condition.left_field or not condition.left_field.strip():
            result.errors.append({
                'field': f'join_config.join_conditions[{index}].left_field',
                'message': '左表字段名称不能为空',
                'code': 'EMPTY_FIELD_NAME'
            })
            result.is_valid = False
        
        if not condition.right_field or not condition.right_field.strip():
            result.errors.append({
                'field': f'join_config.join_conditions[{index}].right_field',
                'message': '右表字段名称不能为空',
                'code': 'EMPTY_FIELD_NAME'
            })
            result.is_valid = False
        
        # 验证字段名称格式
        field_pattern = r'^[a-zA-Z_][a-zA-Z0-9_.]*$'
        if condition.left_field and not re.match(field_pattern, condition.left_field):
            result.errors.append({
                'field': f'join_config.join_conditions[{index}].left_field',
                'message': '字段名称格式无效，只能包含字母、数字、下划点和下划线',
                'code': 'INVALID_FIELD_NAME'
            })
            result.is_valid = False
        
        if condition.right_field and not re.match(field_pattern, condition.right_field):
            result.errors.append({
                'field': f'join_config.join_conditions[{index}].right_field',
                'message': '字段名称格式无效，只能包含字母、数字、点和下划线',
                'code': 'INVALID_FIELD_NAME'
            })
            result.is_valid = False
        
        # 检查保留字段名
        if condition.left_field in self.reserved_field_names:
            result.warnings.append({
                'field': f'join_config.join_conditions[{index}].left_field',
                'message': f'使用保留字段名: {condition.left_field}',
                'code': 'RESERVED_FIELD_NAME'
            })
        
        if condition.right_field in self.reserved_field_names:
            result.warnings.append({
                'field': f'join_config.join_conditions[{index}].right_field',
                'message': f'使用保留字段名: {condition.right_field}',
                'code': 'RESERVED_FIELD_NAME'
            })
    
    def _validate_field_config(self, request: MultiTablePivotRequest, result: ValidationResult):
        """验证字段配置"""
        
        total_fields = len(request.row_fields) + len(request.column_fields) + len(request.value_fields)
        
        if total_fields == 0:
            result.errors.append({
                'field': 'fields',
                'message': '至少需要指定一个字段（行、列或值字段）',
                'code': 'NO_FIELDS_SPECIFIED'
            })
            result.is_valid = False
        elif total_fields > self.max_fields_limit:
            result.errors.append({
                'field': 'fields',
                'message': f'字段总数不能超过{self.max_fields_limit}个',
                'code': 'TOO_MANY_FIELDS'
            })
            result.is_valid = False
        
        # 验证字段名称
        all_fields = request.row_fields + request.column_fields + request.value_fields
        for field in all_fields:
            if not field or not field.strip():
                result.errors.append({
                    'field': 'fields',
                    'message': '字段名称不能为空',
                    'code': 'EMPTY_FIELD_NAME'
                })
                result.is_valid = False
                break
            
            # 验证字段格式
            field_pattern = r'^[a-zA-Z_][a-zA-Z0-9_.]*$'
            if not re.match(field_pattern, field):
                result.errors.append({
                    'field': 'fields',
                    'message': f'字段名称格式无效: {field}',
                    'code': 'INVALID_FIELD_NAME'
                })
                result.is_valid = False
                break
        
        # 检查重复字段
        if len(set(all_fields)) != len(all_fields):
            result.warnings.append({
                'field': 'fields',
                'message': '检测到重复字段名，可能导致意外结果',
                'code': 'DUPLICATE_FIELDS'
            })
    
    def _validate_aggregation_functions(self, request: MultiTablePivotRequest, result: ValidationResult):
        """验证聚合函数"""
        
        valid_functions = {'sum', 'avg', 'count', 'min', 'max', 'first', 'last'}
        
        for field, func in request.aggregation_functions.items():
            if func not in valid_functions:
                result.errors.append({
                    'field': f'aggregation_functions.{field}',
                    'message': f'无效的聚合函数: {func}，支持的函数: {", ".join(valid_functions)}',
                    'code': 'INVALID_AGGREGATION_FUNCTION'
                })
                result.is_valid = False
        
        # 验证值字段与聚合函数的对应关系
        for value_field in request.value_fields:
            if value_field not in request.aggregation_functions:
                result.warnings.append({
                    'field': f'aggregation_functions',
                    'message': f'值字段 {value_field} 没有指定聚合函数，将使用默认聚合函数',
                    'code': 'MISSING_AGGREGATION_FUNCTION'
                })
    
    def _validate_filters(self, request: MultiTablePivotRequest, result: ValidationResult):
        """验证过滤条件"""
        
        # 验证左表过滤条件
        if request.join_config.left_filters:
            self._validate_mongo_filter(request.join_config.left_filters, 'join_config.left_filters', result)
        
        # 验证右表过滤条件
        if request.join_config.right_filters:
            self._validate_mongo_filter(request.join_config.right_filters, 'join_config.right_filters', result)
        
        # 验证通用过滤条件
        if request.filters:
            self._validate_mongo_filter(request.filters, 'filters', result)
    
    def _validate_mongo_filter(self, filter_dict: Dict, field_path: str, result: ValidationResult):
        """验证MongoDB过滤条件"""
        
        if not isinstance(filter_dict, dict):
            result.errors.append({
                'field': field_path,
                'message': '过滤条件必须是字典类型',
                'code': 'INVALID_FILTER_TYPE'
            })
            result.is_valid = False
            return
        
        # 检查潜在的恶意操作符
        dangerous_operators = {'$where', '$mapReduce', '$accumulator', '$function', '$accumulator'}
        filter_str = str(filter_dict)
        
        for operator in dangerous_operators:
            if operator in filter_str:
                result.errors.append({
                    'field': field_path,
                    'message': f'检测到潜在危险操作符: {operator}',
                    'code': 'DANGEROUS_OPERATOR'
                })
                result.is_valid = False
        
        # 检查过滤条件的复杂度
        if len(str(filter_dict)) > 1000:
            result.warnings.append({
                'field': field_path,
                'message': '过滤条件过于复杂，可能影响查询性能',
                'code': 'COMPLEX_FILTER'
            })
    
    def _validate_limits(self, request: MultiTablePivotRequest, result: ValidationResult):
        """验证限制参数"""
        
        if request.limit is not None:
            if request.limit < 1:
                result.errors.append({
                    'field': 'limit',
                    'message': '限制数量必须大于0',
                    'code': 'INVALID_LIMIT'
                })
                result.is_valid = False
            elif request.limit > 100000:
                result.warnings.append({
                    'field': 'limit',
                    'message': '限制数量超过100000，可能影响性能',
                    'code': 'LARGE_LIMIT'
                })
    
    def _validate_performance(self, request: MultiTablePivotRequest, result: ValidationResult):
        """验证性能相关参数"""
        
        # 计算复杂度分数
        complexity_score = 0
        
        # 连接条件复杂度
        complexity_score += len(request.join_config.join_conditions) * 10
        
        # 字段数量复杂度
        total_fields = len(request.row_fields) + len(request.column_fields) + len(request.value_fields)
        complexity_score += total_fields * 5
        
        # 聚合函数复杂度
        complexity_score += len(request.aggregation_functions) * 3
        
        # 过滤条件复杂度
        if request.join_config.left_filters:
            complexity_score += len(str(request.join_config.left_filters)) // 50
        if request.join_config.right_filters:
            complexity_score += len(str(request.join_config.right_filters)) // 50
        if request.filters:
            complexity_score += len(str(request.filters)) // 50
        
        # 根据复杂度给出建议
        if complexity_score > 200:
            result.warnings.append({
                'field': 'request',
                'message': '查询复杂度较高，建议添加索引或优化查询结构',
                'code': 'HIGH_COMPLEXITY'
            })
        
        if total_fields > 20:
            result.warnings.append({
                'field': 'fields',
                'message': '字段数量较多，可能影响查询性能',
                'code': 'MANY_FIELDS'
            })
        
        if len(request.join_config.join_conditions) > 5:
            result.warnings.append({
                'field': 'join_config.join_conditions',
                'message': '连接条件较多，建议简化连接逻辑',
                'code': 'MANY_JOIN_CONDITIONS'
            })
    
    def _validate_security(self, request: MultiTablePivotRequest, result: ValidationResult):
        """验证安全性相关参数"""
        
        # 检查SQL注入风险
        all_strings = str(request.dict())
        sql_patterns = [
            r'\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b',
            r'\b(OR|AND)\s+\d+\s*=\s*\d+',
            r'\b(OR|AND)\s*[\'"]\w+[\'"]\s*=\s*[\'"]\w+[\'"]'
        ]
        
        for pattern in sql_patterns:
            if re.search(pattern, all_strings, re.IGNORECASE):
                result.errors.append({
                    'field': 'request',
                    'message': '检测到潜在的SQL注入模式',
                    'code': 'SQL_INJECTION_RISK'
                })
                result.is_valid = False
                break
        
        # 检查集合名称安全性
        for collection in [request.join_config.left_collection, request.join_config.right_collection]:
            if collection and len(collection) > 100:
                result.errors.append({
                    'field': 'collections',
                    'message': '集合名称过长，可能存在安全风险',
                    'code': 'LONG_COLLECTION_NAME'
                })
                result.is_valid = False
                break

class CollectionValidator:
    """集合验证器"""
    
    def __init__(self, db_client):
        self.db_client = db_client
        self.db = db_client.get_database()
    
    def validate_collections_exist(self, collection_names: List[str]) -> ValidationResult:
        """验证集合是否存在"""
        result = ValidationResult(is_valid=True)
        
        try:
            existing_collections = self.db.list_collection_names()
            
            for collection_name in collection_names:
                if collection_name not in existing_collections:
                    result.errors.append({
                        'field': 'collections',
                        'message': f'集合 "{collection_name}" 不存在',
                        'code': 'COLLECTION_NOT_FOUND'
                    })
                    result.is_valid = False
            
        except Exception as e:
            result.errors.append({
                'field': 'collections',
                'message': f'验证集合存在性时出错: {str(e)}',
                'code': 'VALIDATION_ERROR'
            })
            result.is_valid = False
        
        return result
    
    def validate_collection_schema(self, collection_name: str, sample_size: int = 100) -> ValidationResult:
        """验证集合模式"""
        result = ValidationResult(is_valid=True)
        
        try:
            collection = self.db[collection_name]
            
            # 检查集合是否为空
            doc_count = collection.count_documents({})
            if doc_count == 0:
                result.warnings.append({
                    'field': 'collection',
                    'message': f'集合 "{collection_name}" 为空',
                    'code': 'EMPTY_COLLECTION'
                })
                return result
            
            # 采样文档分析模式
            sample_docs = list(collection.aggregate([
                {"$sample": {"size": min(sample_size, doc_count)}},
                {"$project": {"_id": 0}}
            ]))
            
            if not sample_docs:
                result.warnings.append({
                    'field': 'collection',
                    'message': f'无法从集合 "{collection_name}" 采样文档',
                    'code': 'SAMPLING_FAILED'
                })
                return result
            
            # 分析字段一致性
            field_stats = {}
            for doc in sample_docs:
                for field, value in doc.items():
                    if field not in field_stats:
                        field_stats[field] = {
                            'count': 0,
                            'types': set(),
                            'null_count': 0
                        }
                    
                    field_stats[field]['count'] += 1
                    if value is None:
                        field_stats[field]['null_count'] += 1
                    else:
                        field_stats[field]['types'].add(type(value).__name__)
            
            # 检查字段类型一致性
            for field, stats in field_stats.items():
                if len(stats['types']) > 2:
                    result.warnings.append({
                        'field': field,
                        'message': f'字段 "{field}" 类型不一致: {stats["types"]}',
                        'code': 'INCONSISTENT_FIELD_TYPE'
                    })
                
                # 检查空值比例
                null_ratio = stats['null_count'] / stats['count']
                if null_ratio > 0.9:
                    result.warnings.append({
                        'field': field,
                        'message': f'字段 "{field}" 空值比例过高: {null_ratio:.1%}',
                        'code': 'HIGH_NULL_RATIO'
                    })
            
        except Exception as e:
            result.errors.append({
                'field': 'collection',
                'message': f'验证集合模式时出错: {str(e)}',
                'code': 'VALIDATION_ERROR'
            })
            result.is_valid = False
        
        return result

class QueryValidator:
    """查询验证器"""
    
    def __init__(self):
        self.max_pipeline_length = 100
        self.max_query_time_ms = 30000  # 30秒
    
    def validate_pipeline(self, pipeline: List[Dict]) -> ValidationResult:
        """验证聚合管道"""
        result = ValidationResult(is_valid=True)
        
        try:
            # 验证管道长度
            if len(pipeline) > self.max_pipeline_length:
                result.errors.append({
                    'field': 'pipeline',
                    'message': f'聚合管道过长: {len(pipeline)} > {self.max_pipeline_length}',
                    'code': 'PIPELINE_TOO_LONG'
                })
                result.is_valid = False
            
            # 验证每个管道阶段
            for i, stage in enumerate(pipeline):
                if not isinstance(stage, dict):
                    result.errors.append({
                        'field': f'pipeline[{i}]',
                        'message': '管道阶段必须是字典类型',
                        'code': 'INVALID_STAGE_TYPE'
                    })
                    result.is_valid = False
                    continue
                
                if len(stage) != 1:
                    result.errors.append({
                        'field': f'pipeline[{i}]',
                        'message': '管道阶段必须只有一个操作符',
                        'code': 'INVALID_STAGE_FORMAT'
                    })
                    result.is_valid = False
                    continue
                
                # 验证操作符
                operator = list(stage.keys())[0]
                if not operator.startswith('$'):
                    result.errors.append({
                        'field': f'pipeline[{i}]',
                        'message': f'操作符必须以$开头: {operator}',
                        'code': 'INVALID_OPERATOR'
                    })
                    result.is_valid = False
            
        except Exception as e:
            result.errors.append({
                'field': 'pipeline',
                'message': f'验证管道时出错: {str(e)}',
                'code': 'VALIDATION_ERROR'
            })
            result.is_valid = False
        
        return result
    
    def validate_query_performance(self, explain_result: Dict) -> ValidationResult:
        """验证查询性能"""
        result = ValidationResult(is_valid=True)
        
        try:
            execution_stats = explain_result.get('executionStats', {})
            
            # 检查执行时间
            execution_time_ms = execution_stats.get('executionTimeMillis', 0)
            if execution_time_ms > self.max_query_time_ms:
                result.warnings.append({
                    'field': 'performance',
                    'message': f'查询执行时间过长: {execution_time_ms}ms > {self.max_query_time_ms}ms',
                    'code': 'SLOW_QUERY'
                })
            
            # 检查文档扫描数量
            docs_examined = execution_stats.get('totalDocsExamined', 0)
            docs_returned = execution_stats.get('nReturned', 1)
            
            if docs_examined > docs_returned * 100:  # 扫描了返回文档100倍以上的文档
                result.warnings.append({
                    'field': 'performance',
                    'message': f'查询效率低，扫描了{docs_examined}个文档，只返回了{docs_returned}个',
                    'code': 'INEFFICIENT_QUERY'
                })
            
            # 检查索引使用情况
            if execution_stats.get('totalKeysExamined', 0) == 0 and docs_examined > 1000:
                result.warnings.append({
                    'field': 'performance',
                    'message': '查询未使用索引，建议为过滤字段创建索引',
                    'code': 'NO_INDEX_USED'
                })
            
        except Exception as e:
            result.errors.append({
                'field': 'performance',
                'message': f'验证查询性能时出错: {str(e)}',
                'code': 'VALIDATION_ERROR'
            })
            result.is_valid = False
        
        return result

# 全局验证器实例
validators = {
    'multi_table': MultiTableValidator(),
}

def get_validator(validator_type: str) -> Optional[MultiTableValidator]:
    """获取指定类型的验证器"""
    return validators.get(validator_type)

def validate_multi_table_request(request: MultiTablePivotRequest) -> ValidationResult:
    """验证多表查询请求的便捷函数"""
    validator = get_validator('multi_table')
    if validator:
        return validator.validate_request(request)
    else:
        result = ValidationResult(is_valid=False)
        result.errors.append({
            'field': 'validator',
            'message': '验证器未找到',
            'code': 'VALIDATOR_NOT_FOUND'
        })
        return result