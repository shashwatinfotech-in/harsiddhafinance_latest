// ===== User Contracts =====

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: UserResponse;
}

export interface UserResponse {
  user_id: number;
  full_name: string;
  username: string;
  role: 'ADMIN' | 'EMPLOYEE';
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CreateUserRequest {
  full_name: string;
  username: string;
  password: string;
  role: 'ADMIN' | 'EMPLOYEE';
  phone?: string;
}

export interface UpdateUserRequest {
  full_name?: string;
  phone?: string;
  role?: 'ADMIN' | 'EMPLOYEE';
  is_active?: boolean;
}

export interface ChangePasswordRequest {
  old_password: string;
  new_password: string;
}
