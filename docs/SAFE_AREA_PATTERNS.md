# Safe Area Patterns for iOS

## Overview

This document defines the approved safe-area patterns for screens in the Forked app to ensure proper spacing on all iOS devices, including those with Dynamic Island (iPhone 14+ Pro), notch (iPhone 12/13), and older devices.

---

## Approved Pattern: Pattern A (Auto-Adjust)

This is the **recommended pattern** for all tab screens and most full-screen layouts.

### Configuration

```tsx
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  
  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <StatusBar style="dark" hidden={false} translucent={false} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 16 }
          ]}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
        >
          {/* Content */}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
```

### Key Requirements

- **SafeAreaView** with `edges={['top','bottom']}`
- **ScrollView** with `contentInsetAdjustmentBehavior="automatic"`
- **NO manual paddingTop** in `contentContainerStyle`
- **StatusBar** with `translucent={false}`
- Use `insets.bottom` for bottom padding only

### Why This Works

- iOS automatically adjusts scroll content insets based on safe area
- Works correctly with Dynamic Island, notch, and non-notch devices
- No device-specific logic or magic numbers needed
- Handles keyboard appearance gracefully

---

## Alternative Pattern: Pattern B (Manual Insets)

Use this pattern **only if** Pattern A causes issues with navigator interference or specific layout requirements.

### Configuration

```tsx
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  
  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <StatusBar style="dark" hidden={false} translucent={false} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { 
              paddingTop: insets.top + 8,
              paddingBottom: insets.bottom + 16 
            }
          ]}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
        >
          {/* Content */}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
```

### Key Requirements

- **contentInsetAdjustmentBehavior="never"** (disables automatic adjustment)
- **Explicit paddingTop** using `insets.top + offset`
- Takes full control of safe area padding

### Why This Works

- Avoids potential navigator conflicts
- Explicit control over all spacing
- Still scales correctly with all device types
- No magic numbers (uses dynamic insets)

---

## Typography Safety Rules

To prevent text clipping (especially on Dynamic Island devices):

### Rule 1: Never Set lineHeight < fontSize

**Bad:**
```tsx
<Text size="xxl" style={{ lineHeight: 31.2 }}>  {/* fontSize=32, lineHeight=31.2 ❌ */}
  Header Text
</Text>
```

**Good:**
```tsx
<Text size="xxl">  {/* Uses typography system: lineHeight=40 ✓ */}
  Header Text
</Text>
```

### Rule 2: Use Typography Constants

Always prefer the typography system constants over inline overrides:

```tsx
// constants/typography.ts
export const lineHeight = {
  xs: 16,    // 12 * 1.33 ✓
  sm: 20,    // 14 * 1.43 ✓
  base: 24,  // 16 * 1.5 ✓
  lg: 28,    // 18 * 1.56 ✓
  xl: 32,    // 24 * 1.33 ✓
  xxl: 40,   // 32 * 1.25 ✓
} as const;
```

All lineHeight values are ≥ fontSize × 1.25 to ensure safe rendering.

### Rule 3: Safety Guard in Text Component

The base `Text` component includes a safety guard to prevent clipping:

```tsx
// components/base/Text.tsx
const safeLineHeight = Math.max(lineHeight[size], fontSize[size] * 1.25);
```

This ensures that even if inline styles attempt to override lineHeight, the minimum safe ratio is maintained.

---

## Testing Protocol

### Device Test Matrix

Always test on these device types:

1. **With Dynamic Island**: iPhone 14 Pro, 15 Pro, 16 Pro
   - Expected `insets.top`: 59-64
   - Expected `insets.bottom`: 34

2. **With Notch**: iPhone 12/13 Pro
   - Expected `insets.top`: 47
   - Expected `insets.bottom`: 34

3. **Without Notch**: iPhone SE, 11
   - Expected `insets.top`: 20
   - Expected `insets.bottom`: 0 (or home indicator)

### Debug Overlay

In development mode, you can use this debug overlay to verify insets:

