"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle, FloppyDisk, ImageSquare, SpinnerGap, UserCircle, WarningCircle } from "@phosphor-icons/react";
import { useAuthUser } from "@/features/auth/use-auth-user";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function ProfileEditForm() {
  const { user, loading: authLoading } = useAuthUser();
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarPreviewFailedUrl, setAvatarPreviewFailedUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      setDisplayName(user.displayName === "Người dùng" ? "" : user.displayName);
      setAvatarUrl(user.avatarUrl);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user]);

  const initials = useMemo(() => (displayName || user?.email || "U").trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join(""), [displayName, user?.email]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (!isSupabaseConfigured()) {
      setMessage({ type: "error", text: "Supabase chưa được cấu hình cho web." });
      return;
    }
    if (displayName.trim().length < 2) {
      setMessage({ type: "error", text: "Tên hiển thị cần ít nhất 2 ký tự." });
      return;
    }
    if (avatarUrl && !isValidAvatarUrl(avatarUrl)) {
      setMessage({ type: "error", text: "Avatar URL cần là đường dẫn http hoặc https hợp lệ." });
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client) {
      setMessage({ type: "error", text: "Không thể kết nối Supabase. Hãy tải lại trang và thử lại." });
      return;
    }
    setSaving(true);
    try {
      const { error } = await client.auth.updateUser({ data: { display_name: displayName.trim(), avatar_url: avatarUrl.trim() } });
      if (error) throw error;
      setMessage({ type: "success", text: "Đã cập nhật hồ sơ. Tên mới sẽ xuất hiện ngay trên header." });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Không thể cập nhật hồ sơ." });
    } finally {
      setSaving(false);
    }
  }

  if (authLoading) return <div className="hf-profile-edit-state"><SpinnerGap size={25} className="spin" /><span>Đang kiểm tra phiên đăng nhập...</span></div>;
  if (!user) return <div className="hf-profile-edit-state"><WarningCircle size={25} /><strong>Bạn cần đăng nhập để sửa hồ sơ.</strong><Link href="/login?next=%2Fprofile%2Fedit" className="hf-button hf-button--primary">Đăng nhập</Link></div>;

  return <section className="hf-profile-edit" aria-labelledby="profile-edit-title">
    <div className="hf-profile-edit__heading"><Link href="/profile" className="hf-profile-edit__back"><ArrowLeft size={16} weight="bold" /> Hồ sơ</Link><p className="hf-profile-kicker"><span className="hf-profile-kicker__dot" aria-hidden="true" /> Tài khoản HomeFlix</p><h1 id="profile-edit-title">Làm cho hồ sơ này là của bạn.</h1><p>Tên và avatar được đồng bộ qua Supabase để trải nghiệm trên web và app luôn thống nhất.</p><div className="hf-profile-edit__tip"><span><UserCircle size={18} /></span><div><strong>Chỉ thay đổi cách bạn xuất hiện</strong><small>Email đăng nhập và dữ liệu xem vẫn được giữ nguyên.</small></div></div></div>
    <form className="hf-profile-edit__form" onSubmit={submit} aria-busy={saving}>
      <header className="hf-profile-edit__form-heading"><div><p className="hf-profile-kicker">Identity card</p><h2>Thông tin hiển thị</h2></div><span>SUPABASE SYNC</span></header>
      <div className="hf-profile-edit__preview">
        <div className="hf-profile-edit__avatar" role="img" aria-label={avatarUrl && avatarPreviewFailedUrl !== avatarUrl ? "Xem trước avatar" : "Avatar mặc định"}>
          {avatarUrl && avatarPreviewFailedUrl !== avatarUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatarUrl} alt="" aria-hidden="true" onError={() => setAvatarPreviewFailedUrl(avatarUrl)} />
            </>
          ) : initials || <UserCircle size={31} />}
        </div>
        <div><span className="hf-profile-edit__preview-label">Xem trước trên HomeFlix</span><strong>{displayName.trim() || "Tên hiển thị"}</strong><small>{user.email}</small></div>
      </div>
      {message ? <div className={message.type === "error" ? "hf-profile-edit__notice hf-profile-edit__notice--error" : "hf-profile-edit__notice hf-profile-edit__notice--success"} role={message.type === "error" ? "alert" : "status"} aria-live="polite">{message.type === "error" ? <WarningCircle size={18} /> : <CheckCircle size={18} />}<span>{message.text}</span></div> : null}
      <div className="hf-profile-edit__field-grid">
        <label className="hf-profile-edit__field" htmlFor="profile-display-name"><span>Tên hiển thị</span><div><UserCircle size={18} aria-hidden="true" /><input id="profile-display-name" name="displayName" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} maxLength={60} autoComplete="name" placeholder="Tên của bạn" aria-describedby="profile-display-name-help" required /></div><small id="profile-display-name-help" className="hf-profile-edit__helper">Tối thiểu 2 ký tự, tối đa 60 ký tự.</small></label>
        <label className="hf-profile-edit__field" htmlFor="profile-avatar-url"><span>Ảnh đại diện <small>(không bắt buộc)</small></span><div><ImageSquare size={18} aria-hidden="true" /><input id="profile-avatar-url" name="avatarUrl" type="url" value={avatarUrl} onChange={(event) => setAvatarUrl(event.target.value)} placeholder="https://..." autoComplete="url" aria-describedby="profile-avatar-help" /></div><small id="profile-avatar-help" className="hf-profile-edit__helper">Dùng một URL ảnh công khai, định dạng JPG, PNG hoặc WebP.</small></label>
      </div>
      <div className="hf-profile-edit__account"><span className="hf-profile-edit__account-icon"><CheckCircle size={17} /></span><div><span>Email đăng nhập</span><strong>{user.email}</strong><small>{user.emailConfirmedAt ? "Email đã được xác nhận." : "Email chưa được xác nhận. Hãy kiểm tra hộp thư."}</small></div></div>
      <div className="hf-profile-edit__actions"><span className="hf-profile-edit__action-copy">Thay đổi sẽ cập nhật ngay sau khi lưu.</span><div><Link href="/profile" className="hf-button hf-button--quiet">Hủy</Link><button type="submit" className="hf-button hf-button--primary" disabled={saving}>{saving ? <SpinnerGap size={16} className="spin" /> : <FloppyDisk size={16} />} {saving ? "Đang lưu..." : "Lưu thay đổi"}</button></div></div>
    </form>
  </section>;
}

function isValidAvatarUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
