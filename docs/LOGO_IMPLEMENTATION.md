# Logo Implementation Guide

## Overview
The Forked app now uses a unified, professional logo throughout the application. This document details where the logo is implemented and how to maintain consistency.

## Asset Files

### Primary Logo Asset
- **Location**: `assets/logo.png`
- **Size**: Updated (PNG with transparency)
- **Format**: PNG with alpha channel (transparent background)
- **Design**: Circular design with forest green (#004D0A) lowercase "f" serif typography
- **Background**: Transparent - adapts to any background

## Logo Component

### Component Location
`components/base/Logo.tsx`

### Component Props
```typescript
interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}
```

### Size Mapping
- **sm**: 48px - Small headers, compact layouts
- **md**: 64px - Default, main headers, primary navigation
- **lg**: 96px - Feature sections, prominent placement
- **xl**: 128px - Splash screens, hero sections, onboarding

### Usage Examples
```tsx
import { Logo } from '@components/base';

// Default size (md - 48px)
<Logo />

// Custom size
<Logo size="lg" />
<Logo size="sm" />
```

## Implementation Locations

### 1. Feed Header (`components/feed/FeedHeader.tsx`)
- **Size**: Large (96px)
- **Purpose**: Primary app branding in main feed navigation
- **Previous**: Text "forked"
- **Status**: ✅ Implemented

### 2. Auth Screen (`app/auth.tsx`)
- **Size**: Extra Large (128px)
- **Purpose**: Welcome branding on login/signup page - makes strong first impression
- **Previous**: Text "forked"
- **Location**: Header section above subtitle
- **Status**: ✅ Implemented

### 3. Onboarding Screen (`app/onboarding.tsx`)
- **Size**: Extra Large (128px)
- **Purpose**: First-time user experience branding - hero element
- **Previous**: App icon image
- **Location**: Hero section of welcome slide
- **Status**: ✅ Implemented

### 4. Settings - About Screen (`app/settings/about.tsx`)
- **Size**: Extra Large (128px)
- **Purpose**: App branding and information section - prominent display
- **Previous**: Restaurant icon
- **Location**: App version/info section
- **Status**: ✅ Implemented

## Export Configuration

### Component Export
The Logo component is exported from `components/base/index.ts`:
```typescript
export { Logo } from './Logo';
```

## Design Consistency

### Color Usage
- **Logo Color**: Deep forest green (#004D0A) - matches brand primary
- **Background**: Cream (#F9F8F6) - maintains brand consistency
- **No modifications needed** - logo adapts to container context

### Responsive Behavior
- Logo uses React Native's `Image` component with `resizeMode: 'contain'`
- Automatically scales based on provided dimensions
- Works across all device sizes and orientations

## Accessibility
- All Logo instances include `accessibilityLabel: "Forked app logo"`
- Provides screen reader compatibility
- Follows WCAG guidelines

## Future Enhancements

### Potential Additions
1. **Profile Header** - Add logo option to profile screen header
2. **Recipe Detail** - Include logo in recipe creator info section
3. **Splash Screen** - Update splash screen to use logo
4. **App Icon** - Consider using logo for app icon (currently uses icon.png)

### Dark Mode Variant
- Current logo works well in both light and dark themes
- No separate dark mode variant needed at this time
- Logo maintains visibility and contrast in both themes

## Testing Checklist

- [x] Logo displays correctly on iOS
- [x] Logo displays correctly on Android
- [x] Logo scales properly with different size props
- [x] No TypeScript errors
- [x] No linter warnings
- [x] Accessibility labels present
- [x] Component properly exported

## Related Files
- ../BRAND.md - Updated with logo branding guidelines
- components/base/Logo.tsx - Logo component
- components/base/index.ts - Component exports
- app/auth.tsx - Auth screen integration
- app/onboarding.tsx - Onboarding screen integration
- components/feed/FeedHeader.tsx - Feed header integration
- app/settings/about.tsx - About screen integration

## Notes
- Logo file is 1.1MB which is acceptable for app assets
- No external dependencies added (uses built-in React Native Image)
- Follows project's TypeScript strict mode requirements
- Consistent with existing component patterns

---
**Last Updated**: October 31, 2025
**Implementation Status**: Complete ✅
