# HomeFlix Web Redesign & App Parity Plan

> Cập nhật: 2026-08-07  
> Trạng thái: Đã audit code web, app Flutter, `services`, Supabase và giao diện desktop/mobile  
> Mục tiêu: Hoàn thiện web xem phim ngang chức năng cốt lõi với app, đồng thời thiết kế lại toàn bộ public UI theo hướng cinematic, sạch, rộng và dễ dùng.

## 1. Executive summary

Plan mới gồm 11 phase, ưu tiên web xem phim/player và giữ admin tương thích để deploy web thay cả admin app cũ.

- Thời lượng core dự kiến: **24 đến 30 ngày làm việc tập trung**.
- Download/PWA thử nghiệm: thêm **4 đến 6 ngày**.
- Ba nguồn bắt buộc: **NguonC, OPhim, KKPhim**.
- Supabase dùng chung hoàn toàn với app.
- Player chỉ dùng direct HLS/MP4 đã resolve phía server, không render source embed.

## 2. Quyết định sản phẩm đã chốt

1. Web không cần giống giao diện mobile, nhưng phải đạt parity về luồng sử dụng và dữ liệu.
2. Thiết kế theo hướng dark cinematic, sạch, rộng, tham khảo nhịp nội dung của RoPhim nhưng không sao chép nhận diện.
3. Player chỉ phát direct HLS/MP4 được giải quyết phía server. Không render iframe, WebView hoặc player của source embed.
4. Supabase dùng chung với app cho auth, favorites, watch history, error logs và TV session.
5. IPTV thuộc core parity; download phim trên web không nằm trong phạm vi sản phẩm.

## 3. Audit hiện trạng

`src/app/globals.css` hiện có **2.189 dòng** và nhiều lớp chỉnh sửa giao diện nối tiếp nhau. Đây là nguyên nhân chính khiến font, kích thước, responsive và visual hierarchy khó kiểm soát.

| Khu vực | Hiện trạng web | Khoảng trống cần xử lý | Ưu tiên |
|---|---|---|---|
| Trang chủ | Có hero, shortcut, rail, xem tiếp | Hero mất cân bằng, card nhỏ, chữ phụ nhỏ, dữ liệu chưa phong phú như app | P0 |
| Khám phá | Có source, filter cơ bản, phân trang | Filter chưa khớp từng source, chưa giữ scroll, UX filter chưa tốt | P0 |
| Tìm kiếm | Có tìm theo source | Chưa có history, debounce, load more, suggestion | P0 |
| Chi tiết phim | Có metadata, tập phim, yêu thích | Layout nặng dạng card, episode thiếu progress/trạng thái, ảnh chưa ổn định | P0 |
| Player | Direct HLS hoạt động, có custom controls cơ bản | Thiếu quality, speed, audio, subtitle, PiP, next/previous, stats và retry policy | P0 |
| History | Có local và Supabase | Chưa có delete/clear tốt, queue offline, tombstone, metadata refresh | P0 |
| Favorites | Có local và Supabase | Đồng bộ rời rạc, chưa giải quyết conflict và lỗi mạng | P0 |
| Auth | Có login, register, reset password | Thiếu profile edit hoàn chỉnh, avatar và trạng thái xác nhận email rõ ràng | P1 |
| Settings | Có phần lớn preference | Preferred quality chưa điều khiển player, chưa sync giữa thiết bị | P1 |
| Error reporting | App/Supabase đọc được error log | Web chưa tự report lỗi như `AppErrorReporter` của app | P1 |
| IPTV | Chưa có | Thiếu playlist, channel group, search, live player, header/DRM | P1 |
| Download | Không triển khai | Native download của app phụ thuộc filesystem/background service, không port sang web | Out of scope |
| QR TV auth | Chưa có | Thiếu trang xác nhận session và màn hình QR khi dùng web trên TV | P2 |

## 4. Phạm vi parity

### 4.1 Phải hoàn thành trước release

- Ba nguồn NguonC, OPhim và KKPhim cho home, explore, search, detail và player.
- History, favorites, resume và đồng bộ Supabase dùng chung với app.
- Player HLS custom hoàn chỉnh, tự ẩn control, quality, speed, tracks, PiP và next episode.
- Auth, profile edit, settings và guest migration.
- IPTV HLS cơ bản và hệ thống báo lỗi.

### 4.2 Chuyển đổi theo khả năng browser

| Chức năng app | Phiên bản web |
|---|---|
| Media3/ExoPlayer | `hls.js`, native Safari HLS và HTML video |
| M3U8 proxy local | Next.js stream proxy chạy server-side |
| Native image cache | Next image proxy, cache HTTP và fallback ảnh |
| SQLite/download manager | Không port download media; Service Worker chỉ phục vụ app shell/PWA |
| Android WakeLock | Screen Wake Lock API, bỏ qua an toàn nếu browser không hỗ trợ |
| TV D-pad | Keyboard/focus navigation tại breakpoint TV |
| QR login trên TV | `/tv/login` hiển thị QR và `/tv/activate` xác nhận session |

