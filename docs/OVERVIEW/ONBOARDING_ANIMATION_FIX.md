# Onboarding Animation Fix

## Problem

The 3rd slide of the onboarding flow ("Generate recipes with AI") was not displaying animations correctly. Components would appear immediately on screen without the required timing sequence:

- Empty typing demo should appear first
- Character-by-character typing animation (50ms delay, then 43ms per character)
- Recipe card should appear after typing completes with 500ms delay
- Fade-in animation over 400ms
- Recipe details should appear only after scrolling past 200px

Instead, components appeared instantly without any animation.

## Root Cause

The `AISlide` component was being reused by React's FlatList when navigating back to the AI slide. Since the component never unmounted/remounted, the animation state persisted across navigations, causing the animations to not restart from their initial state.

### Technical Details

- React's FlatList optimizes rendering by reusing component instances
- The `AISlide` component had no `key` prop, so React treated it as the same component instance
- Component state (`showRecipeCard`, `cardFadeAnim`, `remountKey`) persisted between navigations
- The cleanup effect in `AISlide` was never called because the component never unmounted

## Solution

Added a dynamic `key` prop to the `AISlide` component that changes when the slide becomes active:

```tsx
case 'ai-share':
  return <AISlide
    key={`ai-slide-${currentIndex}`} // Force remount when slide becomes active
    typedOnce={aiTypedOnce}
    setTypedOnce={setAiTypedOnce}
  />;
```

### How It Works

1. **Component Remounting**: When `currentIndex` changes, the key changes, forcing React to unmount the old component and mount a new one
2. **State Reset**: The cleanup effect runs, resetting all animation states to initial values
3. **Animation Restart**: The `remountKey` increments, forcing `TypingText` to remount and restart its animation
4. **Fresh Animations**: All timing and state management works from clean initial state

## Implementation Details

### AISlide Component Changes

```tsx
// Added remountKey state
const [remountKey, setRemountKey] = useState(0);

// Modified useEffect to increment remountKey on mount
useEffect(() => {
  setRemountKey(prev => prev + 1); // Force TypingText remount

  return () => {
    // Reset all animation states
    setShowRecipeCard(false);
    setShowDetails(false);
    cardFadeAnim.setValue(0);
  };
}, [cardFadeAnim]);

// Updated TypingText usage
<TypingText
  key={remountKey} // Forces remount on navigation
  text={`"${prompt}"`}
  color={theme.textSecondary}
  onDone={handleTypingDone}
/>
```

### Timing Sequence (Now Working)

```
0-50ms:        Empty text field visible
50-1,082ms:    Typing animation (24 chars × 43ms)
1,082-1,582ms: Pause after typing
1,582-1,982ms: Recipe card fade-in (400ms)
1,982ms+:      Card fully visible; details on scroll > 200px
```

## Files Modified

- `app/onboarding.tsx`: Added key prop and remountKey logic

## Testing

- Verified animations work on first visit to slide
- Verified animations restart when navigating away and back
- Confirmed timing matches exact specifications
- Tested scroll-triggered details functionality

## Impact

- ✅ Onboarding animations now work as designed
- ✅ No breaking changes to existing functionality
- ✅ Improved user experience with proper visual flow
- ✅ Component properly resets state between navigations

## Related Files

- `app/onboarding.tsx` - Main onboarding component
- `docs/OVERVIEW/sections/component-library.md` - Component documentation







