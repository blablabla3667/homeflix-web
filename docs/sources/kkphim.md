# KKPhim API Notes

## Base URL

- `https://phimapi.com`

## Endpoints

### New movies

- URL: `/danh-sach/phim-moi-cap-nhat-v3?page={page}`
- Method: `GET`
- Params: page
- Response: `{ status, items, pagination, pathImage }`

### Category/list

- URL: `/danh-sach/{slug}?page={page}`
- Method: `GET`
- Params: category slug, page
- Response: legacy list shape

### Search

- URL: `/v1/api/tim-kiem?keyword={keyword}&page={page}`
- Method: `GET`
- Params: keyword, page
- Response: `{ status, data: { items, params, APP_DOMAIN_CDN_IMAGE } }`

### Movie detail

- URL: `/phim/{slug}`
- Method: `GET`
- Params: slug
- Response: `{ status, movie, episodes }`

## Response mapping

- Legacy list uses `items`, `pagination`, `pathImage`.
- v1 list uses `data.items`, `data.params.pagination`, `data.APP_DOMAIN_CDN_IMAGE`.
- The client keeps separate `mapLegacyList` and `mapV1List` functions.
- Every mapped item receives `source: "kkphim"`.

## Image handling

Relative paths resolve against `pathImage`, `APP_DOMAIN_CDN_IMAGE` or `https://phimapi.com/uploads/movies`.

## Episode handling

`episodes[].server_data[]` maps server names and episode items. Direct `link_m3u8` values are retained as `m3u8Url`; `link_embed`/`embed` values are retained as internal resolver inputs.

## Stream/embed handling

The browser player resolves embed-only items on demand, then uses the resulting direct HLS/MP4 URL through the local proxy. There is no iframe fallback.

Some KKPhim CDN hosts (`s3.phim1280.tv` and `v{n}.kkphimplayer{n}.com`) can fail TLS negotiation while their HTTP playlist and segments remain available. The local proxy retries these whitelisted hosts over HTTP; the browser still receives only same-origin proxy URLs.

## Known edge cases

- A successful response can use boolean `true` or string `success` in `status`.
- New movies and category endpoints use a legacy shape while search and filters use the v1 shape.
- Some image fields are swapped between list and detail payloads, so the mapper keeps portrait and landscape fallbacks explicit.
