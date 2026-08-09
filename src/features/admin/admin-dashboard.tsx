"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowsClockwise, CaretLeft, CaretRight, CheckCircle, Crown, FloppyDisk, Heart, MagnifyingGlass, PencilSimple, Shield, SignOut, SpinnerGap, Trash, UsersThree, WarningCircle, X } from "@phosphor-icons/react";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { normalizeEpisodeName } from "@/services/history/episode-name";
import { AdminFunctionError, deleteAdminHistory, listAdminRecords, listAdminUsers, updateAdminHistory, updateAdminUserTier, type AdminSection, type AdminTier, type AdminUser, type HistoryIdentity } from "@/services/supabase/admin-service";

const sectionMeta: Record<AdminSection, { label: string; description: string; path: string }> = {
  users: { label: "Users", description: "Chỉnh tier và theo dõi tài khoản HomeFlix.", path: "/admin" },
  history: { label: "History", description: "Kiểm tra, sửa hoặc xóa watch history.", path: "/admin/history" },
  favorites: { label: "Favorites", description: "Xem danh sách yêu thích được đồng bộ.", path: "/admin/favorites" },
  errors: { label: "Errors", description: "Theo dõi lỗi app gửi lên Supabase.", path: "/admin/errors" },
};

const tierOptions: AdminTier[] = ["free", "premium", "vip"];

export function AdminDashboard({ section }: { section: AdminSection }) {
  const { user, loading } = useAuthUser();
  useEffect(() => {
    if (!loading && !user) window.location.replace("/admin");
  }, [loading, user]);
  if (loading) return <div className="admin-state"><SpinnerGap className="spin" size={30} /><span>Đang kiểm tra phiên admin...</span></div>;
  if (!user) return null;
  return <AdminShell section={section} email={user.email} />;
}