### 4.3 Không port trực tiếp

- Native decoder selection và software decoder fallback của Media3.
- Android filesystem, native downloader và background service.
- Native image-memory cache controls.
- App navigation dành riêng cho Android back stack.
- Mọi UI iframe/embed của nguồn phim.

## 5. Design direction

### 5.1 Design dials

| Dial | Giá trị | Ý nghĩa |
|---|---:|---|
| Design variance | 6/10 | Có cá tính điện ảnh nhưng vẫn dễ dùng hàng ngày |
| Motion intensity | 5/10 | Transition 180 đến 300ms, hero crossfade nhẹ |
| Visual density | 5/10 | Nhiều nội dung nhưng không nhồi chữ |

### 5.2 Visual tokens

| Hạng mục | Quy chuẩn |
|---|---|
| Font | `Be Vietnam Pro` cho toàn bộ UI và nội dung (hỗ trợ dấu tiếng Việt tốt, không cần font phụ) |
| Font weight | 400 body, 500 UI/label, 600 card title/section title, 700 hero/detail title — chi tiết xem 5.4 |
| Nền | `#08090b` |
| Surface | `#111318` |
| Elevated surface | `#171a20` |
| Border/divider | `#23262e` — input border, divider, outline card khi không dùng shadow |
| Accent | `#f04455` |
| Accent hover / active | `#ff5b6b` / `#d6394a` — cho button, link và toggle chính |
| Primary text | `#f6f7f8` |
| Secondary text | `#a7abb3` |
| Muted text | `#828894` *(đổi từ `#737985`, xem ghi chú contrast bên dưới)* |
| Success | `#2fb872` — sync thành công, xác nhận |
| Warning | `#e6a53a` — session sắp hết hạn, cảnh báo dung lượng |
| Danger/Error | `#ef4444` — lỗi form, lỗi stream, dùng chung với mã lỗi ở mục 23 |
| Live/IPTV indicator | Chấm tròn pulse nhẹ dùng accent `#f04455`, giữ hình dạng khác CTA để không gây nhầm lẫn |
| Backdrop scrim dọc | `linear-gradient(180deg, rgba(8,9,11,0) 0%, rgba(8,9,11,.55) 55%, #08090b 92%)` — đáy backdrop, đảm bảo rail/nội dung bên dưới đọc được |
| Backdrop scrim ngang (hero) | `linear-gradient(90deg, #08090b 5%, rgba(8,9,11,.75) 35%, rgba(8,9,11,0) 70%)` — chỉ phía có title/action, giữ ảnh phía đối diện rõ nét |
| Focus ring | 2px `#f04455`, offset 2px, dùng `:focus-visible`, không thay bằng box-shadow mờ |
| Shadow elevated | `0 8px 24px rgba(0,0,0,.45)` — dialog, drawer, popover, dropdown |
| Shadow card hover | `0 4px 16px rgba(0,0,0,.35)` — card nổi lên khi hover/focus trên rail |
| Spacing scale | 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64px — dùng nhất quán cho padding, gap, margin |
| Z-index | player controls 20, player menu 30, header 40, drawer/dialog 50, toast 60 |
| Container | Tối đa 1.600px |
| Desktop gutter | 56px |
| Tablet gutter | 28px |
| Mobile gutter | 16px |
| Header | 76px desktop khi ở đầu trang, co còn 64px sau khi cuộn (xem 5.3 mục 2); 64px mobile cố định |
| Body text | 16px desktop, 15px mobile, line-height tối thiểu 1.6 |
| Movie card | 190 đến 230px desktop, 128 đến 150px mobile, ratio 2:3 |
| Touch target | Tối thiểu 44x44px |
| Radius | Button 10px, card 14px, surface lớn 18px, badge/pill 999px (full round) |

> **Ghi chú kiểm tra contrast (WCAG):** đã tính lại toàn bộ cặp màu chữ/nền theo công thức luminance chuẩn. `muted_text` cũ (`#737985`) đạt AA trên nền `background` (4,56:1) nhưng **fail AA-normal** trên `surface` (4,25:1) và `elevated surface` (3,99:1) — hai nền dùng nhiều cho metadata dưới poster card. Đã đổi sang `#828894`, đạt tối thiểu 4,89:1 trên mọi nền trong hệ thống (elevated 4,89:1, surface 5,22:1, background 5,60:1), qua chuẩn AA cho text thường ở mọi vị trí. `accent` trên cả ba nền đều đạt AA (5,01 đến 5,37:1) nên giữ nguyên.

### 5.3 Layout rules

1. Trang chủ dùng backdrop full-width, nội dung hero tối đa hai dòng, bỏ poster nổi gây chia đôi bố cục.
2. Header trong suốt và đè lên hero khi ở đầu trang chủ; chuyển sang nền `surface` có backdrop-blur sau khi cuộn qua khoảng một viewport hero. Áp dụng logic tương tự cho header trang detail.
3. Rail phim dùng số card cố định theo breakpoint thay vì mô tả chung chung:

   | Breakpoint | Số card hiển thị | Ghi chú |
   |---|---:|---|
   | 390px (mobile) | 2,4 | Card thứ 3 lộ một phần để gợi ý vuốt tiếp |
   | 768px (tablet) | 3,5 | |
   | 1280px | 5 | |
   | 1600px | 6 | |
   | 1920px trở lên | 7 | |

