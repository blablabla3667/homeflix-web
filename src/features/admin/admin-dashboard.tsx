"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowsClockwise,
  CaretLeft,
  CaretRight,
  CheckCircle,
  ClockCounterClockwise,
  Copy,
  Crown,
  FloppyDisk,
  Heart,
  House,
  MagnifyingGlass,
  PencilSimple,
  Shield,
  SignOut,
  SpinnerGap,
  Television,
  Trash,
  UsersThree,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { normalizeEpisodeName } from "@/features/admin/episode-name";
import { getAdminSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  AdminFunctionError,
  deleteAdminHistory,
  listAdminRecords,
  listAdminUsers,
  updateAdminHistory,
  updateAdminUserTier,
  type AdminSection,
  type AdminTier,
  type AdminUser,
  type HistoryIdentity,
} from "@/services/supabase/admin-service";

const sectionMeta: Record<AdminSection, { label: string; description: string; path: string }> = {
  users: { label: "Users", description: "Quản lý hạng tài khoản (tier) và phiên người dùng HomeFlix.", path: "/admin" },
  history: { label: "History", description: "Kiểm tra, chỉnh sửa hoặc xóa dữ liệu watch_history.", path: "/admin/history" },
  favorites: { label: "Favorites", description: "Theo dõi danh sách phim yêu thích đồng bộ từ app.", path: "/admin/favorites" },
  errors: { label: "Errors", description: "Giám sát log lỗi client & app gửi về Supabase.", path: "/admin/errors" },
};

const tierOptions: AdminTier[] = ["free", "premium", "vip"];
const apiSourceFilterOptions = ["nguonC", "ophim", "kkphim"];
const errorLevelFilterOptions = ["error", "warning", "info"];

export function AdminDashboard({ section }: { section: AdminSection }) {
  const { user, loading } = useAuthUser("admin");

  useEffect(() => {
    if (!loading && !user) window.location.reload();
  }, [loading, user]);

  if (loading) {
    return (
      <div className="hf-route-loading">
        <span className="hf-route-loading__mark">
          <SpinnerGap size={26} className="spin" />
        </span>
        <p>Đang kiểm tra phiên Admin...</p>
      </div>
    );
  }

  if (!user) return null;
  return <AdminShell section={section} email={user.email} />;
}

function AdminShell({ section, email }: { section: AdminSection; email: string }) {
  const meta = sectionMeta[section];

  async function signOut() {
    await getAdminSupabaseBrowserClient()?.auth.signOut();
    window.location.reload();
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar" aria-label="Điều hướng Control Room">
        <div className="admin-sidebar__top">
          <div className="admin-sidebar__brand">
            <div className="hf-brand-lockup">
              <span className="hf-brand-lockup__mark">
                <Image src="/homeflix-logo.png" alt="" width={36} height={36} priority />
              </span>
              <span className="hf-brand-lockup__word">
                Home<span>Flix</span>
              </span>
            </div>
            <p className="hf-kicker">
              <span className="hf-kicker__dot" /> Control Room
            </p>
          </div>

          <nav className="admin-sidebar__nav">
            {(Object.keys(sectionMeta) as AdminSection[]).map((item) => (
              <Link
                key={item}
                href={sectionMeta[item].path}
                className={`admin-nav-item ${item === section ? "admin-nav-item--active" : ""}`}
              >
                <SectionIcon section={item} />
                <span>{sectionMeta[item].label}</span>
              </Link>
            ))}
          </nav>
        </div>

        <div className="admin-sidebar__footer">
          <Link href="/tv/activate" className="admin-nav-item">
            <Television size={17} />
            <span>TV Auth</span>
          </Link>
          <Link href="/" className="admin-nav-item">
            <House size={17} />
            <span>Cổng chính</span>
          </Link>

          <div className="admin-account-card">
            <span className="admin-avatar">
              <Shield size={16} />
            </span>
            <div className="admin-account-card__meta">
              <small>Admin Session</small>
              <strong title={email}>{email}</strong>
            </div>
          </div>

          <button type="button" className="hf-button hf-button--quiet hf-button--full" onClick={() => void signOut()}>
            <SignOut size={16} /> Đăng xuất Admin
          </button>
        </div>
      </aside>

      <main className="admin-main" id="main-content">
        <nav className="admin-mobile-tabs" aria-label="Admin sections">
          {(Object.keys(sectionMeta) as AdminSection[]).map((item) => (
            <Link
              key={item}
              href={sectionMeta[item].path}
              className={`admin-nav-item ${item === section ? "admin-nav-item--active" : ""}`}
            >
              <SectionIcon section={item} />
              <span>{sectionMeta[item].label}</span>
            </Link>
          ))}
        </nav>

        <header className="admin-header">
          <div>
            <p className="hf-kicker">
              <span className="hf-kicker__dot" /> HomeFlix Control Room
            </p>
            <h1>{meta.label}</h1>
            <p>{meta.description}</p>
          </div>
          <div className="hf-portal-actions">
            <Badge tone="accent">
              <Shield size={13} /> {email}
            </Badge>
            <button
              type="button"
              className="hf-button hf-button--quiet admin-btn-sm"
              onClick={() => void signOut()}
            >
              <SignOut size={14} /> Đăng xuất
            </button>
          </div>
        </header>

        {section === "users" ? <UsersPanel /> : <RecordsPanel section={section} />}
      </main>
    </div>
  );
}

