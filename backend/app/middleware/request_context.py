import uuid
import time
from contextvars import ContextVar
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

# Context variables to hold request state
_request_ctx_var: ContextVar[Request] = ContextVar("request_ctx", default=None)
_request_id_ctx_var: ContextVar[str] = ContextVar("request_id", default=None)
_request_start_time_ctx_var: ContextVar[float] = ContextVar("request_start_time", default=None)
_audit_sequence_var: ContextVar[int] = ContextVar("audit_sequence", default=1)

def get_request() -> Request:
    return _request_ctx_var.get()

def get_request_id() -> str:
    return _request_id_ctx_var.get()

def get_next_audit_sequence() -> int:
    current = _audit_sequence_var.get()
    _audit_sequence_var.set(current + 1)
    return current

def get_execution_time_ms() -> int:
    start_time = _request_start_time_ctx_var.get()
    if start_time:
        return int((time.time() - start_time) * 1000)
    return 0

class RequestContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        import datetime
        request_id = f"REQ-{datetime.datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"
        
        request_id_token = _request_id_ctx_var.set(request_id)
        request_token = _request_ctx_var.set(request)
        start_time_token = _request_start_time_ctx_var.set(time.time())
        seq_token = _audit_sequence_var.set(1)
        
        try:
            response = await call_next(request)
            return response
        finally:
            _request_ctx_var.reset(request_token)
            _request_id_ctx_var.reset(request_id_token)
            _request_start_time_ctx_var.reset(start_time_token)
            _audit_sequence_var.reset(seq_token)
