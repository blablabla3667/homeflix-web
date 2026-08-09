export interface OPhimListResponse {
  items?: unknown[];
  data?: {
    items?: unknown[];
    APP_DOMAIN_CDN_IMAGE?: string;
    params?: { pagination?: Record<string, unknown> };
  };
}

export interface OPhimDetailResponse {
  movie?: Record<string, unknown>;
  episodes?: unknown[];
}