function SectionIcon({ section }: { section: AdminSection }) {
  if (section === "users") return <UsersThree size={17} />;
  if (section === "history") return <ClockCounterClockwise size={17} />;
  if (section === "favorites") return <Heart size={17} />;
  return <WarningCircle size={17} />;
}

function UsersPanel() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void listAdminUsers({ page, search: activeSearch })
        .then((result) => {
          if (cancelled) return;
          setUsers(result.users || []);
          setTotal(result.total || 0);
          setError("");
        })
        .catch((requestError: unknown) => {
          if (cancelled) return;
          setUsers([]);
          setTotal(0);
          setError(formatAdminError(requestError));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeSearch, page, reload]);

  async function updateTier(target: AdminUser, tier: AdminTier) {
    if (tier === target.tier) return;
    setSavingId(target.id);
    setError("");
    setNotice("");
    try {
      const result = await updateAdminUserTier(target.id, tier);
      setUsers((current) => current.map((item) => (item.id === target.id ? result.user : item)));
      setNotice(`Đã cập nhật ${result.user.email || result.user.id} sang hạng ${tier}.`);
    } catch (requestError) {
      setError(formatAdminError(requestError));
    } finally {
      setSavingId("");
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setActiveSearch(search.trim());
  }

  const totalPages = Math.max(1, Math.ceil(total / 50));
  const counts = {
    free: users.filter((item) => item.tier === "free").length,
    premium: users.filter((item) => item.tier === "premium").length,
    vip: users.filter((item) => item.tier === "vip").length,
  };

  return (
    <>
      <div className="admin-stat-grid">
        <StatCard icon={<UsersThree size={18} />} label="Tổng tài khoản" value={total} />
        <StatCard icon={<CheckCircle size={18} />} label="Free (trang này)" value={counts.free} />
        <StatCard icon={<CheckCircle size={18} weight="duotone" />} label="Premium (trang này)" value={counts.premium} />
        <StatCard icon={<Crown size={18} />} label="VIP (trang này)" value={counts.vip} />
      </div>

      <section className="admin-panel">
        <div className="admin-toolbar">
          <form className="admin-search" onSubmit={submitSearch}>
            <MagnifyingGlass size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm email, user id, tên hiển thị, tier..."
            />
            <button type="submit" className="hf-button hf-button--primary admin-btn-sm">
              Tìm
            </button>
          </form>
          <button
            type="button"
            className="hf-button hf-button--quiet admin-btn-sm"
            onClick={() => setReload((value) => value + 1)}
          >
            <ArrowsClockwise size={15} /> Làm mới
          </button>
        </div>

        <AdminNotice notice={notice} error={error} />

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Tài khoản</th>
                <th>Tier</th>
                <th>Tạo lúc</th>
                <th>Đăng nhập cuối</th>
                <th>User ID</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <LoadingRow colSpan={5} label="Đang tải danh sách tài khoản..." />
              ) : users.length === 0 ? (
                <EmptyRow colSpan={5} label="Không tìm thấy tài khoản phù hợp." />
              ) : (
                users.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="admin-cell-main">
                        <span className="admin-avatar">
                          {(item.email || item.display_name || "U").charAt(0).toUpperCase()}
                        </span>
                        <div className="admin-cell-main__text">
                          <strong>{item.email || "Chưa có email"}</strong>
                          <small>{item.display_name || "Người dùng"}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <label className={`admin-tier admin-tier--${item.tier}`}>
                        <select
                          aria-label={`Đổi tier cho ${item.email || item.id}`}
                          value={tierOptions.includes(item.tier as AdminTier) ? item.tier : "free"}
                          disabled={savingId === item.id}
                          onChange={(event) => {
                            void updateTier(item, event.target.value as AdminTier);
                          }}
                        >
                          {tierOptions.map((tier) => (
                            <option key={tier} value={tier}>
                              {tier}
                            </option>
                          ))}
                        </select>
                        {savingId === item.id ? <SpinnerGap className="spin" size={14} /> : null}
                      </label>
                    </td>
                    <td>{formatDate(item.created_at)}</td>
                    <td>{formatDate(item.last_sign_in_at)}</td>
                    <td>
                      <CopyableId value={item.id} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          totalPages={totalPages}
          loading={loading}
          onPrevious={() => setPage((value) => Math.max(1, value - 1))}
          onNext={() => setPage((value) => Math.min(totalPages, value + 1))}
        />
      </section>
    </>
  );
}