function AdminShell({ section, email }: { section: AdminSection; email: string }) {
  const meta = sectionMeta[section];
  const signOut = async () => { await getSupabaseBrowserClient()?.auth.signOut(); window.location.replace("/admin"); };
  return <main className="admin-page"><div className="admin-shell"><header className="admin-header"><div><p className="admin-kicker">HomeFlix Control Room</p><h1>{meta.label}</h1><p>{meta.description}</p></div><div className="admin-user-pill"><Shield size={17} /><span>{email}</span><button type="button" aria-label="Đăng xuất" onClick={() => { void signOut(); }}><SignOut size={16} /></button></div></header><nav className="admin-tabs" aria-label="Admin sections">{(Object.keys(sectionMeta) as AdminSection[]).map((item) => <Link key={item} href={sectionMeta[item].path} className={item === section ? "admin-tab admin-tab--active" : "admin-tab"}>{item === "users" ? <UsersThree size={16} /> : item === "history" ? <CaretRight size={16} /> : item === "favorites" ? <Heart size={16} /> : <WarningCircle size={16} />}{sectionMeta[item].label}</Link>)}</nav>{section === "users" ? <UsersPanel /> : <RecordsPanel section={section} />}</div></main>;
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
      void listAdminUsers({ page, search: activeSearch }).then((result) => {
        if (cancelled) return;
        setUsers(result.users || []);
        setTotal(result.total || 0);
        setError("");
      }).catch((requestError: unknown) => {
        if (cancelled) return;
        setUsers([]);
        setTotal(0);
        setError(formatAdminError(requestError));
      }).finally(() => { if (!cancelled) setLoading(false); });
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [activeSearch, page, reload]);

  const updateTier = async (target: AdminUser, tier: AdminTier) => {
    if (tier === target.tier) return;
    setSavingId(target.id);
    setError("");
    setNotice("");
    try {
      const result = await updateAdminUserTier(target.id, tier);
      setUsers((current) => current.map((item) => item.id === target.id ? result.user : item));
      setNotice(`Đã đổi ${result.user.email || result.user.id} sang ${tier}.`);
    } catch (requestError) {
      setError(formatAdminError(requestError));
    } finally {
      setSavingId("");
    }
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setActiveSearch(search.trim());
  };
  const totalPages = Math.max(1, Math.ceil(total / 50));
  const count = { free: users.filter((item) => item.tier === "free").length, premium: users.filter((item) => item.tier === "premium").length, vip: users.filter((item) => item.tier === "vip").length };

  return <section className="admin-content"><div className="admin-stat-grid"><StatCard icon={<UsersThree size={19} />} label="Tổng user" value={total} /><StatCard icon={<CheckCircle size={19} />} label="Free trang này" value={count.free} /><StatCard icon={<SparkleIcon />} label="Premium trang này" value={count.premium} /><StatCard icon={<Crown size={19} />} label="VIP trang này" value={count.vip} /></div><section className="admin-panel"><div className="admin-toolbar"><form className="admin-search" onSubmit={submitSearch}><MagnifyingGlass size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm email, user id, tên, tier..." /><button type="submit">Tìm</button></form><button type="button" className="admin-ghost-button" onClick={() => setReload((value) => value + 1)}><ArrowsClockwise size={16} /> Refresh</button></div><AdminNotice notice={notice} error={error} /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>User</th><th>Tier</th><th>Tạo lúc</th><th>Đăng nhập cuối</th><th>ID</th></tr></thead><tbody>{loading ? <LoadingRow colSpan={5} label="Đang tải user..." /> : users.length === 0 ? <EmptyRow colSpan={5} label="Không có user phù hợp hoặc tài khoản chưa có quyền admin." /> : users.map((item) => <tr key={item.id}><td><div className="admin-user-cell"><span className="admin-avatar">{(item.email || item.display_name || "U").charAt(0).toUpperCase()}</span><div><strong>{item.email || "Chưa có email"}</strong><small>{item.display_name}</small></div></div></td><td><label className={`admin-tier admin-tier--${item.tier}`}><select aria-label={`Đổi tier cho ${item.email || item.id}`} value={tierOptions.includes(item.tier as AdminTier) ? item.tier : "free"} disabled={savingId === item.id} onChange={(event) => { void updateTier(item, event.target.value as AdminTier); }}>{tierOptions.map((tier) => <option key={tier} value={tier}>{tier}</option>)}</select>{savingId === item.id ? <SpinnerGap className="spin" size={14} /> : null}</label></td><td>{formatDate(item.created_at)}</td><td>{formatDate(item.last_sign_in_at)}</td><td><code className="admin-id">{item.id}</code></td></tr>)}</tbody></table></div><Pagination page={page} totalPages={totalPages} loading={loading} onPrevious={() => setPage((value) => Math.max(1, value - 1))} onNext={() => setPage((value) => Math.min(totalPages, value + 1))} /></section></section>;
}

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
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [editingRow, setEditingRow] = useState<Record<string, unknown> | null>(null);
  const [editForm, setEditForm] = useState<HistoryForm>(defaultHistoryForm());

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void listAdminRecords(section, { page, search: activeSearch, userId, source, level }).then((result) => {
        if (cancelled) return;
        setRows(result.rows || []);
        setTotal(result.total || 0);
        setError("");
      }).catch((requestError: unknown) => {
        if (cancelled) return;
        setRows([]);
        setTotal(0);
        setError(formatAdminError(requestError));
      }).finally(() => { if (!cancelled) setLoading(false); });
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [activeSearch, level, page, reload, section, source, userId]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setPage(1); setActiveSearch(search.trim()); };
  const setFilter = (setter: (value: string) => void, value: string) => { setPage(1); setter(value); };
  const beginEdit = (row: Record<string, unknown>) => { setEditingRow(row); setEditForm({ name: text(row.name), episode_name: text(row.episode_name || "Full"), progress_seconds: String(row.progress_seconds || 0), total_seconds: String(row.total_seconds || 0), watched_at: toDateTimeLocal(text(row.watched_at)) }); };
  const saveHistory = async () => {
    if (!editingRow) return;
    setLoading(true);
    try {
      const result = await updateAdminHistory(historyIdentity(editingRow), { name: editForm.name.trim(), episode_name: normalizeEpisodeName(editForm.episode_name.trim() || "Full"), progress_seconds: Math.max(0, Number(editForm.progress_seconds) || 0), total_seconds: Math.max(0, Number(editForm.total_seconds) || 0), watched_at: editForm.watched_at ? new Date(editForm.watched_at).toISOString() : new Date().toISOString() });
      setRows((current) => current.map((row) => historyKey(row) === historyKey(editingRow) ? result.row : row));
      setEditingRow(null);
      setNotice("Đã cập nhật watch history.");
      setError("");
    } catch (requestError) { setError(formatAdminError(requestError)); } finally { setLoading(false); }
  };
  const removeHistory = async (row: Record<string, unknown>) => {
    if (!window.confirm(`Xóa history “${text(row.name || row.slug)}”?`)) return;
    setLoading(true);
    try {
      await deleteAdminHistory(historyIdentity(row));
      setRows((current) => current.filter((item) => historyKey(item) !== historyKey(row)));
      setTotal((value) => Math.max(0, value - 1));
      setNotice("Đã xóa watch history.");
      setError("");
    } catch (requestError) { setError(formatAdminError(requestError)); } finally { setLoading(false); }
  };
  const totalPages = Math.max(1, Math.ceil(total / 50));
  const copy = section === "history" ? "watch history" : section === "favorites" ? "favorites" : "app errors";

  return <section className="admin-panel"><div className="admin-toolbar admin-toolbar--stacked"><form className="admin-search" onSubmit={submitSearch}><MagnifyingGlass size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Tìm ${copy}, slug, user...`} /><button type="submit">Tìm</button></form><div className="admin-filter-grid"><input value={userId} onChange={(event) => setFilter(setUserId, event.target.value)} placeholder="Filter user_id" /><input value={source} onChange={(event) => setFilter(setSource, event.target.value)} placeholder={section === "errors" ? "Filter source" : "Filter api_source"} />{section === "errors" ? <input value={level} onChange={(event) => setFilter(setLevel, event.target.value)} placeholder="Filter level" /> : null}<button type="button" className="admin-ghost-button" onClick={() => setReload((value) => value + 1)}><ArrowsClockwise size={16} /> Refresh</button></div></div><AdminNotice notice={notice} error={error} />{editingRow ? <HistoryEdit form={editForm} setForm={setEditForm} onCancel={() => setEditingRow(null)} onSave={() => { void saveHistory(); }} saving={loading} /> : null}<div className="admin-table-wrap"><table className="admin-table admin-data-table"><thead>{renderRecordHead(section)}</thead><tbody>{loading && rows.length === 0 ? <LoadingRow colSpan={section === "history" ? 7 : section === "favorites" ? 5 : 6} label={`Đang tải ${copy}...`} /> : rows.length === 0 ? <EmptyRow colSpan={section === "history" ? 7 : section === "favorites" ? 5 : 6} label={`Chưa có ${copy} phù hợp.`} /> : rows.map((row) => renderRecordRow(section, row, beginEdit, (item) => { void removeHistory(item); }))}</tbody></table></div><Pagination page={page} totalPages={totalPages} loading={loading} onPrevious={() => setPage((value) => Math.max(1, value - 1))} onNext={() => setPage((value) => Math.min(totalPages, value + 1))} /></section>;
}

type HistoryForm = { name: string; episode_name: string; progress_seconds: string; total_seconds: string; watched_at: string };

function HistoryEdit({ form, setForm, onCancel, onSave, saving }: { form: HistoryForm; setForm: React.Dispatch<React.SetStateAction<HistoryForm>>; onCancel: () => void; onSave: () => void; saving: boolean }) {
  const update = (key: keyof HistoryForm, value: string) => setForm((current) => ({ ...current, [key]: value }));
  return <div className="admin-edit-card"><div><p className="admin-kicker">Edit history</p><h2>Sửa watch_history</h2></div><div className="admin-form-grid"><label>Tên phim<input value={form.name} onChange={(event) => update("name", event.target.value)} /></label><label>Episode<input value={form.episode_name} onChange={(event) => update("episode_name", event.target.value)} /></label><label>Progress seconds<input type="number" min="0" value={form.progress_seconds} onChange={(event) => update("progress_seconds", event.target.value)} /></label><label>Total seconds<input type="number" min="0" value={form.total_seconds} onChange={(event) => update("total_seconds", event.target.value)} /></label><label>Watched at<input type="datetime-local" value={form.watched_at} onChange={(event) => update("watched_at", event.target.value)} /></label></div><div className="admin-row-actions"><button type="button" className="admin-ghost-button" onClick={onCancel}><X size={16} /> Hủy</button><button type="button" className="admin-save-button" onClick={onSave} disabled={saving}>{saving ? <SpinnerGap className="spin" size={15} /> : <FloppyDisk size={15} />} Lưu</button></div></div>;
}

function renderRecordHead(section: Exclude<AdminSection, "users">) {
  if (section === "history") return <tr><th>Phim</th><th>User / Source</th><th>Episode</th><th>Progress</th><th>Watched</th><th>Slug</th><th>Actions</th></tr>;
  if (section === "favorites") return <tr><th>Phim</th><th>User / Source</th><th>Type</th><th>Saved</th><th>Slug</th></tr>;
  return <tr><th>Message</th><th>Level / Source</th><th>User</th><th>Platform</th><th>Created</th><th>Stack</th></tr>;
}

function renderRecordRow(section: Exclude<AdminSection, "users">, row: Record<string, unknown>, onEdit: (row: Record<string, unknown>) => void, onDelete: (row: Record<string, unknown>) => void) {
  if (section === "history") return <tr key={historyKey(row)}><td><MovieCell row={row} /></td><td><UserSourceCell row={row} /></td><td>{text(row.episode_name || "Full")}</td><td>{formatSeconds(row.progress_seconds)} / {formatSeconds(row.total_seconds)}</td><td>{formatDate(text(row.watched_at))}</td><td><code className="admin-id">{text(row.slug)}</code></td><td><div className="admin-row-actions"><button type="button" className="admin-mini-button" onClick={() => onEdit(row)}><PencilSimple size={14} /> Sửa</button><button type="button" className="admin-mini-button admin-mini-button--danger" onClick={() => onDelete(row)}><Trash size={14} /> Xóa</button></div></td></tr>;
  if (section === "favorites") return <tr key={`${text(row.user_id)}:${text(row.api_source)}:${text(row.slug)}`}><td><MovieCell row={row} /></td><td><UserSourceCell row={row} /></td><td>{text(row.type || "—")}</td><td>{formatDate(text(row.saved_at))}</td><td><code className="admin-id">{text(row.slug)}</code></td></tr>;
  return <tr key={text(row.id || `${row.user_id}:${row.created_at}`)}><td className="admin-message-cell"><strong>{text(row.message || "Không có message")}</strong>{row.error ? <small>{text(row.error)}</small> : null}</td><td><span className={`admin-level admin-level--${text(row.level || "error")}`}>{text(row.level || "error")}</span><small>{text(row.source || "app")}</small></td><td><code className="admin-id">{text(row.user_id || "guest")}</code></td><td>{text(row.platform || "—")}<small>{text(row.app_version || "")}</small></td><td>{formatDate(text(row.created_at))}</td><td>{row.stack ? <details className="admin-details"><summary>Stack</summary><pre>{text(row.stack)}</pre></details> : "—"}</td></tr>;
}

function MovieCell({ row }: { row: Record<string, unknown> }) { return <div className="admin-movie-cell">{row.poster_url ? <Image src={text(row.poster_url)} alt="" width={35} height={46} unoptimized /> : <span className="admin-avatar">{text(row.name || row.slug || "M").charAt(0).toUpperCase()}</span>}<div><strong>{text(row.name || "Chưa có tên")}</strong><small>{text(row.slug)}</small></div></div>; }
function UserSourceCell({ row }: { row: Record<string, unknown> }) { return <div className="admin-user-source"><code className="admin-id">{text(row.user_id)}</code><small>{text(row.api_source || "nguonC")}</small></div>; }
function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) { return <article className="admin-stat-card"><span>{icon}</span><small>{label}</small><strong>{value}</strong></article>; }
function SparkleIcon() { return <CheckCircle size={19} weight="duotone" />; }
function AdminNotice({ notice, error }: { notice: string; error: string }) { return <>{notice ? <div className="admin-alert admin-alert--success"><CheckCircle size={17} /><span>{notice}</span></div> : null}{error ? <div className="admin-alert admin-alert--error"><WarningCircle size={17} /><span>{error}</span></div> : null}</>; }
function LoadingRow({ colSpan, label }: { colSpan: number; label: string }) { return <tr><td colSpan={colSpan}><div className="admin-state admin-state--row"><SpinnerGap className="spin" size={22} /> {label}</div></td></tr>; }
function EmptyRow({ colSpan, label }: { colSpan: number; label: string }) { return <tr><td colSpan={colSpan}><div className="admin-state admin-state--row"><WarningCircle size={20} /> {label}</div></td></tr>; }
function Pagination({ page, totalPages, loading, onPrevious, onNext }: { page: number; totalPages: number; loading: boolean; onPrevious: () => void; onNext: () => void }) { return <div className="admin-pagination"><span>Trang {page} / {totalPages}</span><div><button type="button" disabled={loading || page <= 1} onClick={onPrevious}><CaretLeft size={15} /> Trước</button><button type="button" disabled={loading || page >= totalPages} onClick={onNext}>Sau <CaretRight size={15} /></button></div></div>; }

function defaultHistoryForm(): HistoryForm { return { name: "", episode_name: "Full", progress_seconds: "0", total_seconds: "0", watched_at: "" }; }
function historyIdentity(row: Record<string, unknown>): HistoryIdentity { return { user_id: text(row.user_id), api_source: text(row.api_source || "nguonC"), slug: text(row.slug), episode_name: text(row.episode_name || "Full") }; }
function historyKey(row: Record<string, unknown>) { const identity = historyIdentity(row); return `${identity.user_id}:${identity.api_source}:${identity.slug}:${identity.episode_name}`; }
function text(value: unknown) { return String(value ?? "").trim(); }
function formatSeconds(value: unknown) { const seconds = Number(value || 0); if (!Number.isFinite(seconds) || seconds <= 0) return "0:00"; return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`; }
function formatDate(value: string | null | undefined) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(date); }
function toDateTimeLocal(value: string) { if (!value) return ""; const date = new Date(value); if (Number.isNaN(date.getTime())) return ""; const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return local.toISOString().slice(0, 16); }
function formatAdminError(error: unknown) { const message = error instanceof AdminFunctionError || error instanceof Error ? error.message : String(error || "Có lỗi không rõ"); if (message.toLowerCase().includes("không có quyền admin")) return "Tài khoản chưa có quyền admin. Hãy thêm email vào ADMIN_EMAILS hoặc app_metadata.role = admin."; return message; }
