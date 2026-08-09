# HomeFlix React Web Plan

Plan này dành cho một dự án web React mới, tách riêng khỏi app Flutter hiện tại.

Ví dụ vị trí dự án mới:

```txt
E:/app/homeflix-web/
```

Không đặt web project trong `E:/app/appNguonC/` nếu muốn giữ mobile app và web app độc lập.

## 1. Mục tiêu

Tạo bản web của HomeFlix dùng chung dữ liệu/source/Supabase với app hiện tại, nhưng UI và player được thiết kế riêng cho trình duyệt.

Web bản đầu nên tập trung vào:

1. Xem phim online.
2. Tìm kiếm, khám phá, chi tiết phim.
3. Lưu lịch sử xem và yêu thích.
4. Đăng nhập/đăng ký/quên mật khẩu.
5. Admin web để quản lý user tier, history, favorites, app errors.

Không cố bê nguyên app Flutter sang web. Web cần web-native hơn: route rõ, SEO tốt hơn, player HTML5, layout desktop/tablet/mobile riêng.

## 2. Stack đề xuất

Khuyến nghị dùng Next.js thay vì Vite SPA.

Lý do:

1. Trang phim có route SEO tốt hơn.
2. Auth callback và password reset dễ xử lý hơn.
3. Admin API/server route có thể giữ `SUPABASE_SERVICE_ROLE_KEY` ở server.
4. Dễ deploy lên Vercel/Netlify/Cloudflare.

Stack:

```txt
Framework: Next.js App Router
Language: TypeScript
UI: Tailwind CSS
Server state: TanStack Query
Client state: Zustand
Auth/DB: Supabase JS
Player: HTMLVideoElement + hls.js
Forms: react-hook-form + zod
Icons: @phosphor-icons/react
```

Không dùng trên web:

```txt
Media3
NextLib
libVLC
libmpv
Flutter plugin
Android native downloader
```

## 3. Scope MVP

### 3.1 Public user routes

```txt
/                         Trang chủ
/explore                  Khám phá
/search                   Tìm kiếm
/movie/[source]/[slug]    Chi tiết phim
/watch/[source]/[slug]    Player
```

### 3.2 Auth routes

```txt
/login
/register
/forgot-password
/auth/callback
/profile
/profile/edit
/settings
```

### 3.3 Admin routes

```txt
/admin
/admin/users
/admin/history
/admin/favorites
/admin/errors
```

Admin route không cần “giấu” bằng tên bí mật. Bảo mật phải nằm ở permission/server guard.

Nếu vẫn muốn tên kín hơn:

```txt
/console
/hf-console
/internal
```

Nhưng server vẫn phải check quyền admin.

## 4. Cấu trúc thư mục đề xuất

```txt
homeflix-web/
  docs/
    WEB_PLAN.md
    sources/
      nguonc.md
      ophim.md
      kkphim.md

  src/
    app/
      layout.tsx
      page.tsx
      globals.css

      login/
        page.tsx
      register/
        page.tsx
      forgot-password/
        page.tsx
      auth/
        callback/
          route.ts

      explore/
        page.tsx
      search/
        page.tsx
      movie/
        [source]/
          [slug]/
            page.tsx
      watch/
        [source]/
          [slug]/
            page.tsx

      profile/
        page.tsx
        edit/
          page.tsx
      settings/
        page.tsx

      admin/
        layout.tsx
        page.tsx
        users/
          page.tsx
        history/
          page.tsx
        favorites/
          page.tsx
        errors/
          page.tsx

      api/
        admin/
          users/
            route.ts
          history/
            route.ts
          favorites/
            route.ts
          errors/
            route.ts
        errors/
          report/
            route.ts

    features/
      home/
      explore/
      search/
      detail/
      player/
      profile/
      settings/
      admin/
      auth/

    sources/
      types.ts
      registry.ts
      nguonc/
        client.ts
        mapper.ts
        types.ts
      ophim/
        client.ts
        mapper.ts
        types.ts
      kkphim/
        client.ts
        mapper.ts
        types.ts

    services/
      supabase/
        browser.ts
        server.ts
        admin.ts
        auth.ts
      history/
        history-service.ts
        history-storage.ts
        history-sync.ts
      favorites/
        favorites-service.ts
        favorites-storage.ts
        favorites-sync.ts
      errors/
        app-error-reporter.ts
      settings/
        settings-storage.ts

    components/
      ui/
      layout/
      movie/
      player/
      admin/

    lib/
      env.ts
      routes.ts
      format.ts
      query-client.ts
      source-utils.ts
```

## 5. Environment variables

