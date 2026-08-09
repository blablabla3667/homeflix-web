# OPhim API Notes

## Base URL

- `https://ophim1.com`

## Endpoints

### New movies

- URL: `/v1/api/danh-sach/phim-moi?page={page}`
- Method: `GET`
- Params: page
- Response: `{ data: { items, params, APP_DOMAIN_CDN_IMAGE } }`

### Category/list

- URL: `/v1/api/danh-sach/{slug}?page={page}`
- Method: `GET`
- Params: category slug (`phim-bo`, `phim-le`, `hoat-hinh` or a source category slug), page
- Response: `{ data: { items, params, APP_DOMAIN_CDN_IMAGE } }`

### Search

- URL: `/v1/api/tim-kiem?keyword={keyword}&page={page}`
- Method: `GET`
- Params: keyword, page
- Response: `{ data: { items, params, APP_DOMAIN_CDN_IMAGE } }`

### Movie detail

- URL: `/phim/{slug}`
- Method: `GET`
- Params: slug
- Response: `{ movie, episodes }`

## Response mapping

- `data.items[]` maps to `Movie`.
- `APP_DOMAIN_CDN_IMAGE` is normalized to the host root, then relative paths are resolved under `/uploads/movies` exactly once.
- `movie.content` maps to description.
- `episodes[].server_data[]` maps to episode items.
- Every mapped item receives `source: "ophim"`.

## Image handling

Relative image paths use `APP_DOMAIN_CDN_IMAGE`. Absolute image URLs are kept unchanged. The default host is `https://img.ophim.live`, and browser requests go through `/api/proxy-image`.

## Episode handling

`server_name` becomes the server name. Direct `link_m3u8` values are retained as `m3u8Url`; `link_embed`/`embed` values are retained as internal resolver inputs.

## Stream/embed handling

The web player resolves an embed URL on demand through the server resolver, then plays only the resulting HLS/MP4 URL through the local proxy. The embed page itself is never rendered.

Some `vip.opstream*.com` and `s3.phim1280.tv` CDN hosts may have an expired HTTPS certificate. OPhim HLS URLs are normalized for the former host, and the local proxy retries the same stream over HTTP when the HTTPS request fails. The browser never receives the insecure URL directly.

## Known edge cases

- List and detail response shapes are different.
- Image CDN domains can be returned by the API and should not be hard-coded in the mapper.
- The current list endpoint is `phim-moi`; `phim-moi-cap-nhat` returns 404.
- Type filters use category paths (`phim-bo`, `phim-le`, `hoat-hinh`) instead of a `type` query parameter.
- Some server records contain no playable URL and are filtered out.