4. Detail dùng backdrop full-bleed, poster và metadata nằm trực tiếp trên nền, không bọc giant card; dùng scrim gradient ở mục 5.2 để đảm bảo đọc được.
5. Player ưu tiên diện tích video; danh sách tập là drawer/sidebar thu gọn được.
6. Mobile hero giới hạn khoảng 72svh, không để khoảng trống lớn dưới action; tôn trọng `safe-area-inset` cho bottom navigation và player toàn màn hình trên iOS.
7. Empty, loading và error state dùng chung một bố cục (minh hoạ nhỏ, tiêu đề, dòng phụ, action retry nếu có) trên toàn site thay vì để từng trang tự thiết kế riêng.

### 5.4 Typography scale

| Thành phần | Desktop | Mobile | Weight | Letter-spacing | Line-height |
|---|---:|---:|---:|---:|---:|
| Hero title | 56 đến 80px | 38 đến 54px | 700 | -0,02em | 1,05 |
| Detail title | 48 đến 72px | 34 đến 48px | 700 | -0,02em | 1,08 |
| Section title | 28 đến 34px | 22 đến 26px | 600 | -0,01em | 1,2 |
| Card title | 15 đến 16px | 14 đến 15px | 600 | 0 | 1,3 |
| Body | 16 đến 18px | 15 đến 16px | 400 | 0 | 1,6 |
| Metadata | 13 đến 14px | 12 đến 13px | 500 | 0,01em | 1,4 |
| Player controls | 14px, icon 20 đến 24px | 13px, icon 22 đến 26px | 500 | 0 | 1 |

Số đếm thời gian trên player (timeline, duration) dùng `font-variant-numeric: tabular-nums` để chữ số không bị giật độ rộng khi tăng theo thời gian.

### 5.5 Motion and accessibility

- Easing chuẩn: `cubic-bezier(0.2, 0, 0, 1)` cho enter, `cubic-bezier(0.4, 0, 1, 1)` cho exit; không dùng easing mặc định linear/ease của trình duyệt.
- Hover card dùng scale tối đa 1.025 và tăng contrast, không zoom mạnh.
- Drawer/popover dùng opacity và translate ngắn (8 đến 12px), không dùng spring quá đà.
- Skeleton loading dùng shimmer ngang chu kỳ 1,4 giây, chuyển màu từ `surface` sang `elevated surface`, lặp tới khi có dữ liệu thật.
- `prefers-reduced-motion` tắt transform, hero transition và shimmer (skeleton chuyển sang pulse opacity nhẹ thay vì shimmer).
- Focus ring luôn hiển thị khi dùng keyboard, dùng đúng token ở mục 5.2 (2px accent, offset 2px).
- Contrast text và control đạt WCAG AA trên mọi nền, đã kiểm tra lại toàn bộ token màu ở 5.2.

### 5.6 Tín hiệu nhận diện

Hướng nền tối, accent đỏ-hồng là ngôn ngữ chung của cả thể loại xem phim, nên cần một tín hiệu thị giác riêng để không lẫn với RoPhim hay các site cùng dạng, đúng tinh thần "tham khảo nhịp nội dung nhưng không sao chép nhận diện" ở mục 2.

**Khung góc phim** — tín hiệu chính, lấy vernacular từ khung ngắm máy quay/bàn dựng phim: bốn dấu góc hình chữ L, chỉ xuất hiện ở các điểm tương tác chính thay vì trang trí toàn trang:

- Card nổi bật khi hover/focus trên rail.
- Viền backdrop hero sau khi ảnh load xong, fade nhẹ theo motion dial ở 5.1.
- Viền khung video khi control đang hiện.
- Command palette tìm kiếm khi mở.

Spec: 4 nhánh chữ L dài 18 đến 20px, stroke 1,5px, màu `accent` alpha 0,55 ở trạng thái tĩnh và alpha 1 khi hover/focus/active; fade-in 150ms theo easing enter ở 5.5; ẩn hoàn toàn, không animate, khi `prefers-reduced-motion`. Không dùng cho button nhỏ, badge hay text để giữ vai trò tín hiệu thay vì trở thành noise thị giác.

**Badge/pill system**

| Loại | Nền | Viền | Chữ | Dùng cho |
|---|---|---|---|---|
| Quality | `rgba(240,68,85,.12)` | `rgba(240,68,85,.35)` | accent | 4K, FHD, HD |
| Ngôn ngữ | `rgba(255,255,255,.08)` | `#23262e` | secondary text | Vietsub, Thuyết minh, Lồng tiếng |
| Tập mới | accent solid `#f04455` | none | `#08090b` | New episode, tập vừa cập nhật |
| Live/IPTV | `#c22b2b` solid, dot pulse `#f04455` | none | `#f6f7f8` | Đang phát trực tiếp |

