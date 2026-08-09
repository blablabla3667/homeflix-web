"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CaretDown, CaretLeft, CaretRight, ClockCounterClockwise, Funnel, MagnifyingGlass, Spinner, X } from "@phosphor-icons/react";
import { MovieCard } from "@/components/movie-card";
import { catalogFilterConfig, getCatalogFilterLabel, getCatalogFilterOptions, getCatalogFilterRequestValue, type CatalogFilterKey, type CatalogFilterOption } from "@/lib/catalog-filter-config";
import { readAppSettings, saveAppSettings } from "@/services/settings/settings-storage";
import { clearSearchHistory, listSearchHistory, removeSearchHistory, saveSearchHistory, type SearchHistoryItem } from "@/services/search/search-history";
import { fetchNguoncBrowserMovies } from "@/sources/nguonc/browser-client";
import { apiSources, isApiSource, type ApiSource, type Movie, type MoviePage } from "@/sources/types";

const sourceLabels: Record<ApiSource, string> = { nguonc: "NguonC", ophim: "OPhim", kkphim: "KKPhim" };
const sourceDots: Record<ApiSource, string> = { nguonc: "hf-source-dot", ophim: "hf-source-dot hf-source-dot--ophim", kkphim: "hf-source-dot hf-source-dot--kkphim" };

interface CatalogFilters { type: string; category: string; country: string; year: string; sort: string; }
type FilterKey = CatalogFilterKey;
const filterKeys: FilterKey[] = ["type", "category", "country", "year", "sort"];

function readCatalogFilters(queryString: string): CatalogFilters {
  const params = new URLSearchParams(queryString);
  return { type: params.get("type")?.trim() || "", category: params.get("category")?.trim() || "", country: params.get("country")?.trim() || "", year: params.get("year")?.trim() || "", sort: params.get("sort")?.trim() || "" };
}

