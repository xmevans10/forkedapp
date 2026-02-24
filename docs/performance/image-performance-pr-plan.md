# Image Performance PR Plan (Small Changes)

## PR 1: Feed thumbnails + prefetch
- Add `getImageVariantUrl` to produce Supabase transform URLs for feed/grid.
- Preload viewable image URLs using `expo-image` prefetch in `FeedList`.
- Compute target image sizes with `PixelRatio` + screen width.

## PR 2: Standardized `expo-image` usage
- Use `OptimizedImage` for feed and grid cards.
- Ensure consistent `cachePolicy` and `contentFit` behavior.

## PR 3: Caching headers + cache busting
- Add `cacheControl` metadata during uploads.
- Version recipe image URLs at write time to avoid stale caches.

## PR 4: Telemetry for baseline measurement
- Log image load start/end/error with duration + cache-hit heuristic.
- Log feed first paint and scroll jank counters.