Padding 4px 10px, font theo hàng Metadata ở 5.4, radius theo token badge/pill (999px) ở 5.2.

> **Ghi chú contrast:** badge Live ban đầu định dùng nền `#ef4444` (token Danger/Error) với chữ trắng nhưng chỉ đạt 3,51:1 — fail AA-normal ở cỡ chữ badge (12 đến 13px, cần 4,5:1). Đã tách riêng: `#ef4444` giữ nguyên khi dùng làm text/icon lỗi trên nền tối (đạt 4,63 đến 5,29:1 tuỳ nền), còn khi dùng làm **nền solid với chữ sáng** (badge, banner) thì đổi sang bản đậm hơn `#c22b2b`, đạt 5,33:1.

## 6. Information architecture

| Route | Mục đích | Trạng thái |
|---|---|---|
| `/` | Home theo source mặc định | Refactor |
| `/explore` | Filter, sort và browse | Refactor |
| `/search` | Search và search history | Refactor |
| `/movie/[source]/[slug]` | Detail và episodes | Refactor |
| `/watch/[source]/[slug]` | Player direct stream | Refactor lớn |
| `/login` | Đăng nhập | Polish |
| `/register` | Đăng ký | Polish |
| `/forgot-password` | Khôi phục mật khẩu | Polish |
| `/auth/callback` | Email/recovery callback | Harden |
| `/profile` | Tổng quan tài khoản | Refactor |
| `/profile/edit` | Sửa tên và avatar | Tạo mới |
| `/settings` | Cài đặt app/player | Refactor |
| `/iptv` | Danh sách playlist IPTV | Tạo mới |
| `/iptv/[playlistId]` | Channel groups và search | Tạo mới |
| `/watch/iptv/[playlistId]` | IPTV live player | Tạo mới |
| `/tv/login` | QR login cho TV web | P2 |
| `/tv/activate` | Xác nhận TV session | P2 |
| `/admin/*` | Quản trị Supabase | Giữ route, không link từ public UI |

## 7. Kiến trúc thư mục mục tiêu

```text
src/
├── app/
│   ├── api/streams/
│   ├── explore/
│   ├── movie/[source]/[slug]/
│   ├── watch/[source]/[slug]/
│   ├── profile/edit/
│   ├── iptv/
│   └── tv/
├── components/
│   ├── ui/
│   ├── layout/
│   ├── movie/
│   └── feedback/
├── features/
│   ├── catalog/
│   ├── player/
│   ├── history/
│   ├── favorites/
│   ├── profile/
│   ├── iptv/
│   └── sync/
├── services/
│   ├── sources/
│   ├── stream/
│   ├── supabase/
│   ├── storage/
│   └── telemetry/
└── styles/
    ├── tokens.css
    ├── base.css
    ├── utilities.css
    └── feature CSS modules
```

`src/app/globals.css` sau refactor chỉ giữ reset, font, token import và style toàn cục thật sự cần thiết.

## 8. Dependency policy

### 8.1 Giữ lại

- Next.js App Router.
- React 19.
- Supabase SSR/browser clients.
- `hls.js`.
- Phosphor Icons.

### 8.2 Chỉ thêm khi cần

| Package | Mục đích | Phase |
|---|---|---|
| `@tanstack/react-query` | Cache, cancellation và infinite query cho catalog | 3 |
| `zod` | Validate API boundary, Supabase payload và IPTV metadata | 0/9 |
| `idb-keyval` hoặc wrapper native | Pending sync queue và IPTV storage | 8/9 |
| `shaka-player` | DASH/DRM IPTV khi capability test yêu cầu | 9 |
| `vitest` | Unit và contract tests | 0 |
| `@testing-library/react` | Component tests | 1 |
| `@playwright/test` | E2E và responsive regression | 10 |
| `axe-core` | Accessibility assertions | 10 |

Không thêm animation library nếu CSS transition và Web Animations API đã đủ.

## 9. Roadmap tổng quát

| Phase | Nội dung | Thời lượng |
|---|---|---:|
| 0 | Khóa contract, baseline và test matrix | 1 ngày |
| 1 | Design foundation và site shell | 2 đến 3 ngày |
| 2 | Trang chủ, card và content rails | 2 ngày |
| 3 | Explore, search và source navigation | 2 đến 3 ngày |
| 4 | Movie detail và episode UX | 2 ngày |
| 5 | Stream resolution và HLS engine | 3 ngày |
| 6 | Player controls và playback UX | 3 ngày |
| 7 | Auth và profile | 1 đến 2 ngày |
| 8 | History, favorites và sync | 2 đến 3 ngày |
| 9 | Settings, IPTV và telemetry | 3 đến 4 ngày |
| 10 | SEO, performance, E2E và release | 3 ngày |
| P2 | Download/PWA thử nghiệm | 4 đến 6 ngày |