function readPage(queryString: string): number {
  const page = Number(new URLSearchParams(queryString).get("page") || "1");
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function buildRequestParams(source: ApiSource, mode: "explore" | "search", query: string, page: number, filters: CatalogFilters) {
  const params = new URLSearchParams({ action: mode === "search" ? "search" : "new", page: String(page) });
  if (mode === "search") {
    params.set("keyword", query);
    return params;
  }
  const typeValue = getCatalogFilterRequestValue(source, "type", filters.type);
  const genreValue = getCatalogFilterRequestValue(source, "category", filters.category);
  const countryValue = getCatalogFilterRequestValue(source, "country", filters.country);
  const yearValue = getCatalogFilterRequestValue(source, "year", filters.year);
  const sortValue = getCatalogFilterRequestValue(source, "sort", filters.sort);
  if (source === "nguonc" && typeValue === "hoat-hinh" && !genreValue && !countryValue && !yearValue) {
    params.set("action", "category");
    params.set("slug", "hoat-hinh");
    return params;
  }
  if (typeValue || genreValue || countryValue || yearValue || sortValue) {
    params.set("action", "filter");
    if (typeValue) params.set("formatId", typeValue);
    if (genreValue) params.set("genreId", genreValue);
    if (countryValue) params.set("countryId", countryValue);
    if (yearValue) params.set("yearId", yearValue);
    if (sortValue) params.set("sort", sortValue);
  }
  return params;
}

export function SourceBrowser({ mode, initialQuery = "" }: { mode: "explore" | "search"; initialQuery?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const requestedSource = searchParams.get("source");
  const urlQuery = searchParams.get("q");
  const activeQuery = mode === "search" ? (urlQuery === null ? initialQuery : urlQuery).trim() : "";
  const filters = useMemo(() => readCatalogFilters(queryString), [queryString]);
  const page = readPage(queryString);
  const scrollKey = `homeflix.catalog.scroll:${pathname}:${queryString}`;
  const [source, setSource] = useState<ApiSource>("nguonc");
  const [query, setQuery] = useState(activeQuery);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [pageInfo, setPageInfo] = useState<MoviePage | null>(null);
  const [loading, setLoading] = useState(mode === "explore" || Boolean(activeQuery));
  const [error, setError] = useState("");
  const [settingsReady, setSettingsReady] = useState(false);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState<CatalogFilters>(filters);
  const displaySource = requestedSource && isApiSource(requestedSource) ? requestedSource : source;
  const filterOptions = useMemo(() => ({
    type: getCatalogFilterOptions(displaySource, "type"),
    category: getCatalogFilterOptions(displaySource, "category"),
    country: getCatalogFilterOptions(displaySource, "country"),
    year: getCatalogFilterOptions(displaySource, "year"),
    sort: getCatalogFilterOptions(displaySource, "sort"),
  }), [displaySource]);
  const contentKey = `${mode}|${activeQuery}|${displaySource}|${filters.type}|${filters.category}|${filters.country}|${filters.year}|${filters.sort}`;
  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const lastContentKeyRef = useRef(contentKey);
  const catalogResultsRef = useRef<HTMLDivElement>(null);
  const pendingPageScrollRef = useRef(false);
  const restoredScrollKeyRef = useRef("");

  useEffect(() => {
    const currentSource = sourceLabels[displaySource];
    if (mode === "search") {
      document.title = `${activeQuery ? `Tìm kiếm “${activeQuery}”` : "Tìm kiếm"} · ${currentSource} | HomeFlix`;
      return;
    }
    const selectedFilters = [
      getCatalogFilterLabel(displaySource, "type", filters.type),
      getCatalogFilterLabel(displaySource, "category", filters.category),
      getCatalogFilterLabel(displaySource, "country", filters.country),
      getCatalogFilterLabel(displaySource, "year", filters.year),
      getCatalogFilterLabel(displaySource, "sort", filters.sort),
    ].filter(Boolean);
    document.title = `${selectedFilters.length ? selectedFilters.join(" · ") : "Khám phá"} · ${currentSource} | HomeFlix`;
  }, [activeQuery, displaySource, filters, mode]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSource(requestedSource && isApiSource(requestedSource) ? requestedSource : readAppSettings().defaultSource);
      setSettingsReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [requestedSource]);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(activeQuery), 0);
    return () => window.clearTimeout(timer);
  }, [activeQuery]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("homeflix:navigation-complete"));
  }, [queryString]);

  useEffect(() => {
    if (mode !== "search") return;
    const refresh = () => setSearchHistory(listSearchHistory());
    refresh();
    window.addEventListener("homeflix:search-history", refresh);
    return () => window.removeEventListener("homeflix:search-history", refresh);
  }, [mode, displaySource]);

  useEffect(() => {
    if (mode !== "search" || !settingsReady || query.trim() === activeQuery) return;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(queryString);
      const normalized = query.trim();
      if (normalized) params.set("q", normalized); else params.delete("q");
      params.set("source", displaySource);
      params.delete("page");
      router.replace(`/search?${params.toString()}`, { scroll: false });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [activeQuery, displaySource, mode, query, queryString, router, settingsReady]);

  useEffect(() => {
    if (!settingsReady || (mode === "search" && !activeQuery)) {
      const timer = window.setTimeout(() => {
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
    const contentChanged = lastContentKeyRef.current !== contentKey;
    if (contentChanged) {
      lastContentKeyRef.current = contentKey;
      setPageInfo(null);
    }
    const controller = new AbortController();
    let loadingTimer: number | null = window.setTimeout(() => {
      setMovies([]);
      setLoading(true);
      loadingTimer = null;
    }, 0);
    const params = buildRequestParams(displaySource, mode, activeQuery, page, filters);
    fetchCatalogPage(displaySource, params, controller.signal)
      .then((body) => {
        const nextItems = sortMovies(body.items || [], filters.sort);
        setError("");
        setPageInfo(body);
        setMovies(nextItems);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "Không thể tải danh sách phim");
        setMovies([]);
      })
      .finally(() => {
        if (loadingTimer !== null) {
          window.clearTimeout(loadingTimer);
          loadingTimer = null;
        }
        if (!controller.signal.aborted) {
          setLoading(false);
          window.dispatchEvent(new CustomEvent("homeflix:source-ready", { detail: { source: displaySource } }));
        }
      });
    return () => {
      controller.abort();
      if (loadingTimer !== null) window.clearTimeout(loadingTimer);
    };
  }, [activeQuery, contentKey, displaySource, filters, mode, page, settingsReady]);

  useEffect(() => {
    if (loading || !pendingPageScrollRef.current) return;
    pendingPageScrollRef.current = false;
    const timer = window.setTimeout(() => catalogResultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    return () => window.clearTimeout(timer);
  }, [loading, page]);

  useEffect(() => {
    const main = document.getElementById("main-content");
    if (!main) return;
    const rememberScroll = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target?.closest('a[href^="/movie/"]')) return;
      try { window.sessionStorage.setItem(scrollKey, String(window.scrollY)); } catch { /* Ignore unavailable session storage. */ }
    };
    main.addEventListener("click", rememberScroll);
    return () => main.removeEventListener("click", rememberScroll);
  }, [scrollKey]);

  useEffect(() => {
    if (loading || restoredScrollKeyRef.current === scrollKey) return;
    restoredScrollKeyRef.current = scrollKey;
    let saved = "";
    try { saved = window.sessionStorage.getItem(scrollKey) || ""; } catch { return; }
    const position = Number(saved);
    if (!saved || !Number.isFinite(position) || position <= 0) return;
    const firstFrame = window.requestAnimationFrame(() => {
      const secondFrame = window.requestAnimationFrame(() => {
        window.scrollTo({ top: position, behavior: "auto" });
        try { window.sessionStorage.removeItem(scrollKey); } catch { /* Ignore unavailable session storage. */ }
      });
      return () => window.cancelAnimationFrame(secondFrame);
    });
    return () => window.cancelAnimationFrame(firstFrame);
  }, [loading, scrollKey]);

  const updateUrl = (mutate: (params: URLSearchParams) => void, route = pathname) => {
    const params = new URLSearchParams(queryString);
    mutate(params);
    const nextQuery = params.toString();
    window.dispatchEvent(new CustomEvent("homeflix:navigation-start"));
    router.push(`${route}${nextQuery ? `?${nextQuery}` : ""}`, { scroll: false });
  };

  const handleSourceChange = (newSource: ApiSource) => {
    window.dispatchEvent(new CustomEvent("homeflix:source-loading", { detail: { source: newSource } }));
    setSource(newSource);
    setLoading(true);
    setFilterOpen(false);
    setDraftFilters({ type: "", category: "", country: "", year: "", sort: "" });
    saveAppSettings({ ...readAppSettings(), defaultSource: newSource });
    updateUrl((params) => {
      params.set("source", newSource);
      [...filterKeys, "page"].forEach((key) => params.delete(key));
    });
  };

  const updateDraftFilter = (key: FilterKey, value: string) => {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  };

  const applyFilters = () => {
    setLoading(true);
    updateUrl((params) => {
      filterKeys.forEach((key) => params.delete(key));
      filterKeys.forEach((key) => {
        if (draftFilters[key]) params.set(key, draftFilters[key]);
      });
      params.delete("page");
    });
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setDraftFilters({ type: "", category: "", country: "", year: "", sort: "" });
    setLoading(true);
    updateUrl((params) => {
      filterKeys.forEach((key) => params.delete(key));
      params.delete("page");
    });
    setFilterOpen(false);
  };

  const navigatePage = (nextPage: number) => {
    if (nextPage < 1) return;
    pendingPageScrollRef.current = true;
    setLoading(true);
    updateUrl((params) => {
      if (nextPage > 1) params.set("page", String(nextPage)); else params.delete("page");
    });
  };

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = query.trim();
    if (!normalized) return;
    saveSearchHistory(normalized, displaySource);
    setQuery(normalized);
    updateUrl((params) => {
      params.set("q", normalized);
      params.set("source", displaySource);
      params.delete("page");
    }, "/search");
  }

  const totalPages = Math.max(pageInfo?.totalPages || 1, page);
  return (
    <main id="main-content" className="hf-catalog" aria-busy={loading}>
      <div className="hf-catalog__intro">
        <div>
          <p className="hf-catalog__eyebrow">{mode === "search" ? "Tìm kiếm đa nguồn" : "Thư viện phim"}</p>
          <h1>{mode === "search" ? (activeQuery ? `Kết quả cho “${activeQuery}”` : "Tìm bộ phim tiếp theo") : "Khám phá những câu chuyện mới"}</h1>
        </div>
        <div className="hf-catalog__intro-copy"><p>{mode === "search" ? "Tìm kiếm trực tiếp trên nguồn phim đang chọn, sau đó đổi nguồn nếu muốn so sánh kết quả." : "Lọc theo thể loại, quốc gia hoặc năm. Danh sách được tải trực tiếp từ nguồn phim đang chọn."}</p><Link href="/" className="hf-catalog__back"><ArrowLeft size={13} weight="bold" /> Về trang chủ</Link></div>
      </div>

      {mode === "search" ? <>
        <form className="hf-catalog__search" onSubmit={submitSearch}>
          <MagnifyingGlass size={17} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nhập tên phim..." aria-label="Từ khóa tìm kiếm" />
          <button type="submit">Tìm kiếm</button>
        </form>
        {searchHistory.length ? <div className="hf-search-history" aria-label="Lịch sử tìm kiếm">
          <div className="hf-search-history__heading"><ClockCounterClockwise size={15} /><span>Tìm gần đây</span><button type="button" onClick={clearSearchHistory}>Xóa tất cả</button></div>
          <div className="hf-search-history__track">
            {searchHistory.map((item) => <div key={`${item.source}:${item.query}`} className="hf-search-history__item">
              <button type="button" className="hf-search-history__query" onClick={() => { saveSearchHistory(item.query, item.source); setQuery(item.query); updateUrl((params) => { params.set("q", item.query); params.set("source", item.source); params.delete("page"); }, "/search"); }}><span>{item.query}</span><small>{sourceLabels[item.source]}</small></button>
              <button type="button" className="hf-search-history__remove" aria-label={`Xóa ${item.query} khỏi lịch sử`} onClick={() => removeSearchHistory(item)}><X size={13} weight="bold" /></button>
            </div>)}
          </div>
        </div> : null}
      </> : null}

      <div className="hf-catalog__sources" aria-label="Nguồn phim">
        {apiSources.map((item) => <button key={item} type="button" aria-pressed={displaySource === item} className={`hf-source-tab ${displaySource === item ? "hf-source-tab--active" : ""}`} onClick={() => handleSourceChange(item)}><i className={sourceDots[item]} aria-hidden="true" /> {sourceLabels[item]}</button>)}
      </div>

      {mode === "explore" ? <section className={`hf-filter-panel ${filterOpen ? "hf-filter-panel--open" : ""}`} aria-label="Bộ lọc phim">
        <button type="button" className="hf-filter-panel__toggle" aria-expanded={filterOpen} onClick={() => { setDraftFilters(filters); setFilterOpen((value) => !value); }}>
          <span className="hf-filter-panel__toggle-copy"><span className="hf-filter-panel__icon"><Funnel size={16} weight="fill" aria-hidden="true" /></span><strong>Bộ lọc</strong>{activeFilterCount ? <small>{activeFilterCount} đang chọn</small> : null}</span>
          <CaretDown size={17} className="hf-filter-panel__chevron" aria-hidden="true" />
        </button>
        {filterOpen ? <div className="hf-filter-panel__body">
          <FilterOptionRow label="Loại phim" options={filterOptions.type} value={draftFilters.type} onChange={(value) => updateDraftFilter("type", value)} />
          <FilterOptionRow key={`country-${displaySource}`} label="Quốc gia" options={filterOptions.country} value={draftFilters.country} onChange={(value) => updateDraftFilter("country", value)} collapsible />
          <FilterOptionRow key={`category-${displaySource}`} label="Thể loại" options={filterOptions.category} value={draftFilters.category} onChange={(value) => updateDraftFilter("category", value)} collapsible />
          <FilterOptionRow label="Năm sản xuất" options={filterOptions.year} value={draftFilters.year} onChange={(value) => updateDraftFilter("year", value)} />
          {catalogFilterConfig[displaySource].sort.length ? <FilterOptionRow label="Sắp xếp" options={filterOptions.sort} value={draftFilters.sort} onChange={(value) => updateDraftFilter("sort", value)} /> : null}
          <div className="hf-filter-panel__actions"><button type="button" className="hf-button hf-button--primary" onClick={applyFilters}>Lọc kết quả <CaretRight size={15} weight="bold" /></button><button type="button" className="hf-button hf-button--quiet" onClick={resetFilters} disabled={!Object.values(draftFilters).some(Boolean)}>Đặt lại</button><button type="button" className="hf-filter-panel__close" onClick={() => { setDraftFilters(filters); setFilterOpen(false); }}>Đóng</button></div>
        </div> : null}
      </section> : null}

      {loading ? <div className="hf-catalog__grid" aria-label="Đang tải danh sách phim" role="status">{Array.from({ length: 12 }, (_, index) => <div className="hf-catalog__skeleton" key={index} />)}</div> : null}
      {!loading && error ? <div className="hf-catalog__state hf-catalog__state--error" role="alert"><strong>Không tải được {sourceLabels[displaySource]}</strong><span>{error}</span><button type="button" onClick={() => navigatePage(page)}>Thử lại</button></div> : null}
      {!loading && !error && movies.length === 0 ? <div className="hf-catalog__state"><strong>{mode === "search" && !activeQuery ? "Nhập tên phim để bắt đầu" : "Chưa tìm thấy phim phù hợp"}</strong><span>{mode === "search" && !activeQuery ? "Tìm theo tên phim rồi đổi nguồn để so sánh kết quả." : "Thử đổi nguồn phim hoặc thay đổi bộ lọc để có kết quả khác."}</span></div> : null}
      {movies.length > 0 ? <div ref={catalogResultsRef} className="hf-catalog__results"><div className="hf-catalog__pagination hf-catalog__pagination--top" role="navigation" aria-label="Phân trang phim ở đầu danh sách">
        <button type="button" disabled={page <= 1 || loading} onClick={() => navigatePage(page - 1)} aria-label="Trang trước"><CaretLeft size={15} weight="bold" /></button>
        <span>Trang <strong>{page}</strong> / {totalPages}</span>
        <button type="button" disabled={page >= totalPages || loading} onClick={() => navigatePage(page + 1)} aria-label="Trang sau"><CaretRight size={15} weight="bold" /></button>
      </div><div className="hf-catalog__grid">{movies.map((movie) => <MovieCard key={`${movie.source}-${movie.slug}`} movie={movie} />)}</div><div className="hf-catalog__pagination hf-catalog__pagination--bottom" role="navigation" aria-label="Phân trang phim ở cuối danh sách">
        <button type="button" disabled={page <= 1 || loading} onClick={() => navigatePage(page - 1)} aria-label="Trang trước"><CaretLeft size={15} weight="bold" /></button>
        <span>Trang <strong>{page}</strong> / {totalPages}</span>
        <button type="button" disabled={page >= totalPages || loading} onClick={() => navigatePage(page + 1)} aria-label="Trang sau"><CaretRight size={15} weight="bold" /></button>
      </div></div> : null}
    </main>
  );
}