```tsx
{__DEV__ && (
  <View style={{ 
    backgroundColor: 'rgba(255,0,0,0.3)', 
    height: insets.top, 
    marginBottom: 8 
  }}>
    <Text style={{ fontSize: 10 }}>
      Top: {insets.top}, Bottom: {insets.bottom}
    </Text>
  </View>
)}
```

### Visual Checks

1. Header text baseline sits ≥8pt below safe area top edge
2. No clipping during scroll or keyboard appearance
3. Tab bar not hidden by home indicator
4. No excessive gaps on non-notch devices

---

## Common Issues & Solutions

### Issue: Header clips under Dynamic Island

**Cause**: Inline `lineHeight < fontSize` on header text

**Solution**: Remove inline lineHeight override, use typography constants

```tsx
// Before
<Text size="xxl" style={{ lineHeight: 31.2 }}>Header</Text>

// After
<Text size="xxl">Header</Text>
```

### Issue: Content starts too low on older devices

**Cause**: Double safe-area padding (navigator + manual)

**Solution**: Use Pattern A with `contentInsetAdjustmentBehavior="automatic"`

### Issue: Keyboard covers input field

**Cause**: Missing or incorrect KeyboardAvoidingView

**Solution**: Ensure KeyboardAvoidingView wraps ScrollView with `behavior="padding"` on iOS

---

## Navigator Configuration

### Root Layout

Ensure single `SafeAreaProvider` at root:

```tsx
// app/_layout.tsx
<SafeAreaProvider>
  <Stack screenOptions={{ headerShown: false }}>
    {/* Routes */}
  </Stack>
</SafeAreaProvider>
```

### Tab Layout

No nested `SafeAreaProvider`, disable headers:

```tsx
// app/(tabs)/_layout.tsx
<Tabs
  screenOptions={{
    headerShown: false,
    // ... tab bar config
  }}
>
  {/* Tabs */}
</Tabs>
```

---

## References

- [React Native Safe Area Context](https://github.com/th3rdwave/react-native-safe-area-context)
- [Apple Human Interface Guidelines - Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- [iOS Safe Area Guide](https://developer.apple.com/documentation/uikit/uiview/positioning_content_relative_to_the_safe_area)

---

## Modal-Specific Pattern (New)

For full-screen modals (SearchModal, etc.), use a simplified Pattern A variant:

### Configuration for Modals

```tsx
import { Modal, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

<Modal
  visible={isVisible}
  animationType="slide"
  presentationStyle="fullScreen"
  onRequestClose={onClose}
>
  <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
    <StatusBar translucent={false} />
    
    {/* Header with close button */}
    <View style={{ 
      flexDirection: 'row', 
      alignItems: 'center', 
      paddingHorizontal: 20, 
      paddingVertical: 16 
    }}>
      <Text size="lg" weight="semibold">Modal Title</Text>
      <View style={{ flex: 1 }} />
      
      {/* Critical: hitSlop ensures tappability */}
      <TouchableOpacity
        onPress={onClose}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Close modal"
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        style={{ padding: 8 }}
      >
        <Ionicons name="close" size={24} color={colors.text} />
      </TouchableOpacity>
    </View>
    
    <ScrollView contentInsetAdjustmentBehavior="automatic">
      {/* Content */}
    </ScrollView>
  </SafeAreaView>
</Modal>
```

### Key Differences from Screen Pattern

- `edges={['top']}` only (Modal handles bottom automatically)
- `hitSlop` minimum 12pt for close button (critical on DI devices)
- Must wire `onRequestClose` to close handler
- No nested SafeAreaView conflicts (Modal is root)

### Examples

✅ **Correct Modal Implementation:**
- `components/search/SearchModal.tsx` (lines 58-95)

---

## Changelog

- **2025-01-17**: Added Modal-Specific Pattern with hitSlop requirements
- **2025-10-16**: Initial documentation - Pattern A approved for all tab screens
- **2025-10-16**: Added Typography Safety Rules and lineHeight guard