## 10. Phase 0: Baseline, contract và safety net

### Công việc

1. Ghi lại đầy đủ route, query parameter, source mapper và schema Supabase đang dùng.
2. Tạo fixture API đã ẩn dữ liệu nhạy cảm cho NguonC, OPhim và KKPhim.
3. Viết test cho mapper, stream extractor và HLS playlist rewrite trước khi refactor.
4. Chốt identity dùng chung: favorite theo `user + source + slug`, history thêm `episode`.
5. Chuyển plan này thành checklist trạng thái theo từng phase.

### Module chịu tác động

- `src/sources/**`
- `src/lib/stream-extractor.ts`
- `src/app/api/proxy/hls/route.ts`
- `src/services/supabase/data-service.ts`
- `services/**` và app Flutter làm reference contract

### Nghiệm thu

- `npm run typecheck` chạy sạch.
- `npm run lint` chạy sạch.
- `npm run build` chạy sạch.
- Fixture của cả ba source map được movie list, detail và episodes.
- HLS rewrite test được relative URL, variant, segment, key và subtitle.

## 11. Phase 1: Design foundation và site shell

### Công việc

1. Tách token, reset, typography và responsive utilities khỏi `globals.css`.
2. Tạo `Button`, `IconButton`, `Dialog`, `Drawer`, `Popover`, `Skeleton`, `EmptyState`, `Toast`, `Badge` và `Tooltip`.
3. Refactor `site-header.tsx` thành desktop header, mobile header và bottom navigation riêng.
4. Làm lại source selector, search command và menu thể loại/quốc gia với focus trap.
5. Chuẩn hóa spacing, radius, shadow và state hover/focus/disabled.
6. Dựng component `CornerFrame` dùng chung cho tín hiệu nhận diện ở mục 5.6, áp cho hero, card nổi bật và khung player.

### Component mục tiêu

```text
src/components/ui/button.tsx
src/components/ui/icon-button.tsx
src/components/ui/dialog.tsx
src/components/ui/drawer.tsx
src/components/ui/popover.tsx
src/components/ui/skeleton.tsx
src/components/ui/badge.tsx
src/components/ui/tooltip.tsx
src/components/ui/progress-bar.tsx
src/components/ui/corner-frame.tsx
src/components/feedback/empty-state.tsx
src/components/feedback/error-state.tsx
src/components/layout/site-header.tsx
src/components/layout/mobile-navigation.tsx
```

### Nghiệm thu

- Không còn style override kiểu `scale pass` hoặc `readable type pass`.
- Desktop, tablet và mobile dùng cùng token.
- Không có chữ chức năng dưới 12px.
- Tất cả control có touch target tối thiểu 44px.
- Header dùng được hoàn toàn bằng keyboard.

## 12. Phase 2: Trang chủ

### Công việc

1. Refactor home thành hero, continue watching, ranking và các rail theo source.
2. Hero lấy backdrop tốt nhất, giới hạn title hai dòng và có đủ action; áp scrim và `CornerFrame` theo 5.2/5.6 sau khi ảnh load xong.
3. Movie card hỗ trợ quality, language, current episode, progress và favorite state, dùng `Badge` cho quality/ngôn ngữ/tập mới và `ProgressBar` cho continue watching theo 5.6.
4. Rail có scroll snap, arrow control, skeleton, empty state và retry riêng.
5. Cache dữ liệu theo source; một rail lỗi không làm hỏng toàn trang.

### Cấu trúc home mục tiêu

| Section | Dữ liệu | Hành vi |
|---|---|---|
| Hero | Featured movie của source | Xem ngay, chi tiết, yêu thích |
| Continue watching | Local + Supabase history | Resume đúng tập và thời gian |
| Top ranking | Latest/trending approximation | Rank 1 đến 10 |
| Phim mới | New movies | Rail ngang |
| Phim bộ | Category series | Rail ngang |
| Phim lẻ | Category single | Rail ngang |
| Hoạt hình | Category animation | Rail ngang |

### Nghiệm thu

- Hero nằm gọn trong viewport đầu.
- Card đủ lớn tại 1280px.
- Không có layout shift khi ảnh tải.
- Rail hoạt động bằng mouse, touch và keyboard.
- Source đổi thì toàn bộ home đổi đồng nhất.

## 13. Phase 3: Explore, search và source navigation

### Công việc

1. Tách `source-browser.tsx` thành query state, filter bar, movie grid và pagination.
2. Port đúng filter riêng từ app: format, genre, country, year và sort của từng source.
3. Đồng bộ filter vào URL để back/forward, reload và chia sẻ link giữ nguyên trạng thái.
4. Search có debounce 300ms, history tối đa 12 từ khóa và quản lý từng mục.
5. Giữ scroll position khi mở detail rồi quay lại; hỗ trợ load more và pagination.

### State URL chuẩn

```text
/explore?source=ophim&type=series&category=hanh-dong&country=han-quoc&year=2026&sort=year&page=2
/search?source=kkphim&q=conan&page=1
```