Frontend-safe:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Server-only:

```env
SUPABASE_SERVICE_ROLE_KEY=
```

Quy tắc:

1. Không dùng `SUPABASE_SERVICE_ROLE_KEY` trong component client.
2. Không prefix service role bằng `NEXT_PUBLIC_`.
3. Admin mutation phải chạy qua server route hoặc Supabase Edge Function.
4. Browser chỉ dùng anon key.

## 6. Data model chuẩn cho web

Tất cả identity phải có `source`, để tránh đụng phim cùng slug nhưng khác nguồn.

```ts
export type ApiSource = 'nguonc' | 'ophim' | 'kkphim'

export interface Movie {
  source: ApiSource
  slug: string
  name: string
  originName?: string
  posterUrl: string
  backdropUrl?: string
  episodeCurrent?: string
  quality?: string
  language?: string
  year?: string
  type?: string
}

export interface MoviePage {
  items: Movie[]
  page: number
  totalPages?: number
  totalItems?: number
}

export interface MovieDetail extends Movie {
  description?: string
  genres: string[]
  countries: string[]
  actors?: string[]
  directors?: string[]
  episodes: EpisodeServer[]
}

export interface EpisodeServer {
  name: string
  episodes: EpisodeItem[]
}

export interface EpisodeItem {
  name: string
  slug?: string
  embedUrl: string
  m3u8Url?: string
}

export interface WatchHistoryEntry {
  userId: string
  apiSource: ApiSource
  slug: string
  episodeName: string
  name: string
  posterUrl: string
  backdropUrl?: string
  progressSeconds: number
  totalSeconds: number
  watchedAt: string
  pendingSync?: boolean
}
```

Identity local:

```txt
${userId}:${apiSource}:${slug}:${episodeName}
```

Supabase conflict key:

```txt
user_id,api_source,slug,episode_name
```

## 7. Source API architecture

Không dùng chung “OPhim-compatible” cho nhiều nguồn. Mỗi nguồn có client riêng và mapper riêng.

Interface chung:

```ts
export interface MovieSourceClient {
  source: ApiSource

  getNewMovies(params: {
    page: number
  }): Promise<MoviePage>

  getMoviesByCategory(params: {
    slug: string
    page: number
  }): Promise<MoviePage>

  getFilteredMovies(params: {
    formatId?: string
    genreId?: string
    countryId?: string
    yearId?: string
    sort?: string
    page: number
  }): Promise<MoviePage>

  searchMovies(params: {
    keyword: string
    page: number
  }): Promise<MoviePage>

  getMovieDetail(params: {
    slug: string
  }): Promise<MovieDetail | null>
}
```

Registry:

```ts
import { nguoncClient } from './nguonc/client'
import { ophimClient } from './ophim/client'
import { kkphimClient } from './kkphim/client'

export const movieSources = {
  nguonc: nguoncClient,
  ophim: ophimClient,
  kkphim: kkphimClient,
}
```

Mỗi source cần xử lý riêng:

1. Base URL.
2. Endpoint list/search/detail.
3. Query params.
4. Response shape.
5. Poster/backdrop URL.
6. Episode/server structure.
7. Embed/direct stream URL.
8. Lỗi hoặc case thiếu field.

## 8. Docs source API bắt buộc

Tạo:

```txt
docs/sources/nguonc.md
docs/sources/ophim.md
docs/sources/kkphim.md
```

Mỗi file phải có format:

```md
# Source Name API Notes

## Base URL

## Endpoints

### New movies
- URL:
- Method:
- Params:
- Response:

### Category/list
- URL:
- Method:
- Params:
- Response:

### Search
- URL:
- Method:
- Params:
- Response:

### Movie detail
- URL:
- Method:
- Params:
- Response:

## Response mapping

## Image handling

## Episode handling

## Stream/embed handling

## Known edge cases
```

Mục tiêu: sau này sửa source nào thì chỉ mở đúng file source đó, không phải lần mò toàn app.

## 9. Player web plan

### 9.1 Player flow

```txt
open /watch/[source]/[slug]
-> load movie detail
-> determine episode from query hoặc first episode
-> resolve playable stream
-> nếu direct .m3u8: dùng hls.js
-> nếu browser hỗ trợ native HLS: set video.src
-> nếu không lấy được direct stream: fallback iframe/embed
-> load resume position
-> play
-> sync progress nền
```

### 9.2 Query params player

```txt
/watch/kkphim/movie-slug?episode=Tập%2001
/watch/nguonc/movie-slug?episode=Full
```

### 9.3 Player UI cần có

