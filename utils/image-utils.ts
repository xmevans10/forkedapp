interface ImageVariantOptions {
  width?: number;
  height?: number;
  quality?: number;
  resize?: 'cover' | 'contain' | 'fill';
  format?: 'origin' | 'webp';
}

const SUPABASE_PUBLIC_PATH = '/storage/v1/object/public/';
const SUPABASE_RENDER_PATH = '/storage/v1/render/image/public/';

function isSupabasePublicUrl(url: string): boolean {
  return url.includes(SUPABASE_PUBLIC_PATH);
}

function buildSupabaseVariantUrl(
  url: string,
  { width, height, quality = 80, resize = 'cover', format }: ImageVariantOptions
): string {
  const parsed = new URL(url);
  const pathIndex = parsed.pathname.indexOf(SUPABASE_PUBLIC_PATH);

  if (pathIndex === -1) return url;

  const storagePath = parsed.pathname.slice(pathIndex + SUPABASE_PUBLIC_PATH.length);
  parsed.pathname = `${SUPABASE_RENDER_PATH}${storagePath}`;

  if (width) parsed.searchParams.set('width', String(width));
  if (height) parsed.searchParams.set('height', String(height));
  if (quality) parsed.searchParams.set('quality', String(quality));
  if (resize) parsed.searchParams.set('resize', resize);
  if (format) parsed.searchParams.set('format', format);

  return parsed.toString();
}

export function getImageVariantUrl(
  url: string | null | undefined,
  options: ImageVariantOptions
): string | undefined {
  if (!url) return undefined;
  if (!isSupabasePublicUrl(url)) return url;
  return buildSupabaseVariantUrl(url, options);
}

export function appendCacheVersion(url: string, version: string | number): string {
  const parsed = new URL(url);
  parsed.searchParams.set('v', String(version));
  return parsed.toString();
}