### Grid columns

| Breakpoint | Số cột |
|---|---:|
| 390px (mobile) | 2 |
| 768px (tablet) | 3 |
| 1024px | 4 |
| 1280px | 5 |
| 1600px trở lên | 6 |

Gutter và max-width dùng chung token ở 5.2; card trong grid giữ cùng kích thước và tỉ lệ với card ở rail trang chủ để nhất quán thị giác.

### Nghiệm thu

- Đổi source không giữ filter không hợp lệ.
- Request cũ bị abort khi filter thay đổi nhanh.
- URL phản ánh đầy đủ state hiện tại.
- Empty, loading và error state đồng nhất.
- Back từ detail khôi phục scroll gần đúng vị trí trước đó.

## 14. Phase 4: Movie detail và episode UX

### Công việc

1. Viết lại layout full-bleed, bỏ giant bordered card.
2. Chuẩn hóa fallback ảnh OPhim/KKPhim qua server image proxy.
3. Hiển thị đầy đủ diễn viên, đạo diễn, thể loại, quốc gia, năm, thời lượng và số tập.
4. Episode grid có server tabs, tìm tập, progress, tập đang xem và xem tiếp; dùng `Badge` tập mới khi có cập nhật theo 5.6.
5. Favorite và resume hoạt động cho guest lẫn tài khoản đăng nhập.

### Detail layout

| Khu vực | Nội dung |
|---|---|
| Hero | Backdrop, poster, title, metadata và primary actions |
| Story | Description có collapse/expand khi dài |
| Credits | Actor, director, genre và country |
| Episodes | Server tabs, search, progress và selected state |
| Related | Phim cùng genre/source nếu API cho phép |

### Nghiệm thu

- Phim nhiều tập vẫn thao tác nhanh.
- Title dài không phá layout.
- Ảnh lỗi luôn có fallback hợp lệ.
- Episode URL được encode/decode nhất quán.
- Nút Xem ngay chọn đúng tập resume hoặc tập đầu.

## 15. Phase 5: Stream resolution và HLS engine

### Công việc

1. Tách resolver theo source tương tự handler của app.
2. Resolve embed phía server và chỉ trả playback URL nội bộ.
3. Thay query chứa upstream URL bằng playback token ngắn hạn.
4. Rewrite master playlist, variant, segment, key, subtitle và URL tương đối.
5. Thêm timeout, redirect validation, private-IP block, host policy và structured log.

### Stream flow mục tiêu

```text
Episode metadata
    -> Source handler
    -> Server-side extractor
    -> Signed playback token
    -> Internal HLS proxy
    -> hls.js/native Safari
```

### Source strategy

| Source | Ưu tiên 1 | Ưu tiên 2 | Không dùng |
|---|---|---|---|
| NguonC | Direct m3u8 trong metadata | Extract encrypted embed config | Render embed |
| OPhim | Direct link API nếu hợp lệ | Server fetch/extract với referer | Iframe |
| KKPhim | Direct link API nếu hợp lệ | Server fetch/extract với referer | Iframe |

### Nghiệm thu

- Phim thật của cả ba source phát được.
- Lỗi source trả mã lỗi có thể retry.
- Proxy không thể truy cập private network.
- Playlist có key/segment tương đối vẫn phát.
- Direct upstream URL không xuất hiện trong HTML UI.

## 16. Phase 6: Player controls và playback UX

### Công việc

1. Tách `hls-player.tsx` thành engine, controls, menus, diagnostics và interaction hooks.
2. Thêm quality selector, Auto mode, speed, audio track, subtitle và PiP.
3. Controls tự ẩn khi playing, giữ hiện khi pause, seek, mở menu hoặc keyboard focus.
4. Thêm keyboard, touch double-tap seek và mobile landscape layout.
5. Thêm previous/next episode, auto-next countdown, episode drawer và retry policy.
6. Áp `CornerFrame` (5.6) quanh khung video khi control đang hiện, ẩn cùng lúc control tự ẩn; dùng đúng focus ring và z-index token ở 5.2 cho toàn bộ menu/dialog trong player.

### Player module mục tiêu

```text
src/features/player/player-shell.tsx
src/features/player/player-engine.ts
src/features/player/player-controls.tsx
src/features/player/player-timeline.tsx
src/features/player/player-settings-menu.tsx
src/features/player/player-episode-drawer.tsx
src/features/player/player-stats-dialog.tsx
src/features/player/use-player-hotkeys.ts
src/features/player/use-player-autohide.ts
src/features/player/use-player-history.ts
```

### Controls

| Control | Yêu cầu |
|---|---|
| Play/Pause | Click video, Space hoặc K |
| Seek | Timeline, J/L, Arrow Left/Right, double tap mobile |
| Volume | Slider, mute bằng M, lưu preference |
| Quality | Auto và danh sách `hls.levels` |
| Speed | 0.5x đến 2x |
| Subtitle | Off và danh sách subtitle tracks |
| Audio | Danh sách audio tracks |
| PiP | Khi browser hỗ trợ |
| Fullscreen | F, double click và button |
| Episodes | Drawer/sidebar, previous/next |
| Stats | Resolution, bitrate, CDN, buffer, dropped frames |