1. Play/pause.
2. Seek.
3. Volume.
4. Fullscreen.
5. Next episode.
6. Episode list popup.
7. Source switch popup.
8. Quality selector nếu stream là HLS master playlist.
9. Stats panel.

### 9.4 Player stats panel

Nên hiện:

```txt
source
slug
episode
stream type
stream url host
videoWidth/videoHeight
duration
currentTime
buffered ranges
playbackRate
paused/playing
hls.js current level
hls.js bitrate
hls.js dropped frames nếu có
browser decoded/dropped frames nếu API hỗ trợ
```

### 9.5 HLS setup

Thư viện:

```txt
hls.js
```

Logic:

```txt
if video.canPlayType('application/vnd.apple.mpegurl')
  -> dùng native HLS
else if Hls.isSupported()
  -> dùng hls.js
else
  -> fallback embed
```

### 9.6 Hạn chế cần ghi rõ

High10/H.264 10-bit:

```txt
Web browser thường không decode High10 tốt như app Android có FFmpeg/NextLib.
Nếu stream High10 lỗi, web có thể fallback embed hoặc báo lỗi rõ.
```

Custom headers:

```txt
<video> không set custom headers trực tiếp.
hls.js set được headers cho XHR/fetch ở một số case.
Nếu source bắt headers phức tạp, cần proxy server.
```

CORS:

```txt
Nếu m3u8/segment không cho CORS, browser không đọc được.
Giải pháp: fallback iframe hoặc server proxy.
```

## 10. Stream resolver

Tách resolver khỏi UI.

```txt
features/player/
  stream-resolver.ts
  hls-player.tsx
  embed-player.tsx
  player-page.tsx
  player-controls.tsx
  player-stats.tsx
```

Interface:

```ts
export type StreamResolveResult =
  | {
      type: 'hls'
      url: string
      headers?: Record<string, string>
    }
  | {
      type: 'mp4'
      url: string
      headers?: Record<string, string>
    }
  | {
      type: 'embed'
      url: string
    }

export async function resolveEpisodeStream(input: {
  source: ApiSource
  episode: EpisodeItem
}): Promise<StreamResolveResult>
```

## 11. Watch history flow

### 11.1 Khi bắt đầu xem

```txt
player mounted
-> load local history
-> nếu login: refresh remote nền
-> nếu có progress usable: hỏi tiếp tục xem
-> mark started watching local
```

### 11.2 Khi đang xem

```txt
mỗi 10-15 giây
-> update localStorage
-> debounce sync Supabase
```

### 11.3 Khi thoát player

```txt
pause/unmount/pagehide
-> ghi local ngay
-> gửi remote nếu kịp
-> nếu fail: pendingSync = true
```

### 11.4 Retry sync

```txt
app focus lại
login thành công
network online
-> retry pending history
```

## 12. Favorites flow

```txt
click favorite
-> optimistic UI
-> write localStorage
-> nếu login: upsert/delete Supabase
-> nếu lỗi: giữ pendingSync
-> retry sau
```

Supabase unique key:

```txt
user_id,api_source,slug
```

## 13. Settings flow

Settings nên có:

1. Default source.
2. Ask before resume.
3. Auto next episode.
4. Preferred quality.
5. Blur bottom navigation.
6. Reduced motion.
7. Compact movie cards.

Storage:

```txt
localStorage: homeflix:settings
```

Nếu login, có thể sync lên profile/settings sau.

## 14. Auth plan

Dùng Supabase Auth:

```txt
Email/password login
Email confirmation
Forgot password
OAuth nếu muốn thêm sau
```

Routes:

```txt
/login
/register
/forgot-password
/auth/callback
```

Register flow:

```txt
submit email/password
-> supabase.auth.signUp()
-> show check email/OTP state
-> callback về /auth/callback
-> tạo/update profile nếu cần
```

Forgot password flow:

```txt
submit email
-> supabase.auth.resetPasswordForEmail()
-> user mở link mail
-> /auth/callback
-> show reset password form
```

## 15. Admin plan

### 15.1 Guard

Làm 2 lớp.

Client guard:

```txt
check session
check profile.role hoặc tier
if not admin -> redirect /
```

Server guard:

```txt
get user from request/session
query profiles
if not admin -> 403
```

Không tin client guard.

### 15.2 Admin pages

`/admin/users`

```txt
list users
search by email/user id
view tier/role
edit tier
remove admin permission
disable account nếu cần sau
```

`/admin/history`

```txt
filter by user
filter by source
filter by slug
edit progress
delete entry
```

`/admin/favorites`

```txt
filter by user
filter by source
delete favorite
```

