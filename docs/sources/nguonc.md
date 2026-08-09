# NguonC API Notes

## Base URL

- JSON API: `https://phim.nguonc.com/api`
- Filter endpoint: `https://phim.nguonc.com/danh-sach-phim`

## Endpoints

### New movies

- URL: `/films/phim-moi-cap-nhat?page={page}`
- Method: `GET`
- Params: `page`
- Response: `{ items, paginate }`

### Category/list

- URL: `/films/danh-sach/{slug}?page={page}`
- Method: `GET`
- Params: category slug, page
- Response: `{ items, paginate }`

### Search

- URL: `/films/search?keyword={keyword}&page={page}`
- Method: `GET`
- Params: keyword, page
- Response: `{ items, paginate }`

### Movie detail

- URL: `/film/{slug}`
- Method: `GET`
- Params: slug
- Response: `{ status, movie }`

## Response mapping

- `original_name` -> `originalName`
- `thumb_url` -> `thumbUrl` and backdrop fallback
- `poster_url` -> `posterUrl`
- `current_episode` or `episode_current` -> `episodeCurrent`
- Every mapped item receives `source: "nguonc"`.

## Image handling

NguonC normally returns absolute image URLs. The web client keeps those URLs server-side and lets the browser load them directly. Add an image proxy only if a specific CDN starts rejecting browser requests.

## Episode handling

`movie.episodes[]` maps `server_name` to a server and `items` to episodes.

## Stream/embed handling

`link_m3u8` is stored as `m3u8Url`. When an item only returns `embed`, the URL is retained as an internal resolver input and the episode is resolved lazily when the user selects it.

NguonC embed pages expose a base64 `data-obf` payload. The server decodes `sUb`, requests `/<sUb>?d=1`, then passes the returned HLS playlist through `/api/proxy/hls`. If the playlist contains `#ENC-AESGCM`, the proxy derives the AES-256-GCM key from `videoHash` using HMAC-SHA256 (`stream-derive-v1`) before rewriting playlist and segment URLs. The embed page is never rendered in an iframe.

## Filter notes

The filter endpoint returns HTML embedded in `view_up`. The mapper extracts movie rows, links, image attributes and status text without coupling the UI to the HTML response.

## Known edge cases

- Filter requests require `_token` and `X-Requested-With` headers.
- Filter HTML can change class names, so a legacy regex fallback should be kept near the mapper.
- Some providers can change the obfuscation or dynamic player script; those variants return a resolver error instead of falling back to an iframe.
