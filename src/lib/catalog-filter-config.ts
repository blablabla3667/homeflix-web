import type { ApiSource } from "@/sources/types";

export type CatalogFilterKey = "type" | "category" | "country" | "year" | "sort";

export interface CatalogFilterOption {
  label: string;
  value: string;
  requestValue?: string;
}

export type SourceCatalogFilterConfig = Record<CatalogFilterKey, readonly CatalogFilterOption[]>;

const years = Array.from({ length: 14 }, (_, index) => String(2026 - index));

const commonGenres: readonly CatalogFilterOption[] = [
  { label: "Hành Động", value: "hanh-dong" },
  { label: "Phiêu Lưu", value: "phieu-luu" },
  { label: "Hài Hước", value: "hai-huoc" },
  { label: "Hình Sự", value: "hinh-su" },
  { label: "Tài Liệu", value: "tai-lieu" },
  { label: "Chính Kịch", value: "chinh-kich" },
  { label: "Gia Đình", value: "gia-dinh" },
  { label: "Viễn Tưởng", value: "vien-tuong" },
  { label: "Lịch Sử", value: "lich-su" },
  { label: "Kinh Dị", value: "kinh-di" },
  { label: "Âm Nhạc", value: "am-nhac" },
  { label: "Bí Ẩn", value: "bi-an" },
  { label: "Tình Cảm", value: "tinh-cam" },
  { label: "Khoa Học", value: "khoa-hoc" },
  { label: "Gây Cấn", value: "gay-can" },
  { label: "Chiến Tranh", value: "chien-tranh" },
  { label: "Cổ Trang", value: "co-trang" },
  { label: "Tâm Lý", value: "tam-ly" },
  { label: "Thể Thao", value: "the-thao" },
  { label: "Võ Thuật", value: "vo-thuat" },
  { label: "Thần Thoại", value: "than-thoai" },
  { label: "Học Đường", value: "hoc-duong" },
  { label: "Kinh Điển", value: "kinh-dien" },
  { label: "Phim 18+", value: "phim-18" },
  { label: "Short Drama", value: "short-drama" },
];

const commonCountries: readonly CatalogFilterOption[] = [
  { label: "Hàn Quốc", value: "han-quoc" },
  { label: "Nhật Bản", value: "nhat-ban" },
  { label: "Trung Quốc", value: "trung-quoc" },
  { label: "Âu Mỹ", value: "au-my" },
  { label: "Thái Lan", value: "thai-lan" },
  { label: "Đài Loan", value: "dai-loan" },
  { label: "Hồng Kông", value: "hong-kong" },
  { label: "Ấn Độ", value: "an-do" },
  { label: "Anh", value: "anh" },
  { label: "Pháp", value: "phap" },
  { label: "Canada", value: "canada" },
  { label: "Đức", value: "duc" },
  { label: "Tây Ban Nha", value: "tay-ban-nha" },
  { label: "Thổ Nhĩ Kỳ", value: "tho-nhi-ky" },
  { label: "Hà Lan", value: "ha-lan" },
  { label: "Indonesia", value: "indonesia" },
  { label: "Nga", value: "nga" },
  { label: "Mexico", value: "mexico" },
  { label: "Ba Lan", value: "ba-lan" },
  { label: "Úc", value: "uc" },
  { label: "Thụy Điển", value: "thuy-dien" },
  { label: "Malaysia", value: "malaysia" },
  { label: "Brazil", value: "brazil" },
  { label: "Philippines", value: "philippines" },
  { label: "Bồ Đào Nha", value: "bo-dao-nha" },
  { label: "Ý", value: "y" },
  { label: "Đan Mạch", value: "dan-mach" },
  { label: "UAE", value: "uae" },
  { label: "Na Uy", value: "na-uy" },
  { label: "Thụy Sĩ", value: "thuy-si" },
  { label: "Châu Phi", value: "chau-phi" },
  { label: "Nam Phi", value: "nam-phi" },
  { label: "Ukraina", value: "ukraina" },
  { label: "Ả Rập Xê Út", value: "a-rap-xe-ut" },
  { label: "Bỉ", value: "bi" },
  { label: "Ireland", value: "ireland" },
  { label: "Colombia", value: "colombia" },
  { label: "Phần Lan", value: "phan-lan" },
  { label: "Việt Nam", value: "viet-nam" },
  { label: "Chile", value: "chile" },
  { label: "Hy Lạp", value: "hy-lap" },
  { label: "Nigeria", value: "nigeria" },
  { label: "Argentina", value: "argentina" },
  { label: "Singapore", value: "singapore" },
  { label: "Khác", value: "quoc-gia-khac" },
];

const nguoncGenres: readonly CatalogFilterOption[] = [
  { label: "Hành Động", value: "hanh-dong", requestValue: "7" },
  { label: "Phiêu Lưu", value: "phieu-luu", requestValue: "8" },
  { label: "Hoạt Hình", value: "hoat-hinh", requestValue: "9" },
  { label: "Hài Hước", value: "hai-huoc", requestValue: "10" },
  { label: "Hình Sự", value: "hinh-su", requestValue: "11" },
  { label: "Tài Liệu", value: "tai-lieu", requestValue: "12" },
  { label: "Chính Kịch", value: "chinh-kich", requestValue: "13" },
  { label: "Gia Đình", value: "gia-dinh", requestValue: "14" },
  { label: "Viễn Tưởng", value: "vien-tuong", requestValue: "15" },
  { label: "Lịch Sử", value: "lich-su", requestValue: "16" },
  { label: "Kinh Dị", value: "kinh-di", requestValue: "17" },
  { label: "Âm Nhạc", value: "am-nhac", requestValue: "18" },
  { label: "Bí Ẩn", value: "bi-an", requestValue: "19" },
  { label: "Lãng Mạn", value: "lang-man", requestValue: "20" },
  { label: "Khoa Học", value: "khoa-hoc", requestValue: "21" },
  { label: "Gây Cấn", value: "gay-can", requestValue: "22" },
  { label: "Chiến Tranh", value: "chien-tranh", requestValue: "23" },
  { label: "Cổ Trang", value: "co-trang", requestValue: "142" },
  { label: "Tâm Lý", value: "tam-ly", requestValue: "143" },
  { label: "Tình Cảm", value: "tinh-cam", requestValue: "155" },
  { label: "Phim 18+", value: "phim-18", requestValue: "144" },
];

