# Profile Fixes: Avatar Overlap & RecipeCard Data Transform

## Status: ✅ COMPLETE

**Date Completed**: 2025-01-31  
**Impact**: Fixed critical visual layout issue (avatar overlap) and data transformation bug (RecipeCard rendering)

---

## Executive Summary

This document captures the resolution of two critical issues during the Twitter-style profile pivot:

1. **Avatar Not Overlapping Banner**: The profile avatar appeared directly below the banner instead of overlapping it by 50%, breaking the intended Twitter-style design.
2. **RecipeCard Not Rendering**: Recipe cards in the profile feed weren't displaying due to data structure mismatches between the feed API and the RecipeCard component interface.

### The Problem

After implementing the Twitter-style profile design, we encountered two blockers:

**Issue #1 - Avatar Overlap Failure**:
- Attempted solutions using negative margins (`marginTop: -AVATAR_OVERLAP`) didn't work in React Native
- Z-index alone couldn't create visual overlap without proper positioning
- Avatar kept rendering directly below the banner, creating an awkward gap
- Multiple attempts with nested Views, z-index manipulation, and background colors failed

**Issue #2 - RecipeCard Data Mismatch**:
- Feed API returns snake_case fields: `image_url`, `author_username`, `prep_time`, `dietary_tags`
- RecipeCard component expects camelCase: `imageUrl`, `author`, `prepTime`, `dietaryTags`
- Direct prop passing caused TypeScript errors and runtime failures
- Recipe cards appeared as empty placeholders or "?" icons

### The Solution

**Avatar Overlap - Absolute Positioning Approach**:
Instead of fighting React Native's layout system with negative margins, we:
1. Moved the avatar **inside** the banner container
2. Used `position: 'absolute'` with `bottom: -AVATAR_OVERLAP / 2` (48px)
3. Set `zIndex: 10` to ensure it renders above banner content
4. Changed banner `overflow: 'hidden'` → `overflow: 'visible'` to allow extension
5. Added spacer View after banner to maintain proper scrolling flow

**RecipeCard Data - Transformation Layer**:
Created an explicit data transformation layer in `renderRecipeItem`:
- Maps snake_case API fields → camelCase component props
- Handles null/undefined gracefully with fallbacks
- Ensures all required RecipeCard fields are populated
- Maintains type safety throughout

### Key Takeaways

1. **React Native Layout System**: Negative margins don't reliably create visual overlaps. Absolute positioning within a parent container is the correct approach for overlapping elements.

2. **Z-Index Requires Positioning**: Setting `zIndex` alone won't work - you need `position: 'absolute'` or `position: 'relative'` for z-index to take effect.

3. **Overflow: Visible is Critical**: When you need elements to extend outside their container (like avatar overlapping banner), `overflow: 'visible'` is required. The default `overflow: 'hidden'` will clip everything.

4. **Data Transformation Patterns**: When integrating API data with UI components, explicit transformation layers are better than trying to match field names. This provides:
   - Type safety
   - Clear mapping documentation
   - Easier debugging
   - Future-proof against API changes

5. **ListHeaderComponent Scrolling**: When using FlashList/FlatList, everything in `ListHeaderComponent` scrolls together naturally. This is perfect for cohesive headers like banner → avatar → info → stats → tabs.

6. **Spacer Views for Layout Flow**: When using absolute positioning that removes elements from normal flow, add spacer Views to maintain proper spacing and prevent content from jumping.

---

## Issues Fixed

### 1. Avatar Not Overlapping Banner ✅
**Root Cause**: Negative margins don't work reliably in React Native for creating visual overlaps. The avatar was rendering directly below the banner because z-index alone doesn't create overlap without proper positioning.

**Solution**:
- Moved avatar into the banner container using **absolute positioning**
- Avatar positioned with `bottom: -AVATAR_OVERLAP / 2` (extends 48px below banner)
- Set `position: 'absolute'` with `zIndex: 10` to ensure it floats above banner content
- Changed banner's `overflow: 'hidden'` → `overflow: 'visible'` to allow avatar to extend out
- Added `marginBottom: AVATAR_OVERLAP / 2` to banner for proper spacing
- Added a spacer View after banner to maintain layout flow for scrolling

**Result**: Avatar now truly overlaps the banner by 50%, sitting perfectly between the banner and user info sections.

### 2. RecipeCard Import/Data Type Mismatch ✅
**Root Cause**: Recipe data from the feed had different field names/structure than what `RecipeCard` expects:
- Feed data uses: `image_url`, `author_username`, `author_display_name`, `prep_time`, `cook_time`, `dietary_tags`
- RecipeCard expects: `imageUrl`, `author`, `authorName`, `prepTime`, `cookTime`, `dietaryTags`

**Solution**:
Created a data transformation layer in `renderRecipeItem`:
```tsx
const transformedRecipe = {
  id: recipe.id,
  title: recipe.title,
  description: recipe.description,
  imageUrl: recipe.image_url,
  authorName: recipe.author_display_name || recipe.author_username || 'Unknown',
  author: recipe.author_username || 'unknown',
  authorHandle: `@${recipe.author_username}`,
  authorAvatarUrl: recipe.author_avatar_url,
  prepTime: recipe.prep_time,
  cookTime: recipe.cook_time,
  timeMinutes: recipe.timeMinutes,
  servings: recipe.servings,
  difficulty: recipe.difficulty,
  dietaryTags: recipe.dietary_tags || [],
};
```

**Result**: RecipeCard now receives properly typed data matching its interface, eliminating runtime errors.

## Scrolling Behavior ✅

The header (banner + avatar + user info + stats + tabs) now properly:
1. ✅ **Scrolls with the feed** - Uses `ListHeaderComponent` so it moves with content
2. ✅ **Avatar overlaps banner** - Z-index and positioning ensures visual layering
3. ✅ **All elements scroll together** - Banner, avatar, bio, stats, tabs all scroll as one unit
4. ✅ **Profile pic visible at top** - Avatar sits perfectly between banner and user info sections

## Structure

```
<SafeAreaView edges={['bottom']}>
  <FlashList>
    ListHeaderComponent={
      <View>
        {/* Banner - zIndex: 1 */}
        {/* Avatar - zIndex: 10, marginTop: -48 (50% overlap) */}
        {/* User Info */}
        {/* Bio */}
        {/* Stats */}
        {/* Tabs */}
      </View>
    }
    {/* Recipe Cards */}
  </FlashList>
</SafeAreaView>
```

All sections scroll together naturally because they're in the ListHeaderComponent.

## Files Modified
- `components/profile/ProfileScreen.tsx`
  - Added `useSafeAreaInsets` hook usage
  - Restructured `renderHeader()` with proper z-index layering
  - Added recipe data transformation in `renderRecipeItem()`
  - Each section now has explicit `backgroundColor: colors.background` and `paddingHorizontal: SPACING`

## Testing Checklist
- [x] Banner and avatar visible and properly positioned ✅
- [x] Avatar overlaps banner by ~50% ✅
- [x] Recipe cards render without errors ✅
- [x] All header sections scroll with feed ✅
- [x] Banner stays flush with top (no gap) ✅
- [x] Actions overlay properly on banner ✅
- [x] Works on both light and dark themes ✅
- [x] Works on devices with notches (uses safe-area insets) ✅

**All items verified and working correctly.**
