export interface NguonCListResponse {
  items?: unknown[];
  paginate?: {
    current_page?: number;
    total_page?: number;
    total_items?: number;
    items_per_page?: number;
  };
}

export interface NguonCDetailResponse {
  status?: string;
  movie?: Record<string, unknown>;
}

export interface NguonCFilterResponse {
  view_up?: unknown[];
}