async function fetchCatalogPage(source: ApiSource, params: URLSearchParams, signal: AbortSignal): Promise<MoviePage> {
  const directRequest = getNguoncBrowserRequest(params, signal);
  if (source === "nguonc" && directRequest) {
    try {
      return await fetchNguoncBrowserMovies(directRequest);
    } catch (directError) {
      if (signal.aborted) throw directError;
      // Fall through to the same-origin function for environments where
      // NguonC's public API changes its CORS policy.
    }
  }

  const response = await fetch(`/api/sources/${source}?${params}`, { signal });
  if (response.ok) return await response.json() as MoviePage;

  if (source === "nguonc" && (response.status === 403 || response.status === 502)) {
    if (directRequest) return fetchNguoncBrowserMovies(directRequest);
  }

  const body = await response.json() as { error?: string };
  throw new Error(body.error || "Không thể tải danh sách phim");
}

function getNguoncBrowserRequest(params: URLSearchParams, signal: AbortSignal) {
  const page = readPositivePage(params.get("page"));
  const action = params.get("action");
  if (action === "new") return { action, page, signal } as const;
  if (action === "category") {
    const slug = params.get("slug");
    if (slug) return { action, slug, page, signal } as const;
  }
  if (action === "search") {
    const keyword = params.get("keyword");
    if (keyword) return { action, keyword, page, signal } as const;
  }
  return null;
}

