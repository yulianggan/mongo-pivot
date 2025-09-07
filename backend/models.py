from pydantic import BaseModel, Field
from typing import Any, Dict, Optional, List, Literal
from enum import Enum

class JoinType(str, Enum):
    INNER = "inner"
    LEFT = "left"
    RIGHT = "right"
    FULL = "full"
    CROSS = "cross"

class JoinStrategy(str, Enum):
    AUTO = "auto"
    HASH = "hash"
    SORT_MERGE = "sort_merge"
    NESTED_LOOP = "nested_loop"

class JoinConfig(BaseModel):
    right_collection: str
    left_key: str
    right_key: str
    join_type: JoinType = JoinType.INNER
    strategy: JoinStrategy = JoinStrategy.AUTO
    filters: Optional[Dict[str, Any]] = Field(default_factory=dict)
    projection: Optional[Dict[str, int]] = Field(default_factory=dict)

class PivotRequest(BaseModel):
    collection: str
    rows: List[str] = Field(default_factory=list)
    columns: List[str] = Field(default_factory=list)
    values: List[str] = Field(default_factory=list)
    aggregation: Literal["count", "sum", "mean", "min", "max", "std"] = "count"
    filters: Optional[Dict[str, Any]] = Field(default_factory=dict)
    join_config: Optional[JoinConfig] = None
    limit: int = 5000

class QueryRequest(BaseModel):
    collection: str
    filters: Optional[Dict[str, Any]] = Field(default_factory=dict)
    limit: int = 5000
    skip: int = 0
    projection: Optional[Dict[str,int]] = Field(default_factory=lambda: {"_id":0})
