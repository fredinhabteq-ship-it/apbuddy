export interface LoginResponse {
  message: string;
  token?: string;
}

export interface JWTPayload {
  sub: number;
  email: string;
  roles: string[];
  companies: Array<{
    id: number;
    name: string;
    role: string;
  }>;
}