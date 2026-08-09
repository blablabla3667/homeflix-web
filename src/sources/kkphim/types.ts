export interface KkPhimListResponse {
  status?: string | boolean;
  msg?: string;
  message?: string;
  items?: unknown[];
  pathImage?: string;
  pagination?: Record<string, unknown>;
  data?: {
    items?: unknown[];
    APP_DOMAIN_CDN_IMAGE?: string;
    params?: { pagination?: Record<string, unknown> };
  };
}

export interface KkPhimDetailResponse {
  status?: string | boolean;
  msg?: string;
  message?: string;
  movie?: Record<string, unknown>;
  episodes?: unknown[];
}
