# Image Performance Decision Memo

## Context
- Current image storage: Supabase Storage public buckets (`recipe-images`, `avatars`).
- Clients load images directly from `https://<project>.supabase.co/storage/v1/object/public/...`.
- App uses `expo-image` with disk+memory caching and now includes transform variants for feed/grid.

## Decision
Stay on Supabase Storage for now, with immediate improvements:
- Use Supabase image transformations for feed and grid thumbnails.
- Add aggressive caching headers at upload.
- Cache-bust on image replacement by versioning the public URL.
- Measure iOS feed performance after these changes.

Move to Cloudflare only if iOS performance or CDN latency remains a bottleneck after these cheap wins.

## Comparison
### Supabase Storage + CDN/custom domain
- **Latency**: Good for most regions; potential hotspots without dedicated CDN.
- **Transforms**: Built-in image transformations (`/storage/v1/render/image/public/...`) if on Pro plan.
- **Caching**: CDN cache + client cache; supports `cacheControl` metadata.
- **Ops**: Minimal changes; stays within existing auth/storage policies.
- **Cost**: Included in Supabase plan; no extra vendor.

### Cloudflare R2/Images
- **Latency**: Excellent global edge; strong cache hit rates.
- **Transforms**: Cloudflare Images provides robust variants and formats.
- **Caching**: Strong edge caching and purge controls.
- **Ops**: Requires new buckets, keys, URL routing, and migration tooling.
- **Cost**: Additional vendor + egress rules to manage.

## When to move
- Consistent p95 image load > 500ms on iOS after thumbnail/caching fixes.
- Poor cache hit rates on repeat scrolls.
- Need advanced image pipeline features (format negotiation, adaptive quality) beyond Supabase.

## Phased migration plan (if moving)
1. **Phase 0**: Introduce URL abstraction and provider toggle.
2. **Phase 1**: Send new uploads to Cloudflare; read from both providers.
3. **Phase 2**: Backfill existing images with a background migration.
4. **Phase 3**: Switch reads to Cloudflare only and retire Supabase image reads.