const nguoncCountries: readonly CatalogFilterOption[] = [
  { label: "Hàn Quốc", value: "han-quoc", requestValue: "72" },
  { label: "Nhật Bản", value: "nhat-ban", requestValue: "73" },
  { label: "Trung Quốc", value: "trung-quoc", requestValue: "50" },
  { label: "Âu Mỹ", value: "au-my", requestValue: "48" },
  { label: "Thái Lan", value: "thai-lan", requestValue: "74" },
  { label: "Đài Loan", value: "dai-loan", requestValue: "75" },
  { label: "Hồng Kông", value: "hong-kong", requestValue: "71" },
  { label: "Ấn Độ", value: "an-do", requestValue: "96" },
  { label: "Anh", value: "anh", requestValue: "49" },
  { label: "Pháp", value: "phap", requestValue: "69" },
  { label: "Canada", value: "canada", requestValue: "60" },
  { label: "Đức", value: "duc", requestValue: "66" },
  { label: "Tây Ban Nha", value: "tay-ban-nha", requestValue: "68" },
  { label: "Hà Lan", value: "ha-lan", requestValue: "77" },
  { label: "Indonesia", value: "indonesia", requestValue: "51" },
  { label: "Nga", value: "nga", requestValue: "76" },
  { label: "Úc", value: "uc", requestValue: "55" },
  { label: "Brazil", value: "brazil", requestValue: "57" },
  { label: "Philippines", value: "philippines", requestValue: "95" },
  { label: "Đan Mạch", value: "dan-mach", requestValue: "67" },
  { label: "Colombia", value: "colombia", requestValue: "64" },
  { label: "Việt Nam", value: "viet-nam", requestValue: "52" },
  { label: "Chile", value: "chile", requestValue: "63" },
  { label: "Argentina", value: "argentina", requestValue: "53" },
  { label: "Khác", value: "quoc-gia-khac", requestValue: "78" },
];

const nguoncYearIds: Record<string, string> = {
  "2026": "166", "2025": "164", "2024": "79", "2023": "46", "2022": "45", "2021": "44", "2020": "43",
  "2019": "42", "2018": "41", "2017": "40", "2016": "39", "2015": "38", "2014": "37", "2013": "36",
};

const webYears = years.map((year) => ({ label: year, value: year }));
const nguoncYears = years.map((year) => ({ label: year, value: year, requestValue: nguoncYearIds[year] }));

export const catalogFilterConfig: Record<ApiSource, SourceCatalogFilterConfig> = {
  nguonc: {
    type: [
      { label: "Phim Bộ", value: "series", requestValue: "3" },
      { label: "Phim Lẻ", value: "single", requestValue: "4" },
      { label: "TV Shows", value: "tvshows", requestValue: "5" },
      { label: "Đang Chiếu", value: "airing", requestValue: "163" },
      { label: "Hoạt Hình", value: "hoathinh", requestValue: "hoat-hinh" },
    ],
    category: nguoncGenres,
    country: nguoncCountries,
    year: nguoncYears,
    sort: [
      { label: "Mới nhất", value: "new", requestValue: "new" },
      { label: "Cập nhật mới", value: "update", requestValue: "update" },
      { label: "Xem nhiều nhất", value: "view", requestValue: "view" },
    ],
  },
  ophim: {
    type: [
      { label: "Phim Bộ", value: "series", requestValue: "series" },
      { label: "Phim Lẻ", value: "single", requestValue: "single" },
      { label: "TV Shows", value: "tvshows", requestValue: "tvshows" },
      { label: "Hoạt Hình", value: "hoathinh", requestValue: "hoathinh" },
    ],
    category: commonGenres,
    country: commonCountries,
    year: webYears,
    sort: [],
  },
  kkphim: {
    type: [
      { label: "Phim Bộ", value: "series", requestValue: "phim-bo" },
      { label: "Phim Lẻ", value: "single", requestValue: "phim-le" },
      { label: "TV Shows", value: "tvshows", requestValue: "tv-shows" },
      { label: "Hoạt Hình", value: "hoathinh", requestValue: "hoat-hinh" },
    ],
    category: commonGenres,
    country: commonCountries,
    year: webYears,
    sort: [],
  },
};

export function getCatalogFilterOptions(source: ApiSource, key: CatalogFilterKey) {
  return [{ label: "Tất cả", value: "" }, ...catalogFilterConfig[source][key]];
}

export function getCatalogFilterRequestValue(source: ApiSource, key: CatalogFilterKey, value: string) {
  if (!value) return "";
  const option = catalogFilterConfig[source][key].find((item) => item.value === value);
  return option?.requestValue || option?.value || "";
}

export function getCatalogFilterLabel(source: ApiSource, key: CatalogFilterKey, value: string) {
  return catalogFilterConfig[source][key].find((item) => item.value === value)?.label;
}
