from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class UserBase(BaseModel):
    full_name: str = Field(..., max_length=50, pattern=r"^[A-Za-z\s'\-]+$")
    username: str = Field(..., max_length=50)
    role: str
    phone: Optional[str] = None
    is_active: bool = True

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, max_length=50, pattern=r"^[A-Za-z\s'\-]+$")
    username: Optional[str] = Field(None, max_length=50)
    role: Optional[str] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str

class UserResponse(UserBase):
    user_id: int
    created_at: datetime

    class Config:
        from_attributes = True