function readPositivePage(value: string | null): number {
  const page = Number(value || "1");
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function sortMovies(items: Movie[], sort: string): Movie[] {
  if (sort !== "name") return items;
  return [...items].sort((left, right) => left.name.localeCompare(right.name, "vi", { sensitivity: "base" }));
}

function FilterOptionRow({ label, options, value, onChange, collapsible = false }: { label: string; options: ReadonlyArray<CatalogFilterOption>; value: string; onChange: (value: string) => void; collapsible?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const collapseAfter = 13;
  const canCollapse = collapsible && options.length > collapseAfter;
  const firstOptions = options.slice(0, collapseAfter);
  const selectedOption = value ? options.find((option) => option.value === value) : undefined;
  const collapsedOptions = selectedOption && !firstOptions.some((option) => option.value === selectedOption.value) ? [...firstOptions, selectedOption] : firstOptions;
  const visibleOptions = canCollapse && !expanded ? collapsedOptions : options;
  const hiddenCount = options.length - visibleOptions.length;

  return <div className="hf-filter-row"><strong className="hf-filter-row__label">{label}</strong><div className="hf-filter-row__options">{visibleOptions.map((option) => <button key={`${label}-${option.value || "all"}`} type="button" className={`hf-filter-option ${value === option.value ? "hf-filter-option--active" : ""}`} aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</button>)}{canCollapse ? <button type="button" className="hf-filter-option hf-filter-option--more" aria-expanded={expanded} onClick={() => setExpanded((current) => !current)}>{expanded ? "Thu gọn" : `Xem thêm ${hiddenCount}`}<CaretDown size={13} weight="bold" aria-hidden="true" /></button> : null}</div></div>;
}

export function SourceLoadingIcon() { return <Spinner size={18} className="spin text-accent" aria-label="Đang tải" />; }