`/admin/errors`

```txt
list app_error_logs
filter source
filter level
filter user
filter date
view stack/context JSON
mark resolved nếu muốn sau
```

### 15.3 Admin API routes

```txt
/api/admin/users
/api/admin/history
/api/admin/favorites
/api/admin/errors
```

Mỗi route:

```txt
require auth
require admin
use service role server-side
return JSON
```

## 16. Error reporting web

Tạo:

```txt
src/services/errors/app-error-reporter.ts
```

Interface:

```ts
export async function reportAppError(input: {
  source: string
  error: unknown
  level?: 'debug' | 'info' | 'warning' | 'error'
  context?: Record<string, unknown>
}): Promise<void>
```

Source naming:

```txt
web.api_service.get_new_movies
web.api_service.get_movie_detail
web.player.resolve_stream
web.player.hls_error
web.player.playback_error
web.history.remote_upsert
web.history.remote_delete
web.favorites.remote_upsert
web.favorites.remote_delete
web.auth.callback
web.admin.update_user_tier
```

Catch quan trọng:

1. Source API request.
2. Stream resolver.
3. HLS.js fatal error.
4. History sync.
5. Favorite sync.
6. Auth callback.
7. Admin mutation.

## 17. UI direction

Không copy y nguyên mobile app. Web nên có layout riêng.

Design read:

```txt
Dark cinematic streaming app
Accent đỏ HomeFlix
Glass nhẹ nhưng không lạm dụng
Poster/card rõ, ảnh fill đẹp
Desktop rộng và thoáng
Mobile có bottom nav
Admin ít hiệu ứng, rõ dữ liệu
```

Design tokens:

```ts
export const themeTokens = {
  background: '#050505',
  surface: '#101114',
  surfaceElevated: '#17181D',
  accent: '#EF121F',
  text: '#FFFFFF',
  muted: 'rgba(255,255,255,.62)',
  border: 'rgba(255,255,255,.08)',
  radiusCard: '18px',
  radiusDock: '28px',
}
```

Desktop layout:

```txt
Top nav hoặc compact side rail
Hero lớn
Continue watching rail
Movie rails ngang
Poster grid ở Explore/Search
```

Mobile layout:

```txt
Hero thấp hơn
Movie rails ngang
Bottom nav blur
Player fullscreen
```

Admin layout:

```txt
Sidebar
Table
Filters
Detail drawer/modal
JSON viewer cho context/stack
```

## 18. API/proxy strategy

Browser có thể bị CORS với source phim.

Làm theo thứ tự:

1. Fetch trực tiếp nếu source cho phép CORS.
2. Nếu detail/list không CORS, gọi qua Next.js route handler.
3. Nếu m3u8 không CORS, thử fallback embed trước.
4. Nếu cần direct player bắt buộc, làm HLS proxy riêng.

Proxy route có thể là:

```txt
/api/proxy/source
/api/proxy/hls
```

Không làm HLS proxy quá sớm nếu chưa cần. Nó dễ phình scope.

## 19. Phases thực hiện

### Phase A: Project setup

Done khi:

1. Tạo Next.js project.
2. Setup TypeScript.
3. Setup Tailwind.
4. Setup env validation.
5. Setup Supabase browser/server clients.
6. Setup route shell.

### Phase B: Source layer

Done khi:

1. Có `ApiSource`.
2. Có `MovieSourceClient`.
3. Có client riêng cho NguonC.
4. Có client riêng cho OPhim.
5. Có client riêng cho KKPhim.
6. Có docs API từng source.
7. Home/Search/Detail gọi được qua source registry.

### Phase C: Public UI

Done khi:

1. `/` hiển thị hero + movie rails.
2. `/explore` có filter/source.
3. `/search` search được.
4. `/movie/[source]/[slug]` hiển thị detail.
5. Source picker popup hoạt động.

### Phase D: Player

Done khi:

1. `/watch/[source]/[slug]` mở được tập.
2. HLS player chạy với hls.js.
3. Có fallback embed.
4. Có episode list.
5. Có resume popup.
6. Có stats panel.
7. Có auto next nếu bật settings.

### Phase E: Auth/user data

Done khi:

1. Login/register hoạt động.
2. Forgot password hoạt động.
3. Profile page hiển thị user.
4. Watch history sync local + Supabase.
5. Favorites sync local + Supabase.
6. Settings local hoạt động.

### Phase F: Admin

Done khi:

1. Admin guard client/server.
2. `/admin/users` xem/sửa tier.
3. `/admin/history` xem/sửa/xóa history.
4. `/admin/favorites` xem/xóa favorites.
5. `/admin/errors` xem log app/web.