type HistoryForm = {
  name: string;
  episode_name: string;
  progress_seconds: string;
  total_seconds: string;
  watched_at: string;
};

function RecordsPanel({ section }: { section: Exclude<AdminSection, "users"> }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [userId, setUserId] = useState("");
  const [source, setSource] = useState("");
  const [level, setLevel] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [editingRow, setEditingRow] = useState<Record<string, unknown> | null>(null);
  const [editForm, setEditForm] = useState<HistoryForm>(defaultHistoryForm());
  const [pendingDeleteRow, setPendingDeleteRow] = useState<Record<string, unknown> | null>(null);
  const [inspectErrorRow, setInspectErrorRow] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void listAdminRecords(section, { page, search: activeSearch, userId, source, level })
        .then((result) => {
          if (cancelled) return;
          setRows(result.rows || []);
          setTotal(result.total || 0);
          setError("");
        })
        .catch((requestError: unknown) => {
          if (cancelled) return;
          setRows([]);
          setTotal(0);
          setError(formatAdminError(requestError));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeSearch, level, page, reload, section, source, userId]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setActiveSearch(search.trim());
  }

  function applyFilter(setter: (value: string) => void, value: string) {
    setPage(1);
    setter(value);
  }

  function beginEdit(row: Record<string, unknown>) {
    setEditingRow(row);
    setEditForm({
      name: text(row.name),
      episode_name: text(row.episode_name || "Full"),
      progress_seconds: String(row.progress_seconds || 0),
      total_seconds: String(row.total_seconds || 0),
      watched_at: toDateTimeLocal(text(row.watched_at)),
    });
  }

  async function saveHistory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingRow) return;
    setSaving(true);
    try {
      const result = await updateAdminHistory(historyIdentity(editingRow), {
        name: editForm.name.trim(),
        episode_name: normalizeEpisodeName(editForm.episode_name.trim() || "Full"),
        progress_seconds: Math.max(0, Number(editForm.progress_seconds) || 0),
        total_seconds: Math.max(0, Number(editForm.total_seconds) || 0),
        watched_at: editForm.watched_at ? new Date(editForm.watched_at).toISOString() : new Date().toISOString(),
      });
      setRows((current) => current.map((row) => (historyKey(row) === historyKey(editingRow) ? result.row : row)));
      setEditingRow(null);
      setNotice("Đã cập nhật bản ghi watch_history.");
      setError("");
    } catch (requestError) {
      setError(formatAdminError(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteHistory() {
    if (!pendingDeleteRow) return;
    setSaving(true);
    try {
      await deleteAdminHistory(historyIdentity(pendingDeleteRow));
      setRows((current) => current.filter((item) => historyKey(item) !== historyKey(pendingDeleteRow)));
      setTotal((value) => Math.max(0, value - 1));
      setPendingDeleteRow(null);
      setNotice("Đã xóa bản ghi watch_history.");
      setError("");
    } catch (requestError) {
      setError(formatAdminError(requestError));
    } finally {
      setSaving(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 50));
  const copy = section === "history" ? "watch history" : section === "favorites" ? "favorites" : "app errors";
  const activeFilterCount = [activeSearch, userId.trim(), source.trim(), level.trim()].filter(Boolean).length;
  const colSpan = section === "history" ? 7 : section === "favorites" ? 5 : 6;

  return (
    <>
      <div className="admin-stat-grid">
        <StatCard icon={<SectionIcon section={section} />} label={`Tổng ${copy}`} value={total} />
        <StatCard icon={<CheckCircle size={18} />} label="Đang hiển thị" value={rows.length} />
        <StatCard icon={<CaretRight size={18} />} label="Trang hiện tại" value={page} />
        <StatCard icon={<MagnifyingGlass size={18} />} label="Bộ lọc đang bật" value={activeFilterCount} />
      </div>

      <section className="admin-panel">
        <div className="admin-toolbar">
          <div className="admin-toolbar__filters">
            <form className="admin-search" onSubmit={submitSearch}>
              <MagnifyingGlass size={16} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Tìm ${copy}, slug, user...`}
              />
              <button type="submit" className="hf-button hf-button--primary admin-btn-sm">
                Tìm
              </button>
            </form>

            <input
              className="admin-control"
              value={userId}
              onChange={(event) => applyFilter(setUserId, event.target.value)}
              placeholder="Lọc user_id"
              aria-label="Lọc theo user_id"
            />

            {section === "errors" ? (
              <>
                <input
                  className="admin-control"
                  value={source}
                  onChange={(event) => applyFilter(setSource, event.target.value)}
                  placeholder="Lọc source (vd: web)"
                  aria-label="Lọc theo source"
                />
                <select
                  className="admin-control"
                  value={level}
                  onChange={(event) => applyFilter(setLevel, event.target.value)}
                  aria-label="Lọc theo mức độ lỗi"
                >
                  <option value="">Tất cả level</option>
                  {errorLevelFilterOptions.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <select
                className="admin-control"
                value={source}
                onChange={(event) => applyFilter(setSource, event.target.value)}
                aria-label="Lọc theo api_source"
              >
                <option value="">Tất cả api_source</option>
                {apiSourceFilterOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            )}
          </div>

          <button
            type="button"
            className="hf-button hf-button--quiet admin-btn-sm"
            onClick={() => setReload((value) => value + 1)}
          >
            <ArrowsClockwise size={15} /> Làm mới
          </button>
        </div>

        <AdminNotice notice={notice} error={error} />

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              {section === "history" ? (
                <tr>
                  <th>Nội dung</th>
                  <th>User / Source</th>
                  <th>Tập</th>
                  <th>Tiến độ</th>
                  <th>Lúc xem</th>
                  <th>Slug</th>
                  <th>Thao tác</th>
                </tr>
              ) : section === "favorites" ? (
                <tr>
                  <th>Nội dung</th>
                  <th>User / Source</th>
                  <th>Loại</th>
                  <th>Đã lưu</th>
                  <th>Slug</th>
                </tr>
              ) : (
                <tr>
                  <th>Thông báo lỗi</th>
                  <th>Mức độ / Nguồn</th>
                  <th>User</th>
                  <th>Nền tảng</th>
                  <th>Thời gian</th>
                  <th>Chi tiết</th>
                </tr>
              )}
            </thead>
            <tbody>
              {loading && rows.length === 0 ? (
                <LoadingRow colSpan={colSpan} label={`Đang tải ${copy}...`} />
              ) : rows.length === 0 ? (
                <EmptyRow colSpan={colSpan} label={`Không có ${copy} phù hợp.`} />
              ) : (
                rows.map((row) => {
                  if (section === "history") {
                    return (
                      <tr key={historyKey(row)}>
                        <td>
                          <PosterCell row={row} />
                        </td>
                        <td>
                          <UserSourceCell row={row} />
                        </td>
                        <td>{text(row.episode_name || "Full")}</td>
                        <td>
                          {formatSeconds(row.progress_seconds)} / {formatSeconds(row.total_seconds)}
                        </td>
                        <td>{formatDate(text(row.watched_at))}</td>
                        <td>
                          <CopyableId value={text(row.slug)} />
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="hf-button hf-button--quiet admin-btn-sm"
                              onClick={() => beginEdit(row)}
                            >
                              <PencilSimple size={14} /> Sửa
                            </button>
                            <button
                              type="button"
                              className="hf-button hf-button--danger admin-btn-sm"
                              onClick={() => setPendingDeleteRow(row)}
                            >
                              <Trash size={14} /> Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  if (section === "favorites") {
                    return (
                      <tr key={`${text(row.user_id)}:${text(row.api_source)}:${text(row.slug)}`}>
                        <td>
                          <PosterCell row={row} />
                        </td>
                        <td>
                          <UserSourceCell row={row} />
                        </td>
                        <td>
                          <Badge>{text(row.type || "—")}</Badge>
                        </td>
                        <td>{formatDate(text(row.saved_at))}</td>
                        <td>
                          <CopyableId value={text(row.slug)} />
                        </td>
                      </tr>
                    );
                  }

                  const levelText = text(row.level || "error").toLowerCase();
                  const tone = levelText === "warning" || levelText === "warn" ? "warning" : levelText === "info" ? "neutral" : "danger";

                  return (
                    <tr key={text(row.id || `${row.user_id}:${row.created_at}`)}>
                      <td>
                        <div className="admin-cell-main__text">
                          <strong>{text(row.message || "Không có message")}</strong>
                          {row.route || row.stage ? (
                            <small>
                              {[text(row.route), text(row.stage)].filter(Boolean).join(" · ")}
                            </small>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "grid", gap: 4, justifyItems: "start" }}>
                          <Badge tone={tone}>{levelText}</Badge>
                          <small>{text(row.source || "app")}</small>
                        </div>
                      </td>
                      <td>
                        <CopyableId value={text(row.user_id || "guest")} />
                      </td>
                      <td>
                        <div className="admin-cell-main__text">
                          <strong>{text(row.platform || "—")}</strong>
                          <small>{text(row.app_version || "")}</small>
                        </div>
                      </td>
                      <td>{formatDate(text(row.created_at))}</td>
                      <td>
                        <button
                          type="button"
                          className="hf-button hf-button--quiet admin-btn-sm"
                          onClick={() => setInspectErrorRow(row)}
                        >
                          Xem log
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          totalPages={totalPages}
          loading={loading}
          onPrevious={() => setPage((value) => Math.max(1, value - 1))}
          onNext={() => setPage((value) => Math.min(totalPages, value + 1))}
        />
      </section>

      {editingRow ? (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="edit-history-title">
          <form className="admin-modal" onSubmit={(event) => void saveHistory(event)}>
            <div className="admin-modal__head">
              <div>
                <p className="hf-kicker">
                  <span className="hf-kicker__dot" /> Edit History
                </p>
                <h2 id="edit-history-title">Chỉnh sửa watch_history</h2>
              </div>
              <button
                type="button"
                className="hf-icon-button"
                aria-label="Đóng hộp thoại"
                onClick={() => setEditingRow(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="admin-modal__grid">
              <label className="hf-field hf-field--full">
                <span>Tên nội dung</span>
                <div className="hf-input-box">
                  <input
                    value={editForm.name}
                    onChange={(event) => setEditForm((c) => ({ ...c, name: event.target.value }))}
                  />
                </div>
              </label>

              <label className="hf-field">
                <span>Tập</span>
                <div className="hf-input-box">
                  <input
                    value={editForm.episode_name}
                    onChange={(event) => setEditForm((c) => ({ ...c, episode_name: event.target.value }))}
                  />
                </div>
              </label>

              <label className="hf-field">
                <span>Watched at</span>
                <div className="hf-input-box">
                  <input
                    type="datetime-local"
                    value={editForm.watched_at}
                    onChange={(event) => setEditForm((c) => ({ ...c, watched_at: event.target.value }))}
                  />
                </div>
              </label>

              <label className="hf-field">
                <span>Progress (giây)</span>
                <div className="hf-input-box">
                  <input
                    type="number"
                    min="0"
                    value={editForm.progress_seconds}
                    onChange={(event) => setEditForm((c) => ({ ...c, progress_seconds: event.target.value }))}
                  />
                </div>
              </label>

              <label className="hf-field">
                <span>Total (giây)</span>
                <div className="hf-input-box">
                  <input
                    type="number"
                    min="0"
                    value={editForm.total_seconds}
                    onChange={(event) => setEditForm((c) => ({ ...c, total_seconds: event.target.value }))}
                  />
                </div>
              </label>
            </div>

            <div className="admin-modal__footer">
              <button
                type="button"
                className="hf-button hf-button--quiet"
                disabled={saving}
                onClick={() => setEditingRow(null)}
              >
                Hủy
              </button>
              <button type="submit" className="hf-button hf-button--primary" disabled={saving}>
                {saving ? <SpinnerGap className="spin" size={16} /> : <FloppyDisk size={16} />}
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {pendingDeleteRow ? (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-history-title">
          <div className="admin-modal">
            <div className="admin-modal__head">
              <div>
                <p className="hf-kicker">
                  <span className="hf-kicker__dot" /> Confirm Delete
                </p>
                <h2 id="delete-history-title">Xóa bản ghi lịch sử?</h2>
              </div>
              <button
                type="button"
                className="hf-icon-button"
                aria-label="Đóng hộp thoại"
                onClick={() => setPendingDeleteRow(null)}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: 0, color: "var(--hf-color-text-secondary)", fontSize: 14, lineHeight: 1.6 }}>
              Thao tác này sẽ xóa vĩnh viễn lịch sử xem của <strong>{text(pendingDeleteRow.name || pendingDeleteRow.slug)}</strong> ({text(pendingDeleteRow.episode_name || "Full")}).
            </p>
            <div className="admin-modal__footer">
              <button
                type="button"
                className="hf-button hf-button--quiet"
                disabled={saving}
                onClick={() => setPendingDeleteRow(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="hf-button hf-button--danger"
                disabled={saving}
                onClick={() => void confirmDeleteHistory()}
              >
                {saving ? <SpinnerGap className="spin" size={16} /> : <Trash size={16} />}
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {inspectErrorRow ? (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="inspect-error-title">
          <div className="admin-modal admin-modal--wide">
            <div className="admin-modal__head">
              <div>
                <p className="hf-kicker">
                  <span className="hf-kicker__dot" /> Error Telemetry
                </p>
                <h2 id="inspect-error-title">{text(inspectErrorRow.message || "Chi tiết lỗi")}</h2>
              </div>
              <button
                type="button"
                className="hf-icon-button"
                aria-label="Đóng chi tiết lỗi"
                onClick={() => setInspectErrorRow(null)}
              >
                <X size={16} />
              </button>
            </div>

            <pre className="admin-pre">{JSON.stringify(inspectErrorRow, null, 2)}</pre>

            <div className="admin-modal__footer">
              <CopyButton value={JSON.stringify(inspectErrorRow, null, 2)} label="Sao chép JSON" />
              <button type="button" className="hf-button hf-button--primary" onClick={() => setInspectErrorRow(null)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function PosterCell({ row }: { row: Record<string, unknown> }) {
  const [failed, setFailed] = useState(false);
  const posterUrl = text(row.poster_url);
  return (
    <div className="admin-cell-main">
      {posterUrl && !failed ? (
        <Image
          src={posterUrl}
          alt=""
          width={36}
          height={48}
          className="admin-poster"
          unoptimized
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="admin-avatar">{text(row.name || row.slug || "M").charAt(0).toUpperCase()}</span>
      )}
      <div className="admin-cell-main__text">
        <strong>{text(row.name || "Chưa có tên")}</strong>
        <small>{text(row.slug)}</small>
      </div>
    </div>
  );
}

function UserSourceCell({ row }: { row: Record<string, unknown> }) {
  return (
    <div style={{ display: "grid", gap: 4, justifyItems: "start" }}>
      <CopyableId value={text(row.user_id)} />
      <small>{text(row.api_source || "nguonC")}</small>
    </div>
  );
}

function CopyableId({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts.
    }
  }
  return (
    <button type="button" className="admin-id-btn" title={value} onClick={() => void copy()}>
      <span>{value || "—"}</span>
      {copied ? <CheckCircle size={12} color="#7ee3ae" /> : <Copy size={12} />}
    </button>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard failure.
    }
  }
  return (
    <button type="button" className="hf-button hf-button--quiet" onClick={() => void copy()}>
      {copied ? <CheckCircle size={15} /> : <Copy size={15} />}
      {copied ? "Đã sao chép" : label}
    </button>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <article className="admin-stat-card">
      <div className="admin-stat-card__top">
        <span>{label}</span>
        <span className="admin-stat-card__icon">{icon}</span>
      </div>
      <strong>{value}</strong>
    </article>
  );
}

function AdminNotice({ notice, error }: { notice: string; error: string }) {
  if (!notice && !error) return null;
  return (
    <div className="admin-notice-wrap">
      {notice ? (
        <div className="hf-alert hf-alert--success">
          <CheckCircle size={17} />
          <span>{notice}</span>
        </div>
      ) : null}
      {error ? (
        <div className="hf-alert hf-alert--error">
          <WarningCircle size={17} />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}

function LoadingRow({ colSpan, label }: { colSpan: number; label: string }) {
  return (
    <tr>
      <td colSpan={colSpan}>
        <div className="admin-state">
          <SpinnerGap className="spin" size={22} />
          <span>{label}</span>
        </div>
      </td>
    </tr>
  );
}

function EmptyRow({ colSpan, label }: { colSpan: number; label: string }) {
  return (
    <tr>
      <td colSpan={colSpan}>
        <div className="admin-state">
          <WarningCircle size={20} />
          <span>{label}</span>
        </div>
      </td>
    </tr>
  );
}

function Pagination({
  page,
  totalPages,
  loading,
  onPrevious,
  onNext,
}: {
  page: number;
  totalPages: number;
  loading: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="admin-pagination">
      <span>
        Trang {page} / {totalPages}
      </span>
      <div className="admin-pagination__actions">
        <button
          type="button"
          className="hf-button hf-button--quiet admin-btn-sm"
          disabled={loading || page <= 1}
          onClick={onPrevious}
        >
          <CaretLeft size={14} /> Trước
        </button>
        <button
          type="button"
          className="hf-button hf-button--quiet admin-btn-sm"
          disabled={loading || page >= totalPages}
          onClick={onNext}
        >
          Sau <CaretRight size={14} />
        </button>
      </div>
    </div>
  );
}

function defaultHistoryForm(): HistoryForm {
  return { name: "", episode_name: "Full", progress_seconds: "0", total_seconds: "0", watched_at: "" };
}

function historyIdentity(row: Record<string, unknown>): HistoryIdentity {
  return {
    user_id: text(row.user_id),
    api_source: text(row.api_source || "nguonC"),
    slug: text(row.slug),
    episode_name: text(row.episode_name || "Full"),
  };
}

function historyKey(row: Record<string, unknown>) {
  const identity = historyIdentity(row);
  return `${identity.user_id}:${identity.api_source}:${identity.slug}:${identity.episode_name}`;
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

function formatSeconds(value: unknown) {
  const seconds = Number(value || 0);
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(date);
}

function toDateTimeLocal(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function formatAdminError(error: unknown) {
  const message = error instanceof AdminFunctionError || error instanceof Error ? error.message : String(error || "Có lỗi không rõ");
  if (message.toLowerCase().includes("không có quyền admin")) {
    return "Tài khoản chưa có quyền admin. Hãy thêm email vào ADMIN_EMAILS hoặc app_metadata.role = admin.";
  }
  return message;
}
