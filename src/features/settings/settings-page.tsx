"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle, Gear, SpinnerGap } from "@phosphor-icons/react";
import { apiSources, type ApiSource } from "@/sources/types";
import { getDefaultAppSettings, readAppSettings, saveAppSettings, type AppSettings, type PreferredQuality } from "@/services/settings/settings-storage";

const sourceLabels: Record<ApiSource, string> = { nguonc: "NguonC", ophim: "OPhim", kkphim: "KKPhim" };
const qualityLabels: Record<PreferredQuality, string> = { auto: "Tự động", "4k": "4K ưu tiên", fullhd: "Full HD ưu tiên", hd: "HD ưu tiên" };

export function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(() => getDefaultAppSettings());
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSettings(readAppSettings());
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function update<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setSaved(false);
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveAppSettings(settings);
    setSaved(true);
  }

  if (!loaded) return <main className="settings-page page-container"><div className="settings-state"><SpinnerGap className="spin" size={26} /><span>Đang đọc cài đặt trên thiết bị...</span></div></main>;

  return <main className="settings-page page-container">
    <div className="settings-header"><div><Link href="/" className="detail-back"><ArrowLeft size={16} weight="bold" /> Về trang chủ</Link><p className="eyebrow">Cài đặt cá nhân</p><h1>Chỉnh cách HomeFlix hoạt động.</h1><p>Các lựa chọn này lưu trên thiết bị hiện tại và áp dụng khi đổi nguồn hoặc mở player.</p></div><div className="settings-header__icon"><Gear size={30} /></div></div>
    <form className="settings-form" onSubmit={submit}>
      <SettingsGroup title="Nguồn phim">
        <label className="settings-select-row"><span><strong>Nguồn mặc định</strong><small>Được chọn trước khi mở Khám phá hoặc Tìm kiếm.</small></span><select value={settings.defaultSource} onChange={(event) => update("defaultSource", event.target.value as ApiSource)}>{apiSources.map((source) => <option value={source} key={source}>{sourceLabels[source]}</option>)}</select></label>
        <label className="settings-select-row"><span><strong>Chất lượng ưu tiên</strong><small>Player vẫn dùng stream tốt nhất mà source trả về.</small></span><select value={settings.preferredQuality} onChange={(event) => update("preferredQuality", event.target.value as PreferredQuality)}>{Object.entries(qualityLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
      </SettingsGroup>
      <SettingsGroup title="Phát phim">
        <ToggleRow title="Tự phát tập tiếp theo" description="Khi tập hiện tại kết thúc, player tự chuyển tập kế." value={settings.autoPlayNextEpisode} onChange={(value) => update("autoPlayNextEpisode", value)} />
        <ToggleRow title="Hỏi trước khi xem tiếp" description="Tắt để player tự resume từ vị trí đã lưu." value={settings.askBeforeResume} onChange={(value) => update("askBeforeResume", value)} />
        <ToggleRow title="Giữ màn hình sáng khi xem" description="Áp dụng khi trình duyệt hỗ trợ Screen Wake Lock." value={settings.keepScreenAwake} onChange={(value) => update("keepScreenAwake", value)} />
      </SettingsGroup>
      <SettingsGroup title="Giao diện">
        <ToggleRow title="Làm mờ thanh tab dưới" description="Giữ hiệu ứng kính mờ trên giao diện mobile." value={settings.blurBottomNavigation} onChange={(value) => update("blurBottomNavigation", value)} />
        <ToggleRow title="Giảm chuyển động" description="Giảm animation và transition để dễ tập trung hơn." value={settings.reducedMotion} onChange={(value) => update("reducedMotion", value)} />
        <ToggleRow title="Thẻ phim gọn" description="Thu nhỏ khoảng cách và kích thước rail poster." value={settings.compactMovieCards} onChange={(value) => update("compactMovieCards", value)} />
      </SettingsGroup>
      <div className="settings-actions"><button className="hf-button hf-button--primary" type="submit"><CheckCircle size={17} /> Lưu cài đặt</button>{saved ? <span className="settings-saved" role="status" aria-live="polite"><CheckCircle size={16} /> Đã lưu trên thiết bị này</span> : null}</div>
    </form>
  </main>;
}

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="settings-group"><p className="eyebrow">{title}</p><div className="settings-card">{children}</div></section>;
}

function ToggleRow({ title, description, value, onChange }: { title: string; description: string; value: boolean; onChange: (value: boolean) => void }) {
  return <div className="settings-toggle-row"><span><strong>{title}</strong><small>{description}</small></span><button type="button" role="switch" aria-checked={value} className={value ? "settings-toggle settings-toggle--on" : "settings-toggle"} onClick={() => onChange(!value)}><span /></button></div>;
}