### Auto-hide policy

- Playing và không interaction: 3,2 giây.
- Paused: luôn hiện.
- Đang seek: luôn hiện.
- Menu/drawer đang mở: luôn hiện.
- Keyboard focus nằm trong controls: luôn hiện.

### Nghiệm thu

- Không hiện native controls.
- Control đạt 44px.
- Progress lưu định kỳ và khi page ẩn.
- Fullscreen, PiP và mobile landscape không vỡ.
- OPhim/KKPhim retry đúng strategy.

## 17. Phase 7: Auth và profile

### Công việc

1. Hoàn thiện login, register, email confirmation, forgot password và password recovery.
2. Thêm `/profile/edit` để đổi display name và avatar URL như app.
3. Hiển thị rõ Supabase chưa cấu hình, session hết hạn và email chưa xác nhận.
4. Bảo vệ profile/settings bằng middleware phù hợp Next.js 16.
5. Giữ chế độ guest cho browse, watch, local history và local favorite.

### Nghiệm thu

- Auth callback không loop.
- Recovery flow cập nhật password thành công.
- Profile update phản ánh ngay ở header.
- Logout không làm mất dữ liệu guest mới.
- Open redirect qua `next` parameter bị chặn.

## 18. Phase 8: History, favorites và sync

### Công việc

1. Tạo một sync coordinator thay vì từng component tự gọi Supabase.
2. Local update theo optimistic UI; remote write debounce và đưa vào pending queue khi offline.
3. Merge history theo `watched_at`, favorite theo `saved_at`; guest migration chạy một lần.
4. Dùng delete tombstone để remote cũ không làm sống lại mục đã xoá.
5. Thêm delete one, clear all, metadata refresh TTL và continue-watching threshold.

### Identity

| Loại dữ liệu | Identity |
|---|---|
| Favorite | `user_id + api_source + slug` |
| History | `user_id + api_source + slug + episode_name` |
| Search history | Local device only |
| Settings local | Device preference |
| Settings remote | User preference, nếu bổ sung schema |

### Sync flow

```text
User action
    -> Local optimistic update
    -> Pending operation queue
    -> Supabase write
    -> Mark operation complete
    -> Remote merge on session/login/focus
```

### Nghiệm thu

- Xem trên web xuất hiện trong app.
- Xem trên app xuất hiện trên web sau refresh/sync.
- Offline rồi online không mất progress.
- Không tạo duplicate episode.
- Delete không bị remote record cũ khôi phục.

## 19. Phase 9: Settings, IPTV, TV auth và telemetry

### 19.1 Settings

1. Áp dụng thật default source, auto-next, resume prompt và wake lock.
2. Preferred quality chọn level gần nhất khi player sẵn sàng.
3. Reduced motion tác động toàn site.
4. Compact card thay đổi density nhưng không phá rail.
5. Blur mobile navigation có fallback khi browser không hỗ trợ.

### 19.2 IPTV

1. Tạo playlist, kiểm tra URL và lưu local.
2. Parse M3U, M3U8 hoặc JSON giống `iptv_service.dart`.
3. Hỗ trợ group, channel search, logo fallback và reload playlist.
4. Proxy custom headers, user agent và referer khi cần.
5. Phát HLS trước; DASH/DRM chỉ bật sau capability probe.

### 19.3 TV auth

- `/tv/login` tạo session và hiển thị QR/code.
- Poll `check-tv-session` theo interval có backoff.
- `/tv/activate` yêu cầu user đăng nhập rồi confirm session.
- Session hết hạn được hiển thị rõ và có nút tạo lại.
- Không log token hoặc thông tin session nhạy cảm.

### 19.4 Telemetry

- Bắt React error boundary và unhandled promise rejection.
- Report source, route, episode, stream stage và browser capability.
- Gọi chung Edge Function `app-error-logs`.
- Deduplicate lỗi lặp trong khoảng thời gian ngắn.
- Không gửi access token, password, URL chứa secret hoặc dữ liệu riêng tư.

### Nghiệm thu

- Setting player có hiệu lực ngay.
- IPTV playlist M3U/JSON của app đọc được trên web.
- Error player có request ID để tra trong hệ thống quản trị của app.
- TV session hết hạn không polling vô hạn.
- Browser không hỗ trợ DRM nhận thông báo đúng thay vì lỗi chung chung.

## 20. Phase 10: SEO, performance, test và release

### Công việc

1. Thêm `loading.tsx`, `error.tsx`, `not-found.tsx` cho route public quan trọng.
2. Bổ sung Open Graph, canonical, JSON-LD, sitemap và robots.
3. Tối ưu image, source cache, lazy rail, dynamic player import và client JavaScript.
4. Viết Playwright E2E cho guest, auth, favorite, history, resume và ba source.
5. Chạy visual regression tại 390px, 768px, 1280px, 1600px và TV 1920px.

