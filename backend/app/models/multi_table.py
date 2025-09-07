from pydantic import BaseModel, Field
from typing import List, Dict, Optional, Literal
from enum import Enum

class JoinType(str, Enum):
    INNER = "inner"
    LEFT = "left"
    RIGHT = "right"
    OUTER = "outer"

class JoinOperator(str, Enum):
    EQ = "eq"
    NE = "ne" 
    GT = "gt"
    GTE = "gte"
    LT = "lt"
    LTE = "lte"

class JoinCondition(BaseModel):
    left_field: str = Field(..., description="左表字段名")
    right_field: str = Field(..., description="右表字段名")
    operator: JoinOperator = Field(default=JoinOperator.EQ, description="连接操作符")

class JoinConfig(BaseModel):
    left_collection: str = Field(..., description="左表集合名称")
    right_collection: str = Field(..., description="右表集合名称")
    join_type: JoinType = Field(..., description="连接类型")
    join_conditions: List[JoinCondition] = Field(..., description="连接条件列表")
    left_filters: Optional[Dict] = Field(default_factory=dict, description="左表过滤条件")
    right_filters: Optional[Dict] = Field(default_factory=dict, description="右表过滤条件")

class MultiTablePivotRequest(BaseModel):
    join_config: JoinConfig = Field(..., description="连接配置")
    row_fields: List[str] = Field(default_factory=list, description="行字段列表")
    column_fields: List[str] = Field(default_factory=list, description="列字段列表")
    value_fields: List[str] = Field(default_factory=list, description="值字段列表")
    aggregation_functions: Dict[str, str] = Field(default_factory=dict, description="聚合函数配置")
    filters: Optional[Dict] = Field(default_factory=dict, description="过滤条件")
    limit: Optional[int] = Field(default=10000, ge=1, le=100000, description="查询限制")

class MultiTableQueryResponse(BaseModel):
    data: List[Dict] = Field(..., description="查询结果数据")
    stats: Dict = Field(default_factory=dict, description="查询统计信息")
    pipeline: List[Dict] = Field(default_factory=list, description="执行的聚合管道")

class CollectionSchema(BaseModel):
    collection: str = Field(..., description="集合名称")
    schema: Dict = Field(..., description="集合结构信息")
    sample_count: int = Field(..., description="采样文档数量")

class JoinFieldSuggestion(BaseModel):
    left_field: str = Field(..., description="左表字段名")
    right_field: str = Field(..., description="右表字段名")
    confidence: float = Field(..., description="匹配置信度")
    reason: str = Field(..., description="匹配原因")

class QueryExplainResponse(BaseModel):
    execution_plan: Dict = Field(..., description="执行计划")
    pipeline: List[Dict] = Field(..., description="聚合管道")
    optimization_suggestions: List[str] = Field(default_factory=list, description="优化建议")