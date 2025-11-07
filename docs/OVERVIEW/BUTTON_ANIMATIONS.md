# Button Press Animations - Implementation Guide

**Status**: ✅ In Progress
**Date**: November 4, 2025
**Goal**: Ensure all interactive buttons and TouchableOpacity components have consistent press animations

## Animation System

All buttons use **spring animations** with consistent parameters from `@constants/motion`:

```typescript
Animated.spring(scale, {
  toValue: motion.scale.buttonPress, // 0.97
  useNativeDriver: true,
  ...motion.spring.press, // speed: 50, bounciness: 0
}).start();
```

## Components with Animations ✅

### Base Components
- ✅ **Button** (`components/base/Button.tsx`) - All variants (primary, secondary, ghost, danger)
  - Uses spring animation with motion constants
  - Wraps TouchableOpacity in Animated.View

### Profile Components
- ✅ **ProfileScreen** (`components/profile/ProfileScreen.tsx`)
  - Upgrade button (left of settings)
  - Settings button
  - Share button
  - All use spring animations with scale 0.92

### Recipe Components
- ✅ **RecipeCard** (`components/recipe/RecipeCard.tsx`)
  - Uses `usePressFeedback` hook
  - Like, save, share, remix buttons

- ✅ **RecipeActions** (`components/recipe/RecipeActions.tsx`)
  - Start Cooking button
  - Remix button
  - Both use spring animations

## Reusable Hook

### `usePressFeedback()` Hook
Located in `hooks/useRecipeAnimations.ts`:

```typescript
const { animatedStyle, onPressIn, onPressOut } = usePressFeedback();

// Usage:
<Animated.View style={animatedStyle}>
  <TouchableOpacity
    onPressIn={onPressIn}
    onPressOut={onPressOut}
    onPress={handlePress}
  >
    {/* content */}
  </TouchableOpacity>
</Animated.View>
```

**Updated**: Now uses spring animations (matching Button component) instead of timing animations.

## Pattern for Adding Animations

### For New Components

1. **Import dependencies**:
```typescript
import { useRef } from 'react';
import { Animated } from 'react-native';
import { motion } from '@constants/motion';
```

2. **Create animation ref**:
```typescript
const buttonScale = useRef(new Animated.Value(1)).current;
```

3. **Create press handlers**:
```typescript
const handlePressIn = () => {
  Animated.spring(buttonScale, {
    toValue: motion.scale.buttonPress,
    useNativeDriver: true,
    ...motion.spring.press,
  }).start();
};

const handlePressOut = () => {
  Animated.spring(buttonScale, {
    toValue: 1,
    useNativeDriver: true,
    ...motion.spring.press,
  }).start();
};
```

4. **Wrap in Animated.View**:
```typescript
<Animated.View style={{ transform: [{ scale: buttonScale }] }}>
  <TouchableOpacity
    onPress={handlePress}
    onPressIn={handlePressIn}
    onPressOut={handlePressOut}
  >
    {/* content */}
  </TouchableOpacity>
</Animated.View>
```

### Alternative: Use `usePressFeedback` Hook

For simpler cases, use the reusable hook:

```typescript
import { usePressFeedback } from '@hooks';

const { animatedStyle, onPressIn, onPressOut } = usePressFeedback();

<Animated.View style={animatedStyle}>
  <TouchableOpacity
    onPress={handlePress}
    onPressIn={onPressIn}
    onPressOut={onPressOut}
  >
    {/* content */}
  </TouchableOpacity>
</Animated.View>
```

## Components That May Need Animations

### High Priority (Commonly Used)
- [ ] Tab navigation buttons (ProfileTabs, FeedTabs, CookbookTabs)
- [ ] Search bar buttons
- [ ] Filter/action buttons in cookbook
- [ ] Notification items
- [ ] Recipe card action buttons (like, save, share in RecipeCard)
- [ ] Header navigation buttons (back, close, etc.)

### Medium Priority
- [ ] Checkbox components
- [ ] Multi-select items
- [ ] Chip/Tag components
- [ ] Dropdown menu items
- [ ] Modal action buttons

### Lower Priority
- [ ] List item touchables
- [ ] Card components (if interactive)
- [ ] Form submit buttons (should use Button component)

## Motion Constants

From `constants/motion.ts`:

```typescript
motion.scale.buttonPress = 0.97  // Scale down on press
motion.spring.press = {
  speed: 50,
  bounciness: 0,
}
```

## Testing

When adding animations:
1. ✅ Verify animation triggers on press
2. ✅ Verify animation releases on release
3. ✅ Check disabled state doesn't animate
4. ✅ Ensure `useNativeDriver: true` for performance
5. ✅ Test on both iOS and Android

## Related Files

- `components/base/Button.tsx` - Base button component
- `hooks/useRecipeAnimations.ts` - `usePressFeedback` hook
- `constants/motion.ts` - Animation constants
- `components/profile/ProfileScreen.tsx` - Example implementation
- `components/recipe/RecipeActions.tsx` - Example implementation