### Phase G: Polish

Done khi:

1. Loading skeleton.
2. Empty states.
3. Error states.
4. Responsive mobile/tablet/desktop.
5. SEO metadata cho movie detail.
6. Basic performance pass.

## 20. Thứ tự làm khuyến nghị

Làm đúng thứ tự này để đỡ loạn:

```txt
1. Setup project + env
2. Supabase clients
3. Source types + registry
4. Port NguonC
5. Port OPhim
6. Port KKPhim
7. Home
8. Search
9. Detail
10. Player HLS
11. History
12. Favorites
13. Auth
14. Profile/settings
15. Admin users
16. Admin history/favorites/errors
17. Polish
```

## 21. Không làm trong MVP

Để scope không nổ:

```txt
Offline download
PWA background download
Native decoder fallback
High10 software decode
TV remote D-pad full
Payment/subscription
Multi-profile Netflix-style
Subtitle editor
Comment/review system
```

## 22. Rủi ro kỹ thuật

### 22.1 High10/H.264 10-bit

App Android có thể phát nhờ NextLib/FFmpeg software decode. Web không có đường tương tự đơn giản.

Kỳ vọng đúng:

```txt
Web player có thể không phát được High10.
Nếu lỗi, show fallback embed hoặc lỗi rõ.
```

### 22.2 CORS

Một số API/m3u8/segment có thể chặn browser.

Giải pháp:

```txt
Fallback iframe
Next.js API proxy
HLS proxy nếu thật sự cần
```

### 22.3 Headers

`<video>` không gắn custom headers trực tiếp.

Nếu stream cần `referer`/`user-agent`/cookie:

```txt
hls.js chỉ xử lý được một phần
browser không cho set User-Agent
cần proxy nếu source bắt headers chặt
```

### 22.4 Admin security

Không expose service role key.

Sai nghiêm trọng:

```txt
NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY=...
```

Đúng:

```txt
SUPABASE_SERVICE_ROLE_KEY=...
```

Chỉ đọc ở server route.

### 22.5 Duplicate history

Mọi query/update/delete history phải dùng đủ:

```txt
user_id
api_source
slug
episode_name
```

Không chỉ dùng `slug`.

## 23. Acceptance checklist

Trước khi coi là bản web ổn:

1. Home load được 3 source.
2. Search trả đúng source đang chọn.
3. Detail không nhầm phim khác source.
4. Player phát được ít nhất 1 tập mỗi source.
5. Back khỏi player không reset scroll.
6. History resume đúng theo source + slug + episode.
7. Favorite không đụng giữa source.
8. Login/register/forgot password chạy được.
9. Admin route không vào được nếu không phải admin.
10. Admin sửa tier qua server, không qua client service role.
11. `/admin/errors` thấy log web và app.
12. Mobile layout không bị bottom nav che nội dung.
13. Desktop layout không giống app mobile phóng to.

## 24. File cần tạo đầu tiên ở project mới

Sau khi tạo project mới, copy plan này vào:

```txt
homeflix-web/docs/WEB_PLAN.md
```

Sau đó tạo thêm:

```txt
homeflix-web/docs/sources/nguonc.md
homeflix-web/docs/sources/ophim.md
homeflix-web/docs/sources/kkphim.md
```

## 25. Lệnh tạo project tham khảo

Chỉ chạy ở nơi muốn tạo project mới, không chạy trong app Flutter.

```bash
npx create-next-app@latest homeflix-web \
  --ts \
  --tailwind \
  --eslint \
  --app \
  --src-dir \
  --import-alias "@/*"
```

Packages cần cài sau:

```bash
npm install @supabase/supabase-js @tanstack/react-query zustand hls.js zod react-hook-form @hookform/resolvers @phosphor-icons/react
```

Nếu muốn dùng component primitives:

```bash
npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-tabs @radix-ui/react-toast
```

## 26. File mẫu source API để copy

Mình tách riêng phần template code để dễ copy sang project React mới:

```txt
docs/react-web-source-templates.md
```

File đó gồm:

1. `src/sources/types.ts`
2. `src/sources/fetcher.ts`
3. `src/sources/registry.ts`
4. `src/sources/nguonc/client.ts`
5. `src/sources/ophim/client.ts`
6. `src/sources/ophim/mapper.ts`
7. `src/sources/kkphim/client.ts`
8. `src/sources/kkphim/mapper.ts`
9. route handler mẫu `/api/sources/[source]`
10. docs mẫu cho `nguonc.md`, `ophim.md`, `kkphim.md`