### SEO policy

| Route | Index policy |
|---|---|
| Home | Index |
| Explore | Index có canonical |
| Search | Noindex |
| Movie detail | Index + Movie JSON-LD |
| Watch | Noindex |
| Auth/Profile/Settings | Noindex |
| Admin | Noindex, nofollow |

### Performance budget

| Chỉ số | Mục tiêu |
|---|---:|
| Lighthouse accessibility | >= 95 |
| CLS | < 0.1 |
| LCP public page | < 2.5 giây trong môi trường test |
| Player metadata healthy stream | <= 6 giây |
| Initial JS public page | Theo dõi và không bundle player vào home |
| Uncaught console errors | 0 |

### E2E critical flows

1. Guest browse -> search -> detail -> play -> resume.
2. Guest favorite/history -> login -> migrate -> Supabase sync.
3. OPhim history item -> watch đúng episode và phát được.
4. KKPhim history item -> watch đúng episode và phát được.
5. Player quality, speed, subtitle, fullscreen, PiP và auto-hide.

## 21. Download scope decision

Web HomeFlix không cung cấp chức năng tải phim hoặc lưu segment HLS offline. Download native của app phụ thuộc filesystem, SQLite và background downloader nên không port sang web.

PWA/Service Worker chỉ giữ app shell, manifest và khả năng mở web ổn định; không lưu media, không tạo download queue và không hiển thị storage manager.

## 22. Test matrix

### Browser

| Browser | Desktop | Mobile | HLS | PiP | DRM/IPTV |
|---|---:|---:|---:|---:|---:|
| Chrome | Bắt buộc | Android Chrome | hls.js | Có | Widevine nếu hỗ trợ |
| Edge | Bắt buộc | Không bắt buộc | hls.js | Có | Widevine nếu hỗ trợ |
| Firefox | Bắt buộc | Android optional | hls.js | Tuỳ phiên bản | Hạn chế |
| Safari | macOS | iOS Safari | Native HLS | Có | Theo Safari capability |

### Responsive breakpoints

| Viewport | Mục tiêu |
|---|---|
| 390x844 | Mobile portrait |
| 844x390 | Mobile landscape player |
| 768x1024 | Tablet portrait |
| 1024x768 | Tablet landscape |
| 1280x720 | Laptop nhỏ |
| 1600x900 | Desktop chuẩn |
| 1920x1080 | Desktop/TV |

### Source regression

Mỗi source phải có ít nhất:

- Một phim lẻ.
- Một phim bộ nhiều tập.
- Một search result.
- Một ảnh có relative URL hoặc CDN đặc thù.
- Một stream cần HLS proxy.

## 23. Error taxonomy

| Code | Ý nghĩa | UX |
|---|---|---|
| `SOURCE_LIST_FAILED` | Không tải được danh sách | Retry section |
| `SOURCE_DETAIL_FAILED` | Không tải được detail | Retry page |
| `STREAM_RESOLVE_FAILED` | Không lấy được direct stream | Retry source/episode |
| `STREAM_MANIFEST_FAILED` | Master playlist lỗi | Retry proxy |
| `STREAM_SEGMENT_FAILED` | Segment/key lỗi | HLS recovery rồi báo lỗi |
| `STREAM_UNSUPPORTED` | Browser không hỗ trợ codec/DRM | Capability message |
| `SYNC_FAILED` | Supabase/local sync lỗi | Giữ pending queue |
| `AUTH_SESSION_EXPIRED` | Session hết hạn | Điều hướng login có `next` |
| `IPTV_PARSE_FAILED` | Playlist không hợp lệ | Hiện dòng lỗi và retry |

## 24. Definition of Done toàn dự án

1. `lint`, `typecheck` và `build` không lỗi.
2. Không có uncaught error trong console của các critical flow.
3. NguonC, OPhim và KKPhim đều qua source regression matrix.
4. Desktop, mobile portrait và mobile landscape player qua visual QA.
5. History/favorites đồng bộ hai chiều với app qua cùng Supabase.

## 25. Timeline bàn giao

| Tuần | Kết quả |
|---|---|
| Tuần 1 | Phase 0, foundation mới, header và responsive shell |
| Tuần 2 | Home, explore, search và detail mới |
| Tuần 3 | Stream resolver và player hoàn chỉnh |
| Tuần 4 | Auth, profile, history, favorites và sync |
| Tuần 5 | IPTV, telemetry, SEO, E2E và tối ưu |
| Sau release | Download/PWA và TV-specific UX |

## 26. Thứ tự triển khai bắt buộc

```text
Phase 0
  -> Phase 1
  -> Phase 2 + Phase 5 có thể chạy song song
  -> Phase 3 + Phase 4
  -> Phase 6
  -> Phase 7 + Phase 8
  -> Phase 9
  -> Phase 10
  -> Release web parity
```

Không bắt đầu IPTV DRM trước khi player ba nguồn và data sync qua Definition of Done.
