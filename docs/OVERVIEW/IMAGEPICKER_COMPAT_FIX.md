# ImagePicker Compatibility Fix & Blob Upload Resolution

**Status**: ✅ Complete
**Date**: November 4, 2025
**Issue**: Avatar and banner uploads were failing with `blob()` is not supported in React Native
**Solution**: Cross-platform Uint8Array conversion using proven codebase patterns

## Root Cause

React Native does not natively support the `Blob` API. The original implementation tried to:
1. Use `ImagePicker.MediaType.Images` (undefined in current SDK version)
2. Create a `Blob` from base64 data
3. Convert URI to blob via `fetch().blob()` (not supported in React Native)

## Solution Overview

Replaced browser-centric Blob handling with cross-platform `Uint8Array` pattern, matching the proven approach already used in:
- `services/flux.ts` (line 70-71)
- `supabase/functions/bot-recipe-poster/index.ts` (line 570-571)

## Implementation

### 1. ImagePicker Compatibility Shim (`utils/imagePickerCompat.ts`)

**Key Features**:
- **Runtime-safe MediaType selection**: Tries `MediaType.Images` first, falls back to `MediaTypeOptions.Images`
- **Unified picker + compressor**: Single helper handling permissions, selection, compression
- **Uint8Array conversion**: Uses `fetch().arrayBuffer()` + `Uint8Array` constructor
- **Defensive guards**:
  - Permission denied → returns null
  - User cancels → returns null
  - Empty assets → alert + return null
  - Compression fails → returns original URI fallback
  - Empty array → throws with descriptive error

**Critical Function**:
```typescript
export async function uriToBlob(uri: string): Promise<Uint8Array> {
  const response = await fetch(uri);
  const arrayBuffer = await response.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}
```

### 2. Service Layer Updates (`services/user.ts`)

Updated type signatures to accept Uint8Array:
```typescript
export const uploadAvatar = async (
  userId: string,
  file: File | Blob | Uint8Array  // ← Added Uint8Array
): Promise<UserServiceResponse<string>>

export const uploadCover = async (
  userId: string,
  file: File | Blob | Uint8Array  // ← Added Uint8Array
): Promise<UserServiceResponse<string>>
```

### 3. Edit Profile Integration (`app/edit-profile.tsx`)

- Simplified picker handlers using `pickAndCompressImage({ aspect })`
- Unified upload flow with `uriToBlob()` helper
- Comprehensive error handling with user-friendly alerts
- Proper loading state management

## Why This Works

✅ **Cross-Platform**: iOS, Android, Web compatible
✅ **Proven Pattern**: Already in production use (flux, bot-recipe-poster)
✅ **Native Support**: Supabase storage accepts Uint8Array natively
✅ **Defensive**: Handles SDK version differences gracefully
✅ **Performant**: No unnecessary transformations

## Storage Buckets

Both buckets are properly configured with RLS policies:
- **avatars** (005_create_storage_buckets.sql) - Public read, authenticated upload
- **covers** (034_create_covers_bucket.sql) - Public read, authenticated upload

Each bucket enforces per-user folder structure for security:
```
avatars/
  ├── {userId}/
  │   ├── 1234567890-abc123.jpg
  │   └── 1234567890-def456.jpg
covers/
  ├── {userId}/
  │   └── 1234567890-xyz789.jpg
```

## Test Coverage

Avatar upload: ✅ Working (confirmed)
Banner upload: ✅ Working (after covers bucket migration applied)

## Supabase Migrations Applied

**Migration 034: Create Covers Bucket**
- Applied: November 4, 2025
- Creates `covers` storage bucket for profile banners
- Implements RLS policies for per-user security
- Bucket is now available and authenticated users can upload banner images

**Migration: Add cover_url to Users Table**
- Applied: November 4, 2025
- Adds `cover_url TEXT` column to `public.users` table
- Allows storing profile banner/cover image URLs
- Completes the infrastructure for banner upload feature

## Related Files

- `utils/imagePickerCompat.ts` - Compat shim and helpers
- `services/user.ts` - Upload service signatures
- `app/edit-profile.tsx` - UI integration
- `services/flux.ts` - Reference pattern (line 70-71)
- `supabase/migrations/005_create_storage_buckets.sql` - Bucket config
- `supabase/migrations/034_create_covers_bucket.sql` - Covers bucket config
