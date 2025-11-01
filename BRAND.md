# Forked Brand Guidelines

Complete branding and styling information for the Forked app.

## Brand Identity

- **App Name**: `forked`
- **Version**: `1.0.0`
- **Bundle Identifier**: `com.forked.app`
- **Scheme**: `forked`

## Logo & Visual Identity

### Logo Design
- **Asset Location**: `assets/logo.png`
- **Component**: `Logo` component in `components/base/Logo.tsx`
- **Primary Usage**: App header, navigation, branding elements
- **Style**: Circular design with green serif lowercase "f"
- **Color**: Deep forest green (#004D0A)
- **Background**: Transparent - adapts seamlessly to any background

### Logo Sizing Guidelines
- **Small (sm)**: 48px - Use in sidebars, small headers
- **Medium (md)**: 64px - Default for main headers, primary navigation
- **Large (lg)**: 96px - Feature sections, prominent placement
- **Extra Large (xl)**: 128px - Splash screens, onboarding, hero sections

### Logo Placement
- **Feed Header**: Primary navigation (md size)
- **Auth Screen**: Welcome/login header (md size)
- **Onboarding**: Welcome slide (lg size)
- **Profile Screen**: Consider adding to header for branding
- **Settings**: Include in about section

## Color Palette

### Light Theme

#### Background Colors
- **Background**: `#F9F5EC` - Warm cream background
- **Background Secondary**: `#FFFFFF` - Pure white
- **Card Background**: `#F9F5EC` - Matching warm cream

#### Text Colors
- **Text Primary**: `#333333` - Dark gray for primary text
- **Text Secondary**: `#666666` - Medium gray for secondary text
- **Text Tertiary**: `#999999` - Light gray for tertiary text

#### Brand Colors
- **Brand Primary Dark**: `#004D0A` - Deep forest green (primary brand color)
- **Brand Primary Light**: `#008F13` - Medium green
- **Accent Primary**: `#004D0A` - Same as brand primary dark
- **Accent Secondary**: `#008F13` - Same as brand primary light
- **Focus Border**: `#004A09` - Darker green for focus states

#### Border & Divider Colors
- **Border**: `#CFCFCF` - Medium gray border
- **Border Light**: `#F0F0F0` - Light gray border
- **Divider**: `#EAEAEA` - Light divider

#### Status Colors
- **Success**: `#004D0A` - Deep green (same as brand primary)
- **Error**: `#D97979` - Soft red/pink
- **Warning**: `#E8B563` - Warm amber/yellow
- **Info**: `#7AB8D8` - Light blue

#### UI Element Colors
- **Card**: `#FFFFFF` - White card background
- **Card Shadow**: `rgba(0, 0, 0, 0.08)` - Subtle shadow
- **Overlay**: `rgba(0, 0, 0, 0.3)` - Dark overlay for modals

### Dark Theme

#### Background Colors
- **Background**: `#1A1A1A` - Very dark gray/black
- **Background Secondary**: `#242424` - Dark gray
- **Card Background**: `#1F1F1F` - Slightly lighter dark gray

#### Text Colors
- **Text Primary**: `#F9F8F6` - Warm off-white
- **Text Secondary**: `#CCCCCC` - Light gray
- **Text Tertiary**: `#999999` - Medium gray

#### Brand Colors
- **Brand Primary Dark**: `#004D0A` - Deep forest green (same as light theme)
- **Brand Primary Light**: `#008F13` - Medium green (same as light theme)
- **Accent Primary**: `#004D0A`
- **Accent Secondary**: `#008F13`
- **Focus Border**: `#004A09`

#### Border & Divider Colors
- **Border**: `#2A2A2A` - Dark gray border
- **Border Light**: `#333333` - Slightly lighter dark gray
- **Divider**: `#2A2A2A` - Same as border

#### Status Colors
- **Success**: `#004D0A` - Deep green
- **Error**: `#D97979` - Soft red/pink
- **Warning**: `#E8B563` - Warm amber/yellow
- **Info**: `#7AB8D8` - Light blue

#### UI Element Colors
- **Card**: `#242424` - Dark gray card background
- **Card Shadow**: `rgba(0, 0, 0, 0.3)` - Stronger shadow for dark theme
- **Overlay**: `rgba(0, 0, 0, 0.5)` - Darker overlay for modals

## Typography

### Font Family
**DM Sans** - Modern, clean sans-serif typeface

#### Font Weights
- **Regular**: `DMSans_400Regular` - Body text, paragraphs
- **Medium**: `DMSans_500Medium` - Buttons, emphasis
- **Bold**: `DMSans_700Bold` - Headings, strong emphasis
- **Semibold**: Alias for `DMSans_700Bold`

### Font Size Scale

| Size | Font Size (px) | Line Height (px) | Use Case |
|------|----------------|------------------|----------|
| `xs` | 12 | 16 | Small labels, captions |
| `sm` | 14 | 20 | Secondary text, metadata |
| `base` | 16 | 24 | Body text, paragraphs (default) |
| `lg` | 18 | 28 | Subheadings, emphasized text |
| `xl` | 24 | 32 | Section headings |
| `xxl` | 32 | 40 | Large headings, hero text |

### Typography Guidelines
- Use lowercase text for brand consistency (when using `lowercase` prop on `Text` component)
- Minimum line height should be `fontSize * 1.25` to prevent glyph clipping
- Text component ensures safe line heights automatically

## Spacing System

Uses an **8pt grid system** for consistent spacing throughout the app.

### Base Spacing Scale

| Token | Value (px) | Use Case |
|-------|------------|----------|
| `xs` | 4 | Tight spacing, icon padding |
| `sm` | 8 | Small gaps, compact layouts |
| `md` | 16 | Standard spacing, default margins |
| `lg` | 24 | Section spacing, large gaps |
| `xl` | 32 | Page margins, major spacing |
| `xxl` | 40 | Large page margins, hero spacing |

### Recipe-Specific Spacing

Recipe components use a slightly different spacing scale:

| Token | Value (px) | Use Case |
|-------|------------|----------|
| `xs` | 6 | Tight recipe spacing |
| `sm` | 10 | Small recipe gaps |
| `md` | 12 | Standard recipe spacing |
| `lg` | 16 | Recipe section spacing |
| `xl` | 20 | Large recipe gaps |
| `xxl` | 28 | Major recipe spacing |

## Border Radius

### Standard Border Radius
- **Card**: `8px` - Default card corner radius
- **Button**: `24px` - Fully rounded buttons (pill shape)

### Recipe-Specific Border Radius

| Token | Value (px) | Use Case |
|-------|------------|----------|
| `sm` | 8 | Small elements, chips |
| `md` | 12 | Medium elements, inputs |
| `lg` | 16 | Large elements, cards |
| `xl` | 24 | Extra large elements, buttons |

## Shadows & Elevation

### Card Shadows

#### Light Theme
- **Opacity**: `0.08`
- **Radius**: `12px`
- **Elevation**: `2` (Android)

#### Dark Theme
- **Opacity**: `0.3`
- **Radius**: `12px`
- **Elevation**: `2` (Android)

### Primary Button Shadow (Light Theme)
- **Color**: `#000000`
- **Offset**: `{ width: 0, height: 2 }`
- **Opacity**: `0.06`
- **Radius**: `8px`
- **Elevation**: `2` (Android)

## Motion & Animation

### Press Animations

#### Scale Values
- **Button Press**: `0.97` - Slight scale down on press
- **Chip Press**: `0.96` - Slightly more scale down
- **Card Press**: `0.98` - Subtle scale down

### Animation Durations

| Token | Duration (ms) | Use Case |
|-------|--------------|----------|
| `fast` | 80 | Quick interactions, border fades |
| `quick` | 150 | Chip animations, quick feedback |
| `medium` | 250 | Shadow fades, card transitions |
| `normal` | 300 | Standard transitions |
| `slow` | 500 | Longer animations, complex transitions |

### Spring Configurations

#### Press Animation
- **Speed**: `50`
- **Bounciness**: `0` - No bounce, smooth scale

#### Bounce Animation
- **Speed**: `40`
- **Bounciness**: `4` - Subtle bounce effect

### Specific Animation Durations

| Animation | Duration (ms) |
|-----------|---------------|
| Border Fade In | 80 |
| Chip Bounce | 150 |
| Shadow Fade In | 250 |
| Card Fade In | 300 |

## Component Styling

### Buttons

#### Variants
- **Primary**: Dark green background (`#004D0A`), white text, with shadow
- **Secondary**: White/light background, bordered, colored text
- **Ghost**: Transparent background, bordered, colored text
- **Danger**: Error color background, white text

#### Sizes
- **Small (`sm`)**: 8px vertical, 16px horizontal padding, 14px text, 16px icons
- **Medium (`md`)**: 12px vertical, 24px horizontal padding, 16px text, 20px icons (default)
- **Large (`lg`)**: 16px vertical, 32px horizontal padding, 18px text, 24px icons

#### Specifications
- **Border Radius**: `24px` (fully rounded)
- **Minimum Height**: `48px` (accessibility requirement)
- **Animation**: Scale down to `0.97` on press with spring animation
- **Font Weight**: Medium (`DMSans_500Medium`)

### Text Component

#### Props
- **size**: `xs` | `sm` | `base` | `lg` | `xl` | `xxl` (default: `base`)
- **weight**: `regular` | `medium` | `bold` (default: `regular`)
- **lowercase**: `boolean` - Forces lowercase for brand consistency
- **color**: Tailwind class or custom color string

#### Usage
Always use the `Text` component from `components/base/Text` for consistent typography. It automatically handles safe line heights and font loading.

## Assets

**Current Status**: Using placeholder circular "F" logo across all branding until final assets are developed. This provides a consistent visual identity while focusing on core functionality.

**Implementation**: All required assets (icon.png, splash-icon.png, adaptive-icon.png, notification-icon.png, favicon.png) are already created with the circular "F" design.

---



### Core App Assets

#### Placeholder Logo Specification
**Current Implementation**: Italicized "F" in a circle
- **Typography**: DM Sans, italic style
- **Background**: Circular with warm off-white (#F9F8F6) background
- **Foreground**: Deep forest green (#004D0A)
- **Purpose**: Temporary placeholder while final branding assets are developed

#### App Icons & Branding (Placeholder Implementation)
| Asset | Path | Sizes Needed | Current Implementation |
|-------|------|-------------|----------------------|
| App Icon | `./assets/icon.png` | 20, 29, 40, 60, 76, 83.5, 1024px | Italic "F" in circle |
| Adaptive Icon | `./assets/adaptive-icon.png` | 1024x1024px | Italic "F" in circle (Android adaptive) |
| Splash Screen Icon | `./assets/splash-icon.png` | 2048px+ | Italic "F" in circle |
| Notification Icon | `./assets/notification-icon.png` | 96x96px | Italic "F" in circle |
| Favicon | `./assets/favicon.png` | 16, 32, 48, 64px | Italic "F" in circle |

#### Icon Specifications
- **Splash Background Color**: `#F9F8F6` (warm off-white)
- **Notification Color**: `#F9F8F6` (warm off-white)
- **Current Style**: Simple circular logo with italic "F"
- **Format**: PNG with transparent background where applicable
- **Future Style**: Cooking-themed, warm green colors, fork/spoon motif

### Onboarding Graphics

#### Current Placeholder Implementation
**Status**: Using simple icon-based placeholders until final illustrations are developed
- **Welcome Slide**: Circular "F" logo (already implemented)
- **Other Slides**: Ionicons with consistent styling
- **Interactive Elements**: Text-based or simple icon implementations

#### Future Slide Illustrations (To Be Developed)
| Asset | Size | Use Case |
|-------|------|----------|
| Welcome Hero | 300-500px width | Large welcoming cooking illustration |
| AI Chef Illustration | 300-500px width | Robot/AI character with chef hat |
| Community Illustration | 300-500px width | People sharing recipes, diverse group |
| Notification Bell Illustration | 300-500px width | Animated notification bell |
| Launch Rocket Illustration | 300-500px width | Rocket taking off for "get started" |

#### Interactive Elements (Current Implementation)
| Asset | Size | Current Implementation |
|-------|------|----------------------|
| Typing Animation Graphics | 200-300px | Text-based typing animation (already implemented) |
| Recipe Card Mockups | 320px width | Actual RecipeCard components with sample data |
| Profile Avatars | 40-60px | Generic circular placeholders |

### Empty State Illustrations

#### Current Placeholder Implementation
**Status**: Using Ionicons with EmptyState component until final illustrations are developed
- **Implementation**: Simple icon + descriptive text combination
- **Styling**: Consistent with brand colors and typography

#### Cookbook Tab (Current Implementation)
| Asset | Size | Current Implementation |
|-------|------|----------------------|
| Empty Drafts Illustration | 200-300px | Ionicons document icon + "no drafts yet" text |
| Empty Published Illustration | 200-300px | Ionicons book icon + "no published recipes yet" text |
| No Liked Recipes Illustration | 200-300px | Ionicons heart icon + empty state text |

#### Feed Tab (Current Implementation)
| Asset | Size | Current Implementation |
|-------|------|----------------------|
| No Following Illustration | 200-300px | Ionicons people icon + empty state text |
| No For You Content | 200-300px | Ionicons time icon + empty state text |

#### Create Tab (Current Implementation)
| Asset | Size | Current Implementation |
|-------|------|----------------------|
| No Trending Recipes Illustration | 200-300px | Emoji 🍴 + "No trending recipes yet" text |
| Quota Exceeded Illustration | 200-300px | Ionicons warning icon + quota message |

#### Profile Tab (Current Implementation)
| Asset | Size | Current Implementation |
|-------|------|----------------------|
| No Recipes Illustration | 200-300px | Ionicons restaurant icon + empty state text |
| No Activity Illustration | 200-300px | Ionicons calendar icon + empty state text |

#### Future Empty State Illustrations (To Be Developed)
| Asset | Size | Planned Design |
|-------|------|--------------|
| Empty Drafts Illustration | 200-300px | Chef writing recipes, empty notebook |
| Empty Published Illustration | 200-300px | Chef sharing recipes, empty cookbook |
| No Liked Recipes Illustration | 200-300px | Heart with empty plate |
| No Following Illustration | 200-300px | Person looking for friends, empty feed |
| No For You Content | 200-300px | Hourglass or waiting illustration |
| No Trending Recipes Illustration | 200-300px | Trending arrow with question mark |
| Quota Exceeded Illustration | 200-300px | Hourglass with lock or limit icon |
| No Recipes Illustration | 200-300px | Empty chef hat or plate |
| No Activity Illustration | 200-300px | Calendar with no events |

### Recipe-Related Graphics

#### Recipe Cards
| Asset | Size | Use Case |
|-------|------|----------|
| Recipe Image Placeholder | 300-400px | Generic food plate silhouette |
| Difficulty Icons | 24-32px | Easy/Medium/Hard visual indicators |
| Cuisine Type Icons | 24-32px | Italian, Mexican, Asian flags/emblems |
| Dietary Tag Icons | 24-32px | Vegan, Gluten-Free, Keto badges |

#### Cooking Interface
| Asset | Size | Use Case |
|-------|------|----------|
| Timer Icons | 24-48px | Various clock states (running, paused, finished) |
| Step Checkmarks | 20-24px | Animated completion indicators |
| Ingredient Checkboxes | 20-24px | Custom styled checkboxes |
| Cooking Progress Indicators | Variable | Step-by-step progress bars |

### Profile & Social Graphics

#### Profile Elements
| Asset | Size | Use Case |
|-------|------|----------|
| Default Avatar Placeholder | 60-100px | Generic chef silhouette |
| Profile Badges | 24-32px | Achievement/medal icons |
| Follower/Following Icons | 20-24px | Social connection graphics |

#### Social Features
| Asset | Size | Use Case |
|-------|------|----------|
| Like/Heart Icons | 20-32px | Multiple states (empty, filled, animated) |
| Comment Icons | 20-24px | Speech bubble variations |
| Share Icons | 20-24px | Arrow/send symbols |
| Save/Bookmark Icons | 20-24px | Bookmark variations |

### Settings & Utility Graphics

#### Settings Icons
| Asset | Size | Use Case |
|-------|------|----------|
| Profile Settings Icon | 20-24px | User silhouette with gear |
| Notifications Icon | 20-24px | Bell with customization |
| Privacy Icon | 20-24px | Shield/lock symbol |
| Security Icon | 20-24px | Key or secure lock |
| Account Icon | 20-24px | Person with settings |

#### Status & Feedback
| Asset | Size | Use Case |
|-------|------|----------|
| Success Checkmarks | 20-32px | Green check animations |
| Error/Exclamation Icons | 20-24px | Warning triangles |
| Loading Spinners | 24-48px | Custom branded loading animations |
| Offline Mode Icon | 20-24px | Disconnected/cloud icon |

### Animation Assets

#### Lottie Animations
| Asset | Path | Use Case |
|-------|------|----------|
| Checkbox Check | `./assets/animations/checkbox-check.json` | Lottie animation for checked state |
| Checkbox Uncheck | `./assets/animations/checkbox-uncheck.json` | Lottie animation for unchecked state |
| Button Press Feedback | `./assets/animations/button-press.json` | Subtle scale/press animations |
| Recipe Generation Loading | `./assets/animations/recipe-loading.json` | Cooking-themed loading animation |
| Success Celebrations | `./assets/animations/success-celebration.json` | Confetti or sparkles for achievements |

#### Custom Animations Needed
| Asset | Type | Use Case |
|-------|------|----------|
| Onboarding Transitions | CSS/React Native | Smooth slide transitions |
| Recipe Card Reveals | CSS/React Native | Fade-in with subtle bounce |
| Loading States | CSS/React Native | Cooking-themed progress indicators |

### Marketing & Promotional Graphics

#### Current Implementation Status
**Status**: Using placeholder circular "F" logo for all marketing assets until final branding is developed
- **App Store**: Placeholder logo for submission
- **Social Media**: Circular "F" logo on brand colors
- **Web Assets**: Consistent circular logo usage

#### App Store Assets (Current Implementation)
| Asset | Size | Current Implementation |
|-------|------|----------------------|
| App Store Screenshots | Various (iOS/Android specs) | App screenshots with circular "F" logo in UI |
| App Store Icon | 1024x1024px | Circular "F" logo for submission |
| Feature Graphics | 300-500px | Circular "F" logo variations |

#### Social Media (Current Implementation)
| Asset | Size | Current Implementation |
|-------|------|----------------------|
| Social Sharing Images | 1200x1200px (square), 1200x630px (rectangle) | Circular "F" logo on brand background colors |
| Profile Banners | 1500x500px | Circular "F" logo centered on banner |
| Story Templates | 1080x1920px | Circular "F" logo for vertical stories |

#### Future Marketing Assets (To Be Developed)
| Asset | Size | Planned Design |
|-------|------|--------------|
| App Store Screenshots | Various | Professional screenshots with final branding |
| App Store Icon | 1024x1024px | Final cooking-themed logo |
| Feature Graphics | 300-500px | Custom illustrations for app features |
| Social Sharing Images | Various | Branded templates with cooking imagery |
| Profile Banners | 1500x500px | Professional banner designs |
| Story Templates | 1080x1920px | Branded story templates |

### Technical Specifications

#### Size Requirements
- **iOS Icons**: 20, 29, 40, 60, 76, 83.5, 1024px
- **Android Icons**: 36, 48, 72, 96, 144, 192, 512, 1024px
- **Web Favicons**: 16, 32, 48, 64px
- **Splash Screens**: 1242x2436px (iPhone), 2048x2732px (iPad)
- **Illustrations**: 300-500px width, scalable vector preferred

#### Style Guidelines
- **Color Palette**: Warm greens (#004D0A, #008F13), cream backgrounds (#F9F5EC)
- **Typography**: DM Sans font family, lowercase brand voice
- **Theme**: Cooking/kitchen focused, approachable, warm, modern
- **Consistency**: Use consistent icon style, line weights, and proportions
- **Format**: PNG for raster, SVG for vector graphics where scalable

## Design System Implementation

### Theme System
- Uses `ThemeContext` to provide light/dark theme support
- Theme automatically switches based on system preferences (configurable)
- All colors defined in `constants/colors.ts`

### Styling Methods
- **NativeWind**: Tailwind CSS classes via `className` prop
- **StyleSheet**: React Native StyleSheet API
- **Design Tokens**: Centralized in `constants/` directory

### Key Design Token Files
- `constants/colors.ts` - Color palettes for light/dark themes
- `constants/typography.ts` - Font family, sizes, line heights
- `constants/spacing.ts` - Spacing scale
- `constants/motion.ts` - Animation constants
- `constants/recipeTokens.ts` - Recipe-specific design tokens
- `tailwind.config.js` - Tailwind extension with brand tokens

## Usage Guidelines

### Color Usage
- Always use theme-aware colors from `colors` object via `useTheme()` hook
- Use semantic color names (`text`, `background`, `accentPrimary`) rather than hex values directly
- Recipe components can use `recipeTokens` for recipe-specific colors

### Typography Usage
- Always use the `Text` component for all text rendering
- Choose appropriate size based on hierarchy (`xs` for labels, `base` for body, `xl`+ for headings)
- Use `medium` or `bold` weight for buttons and emphasis
- Consider `lowercase` prop for brand consistency in specific contexts

### Spacing Usage
- Always use spacing tokens from `constants/spacing.ts` or `recipeTokens.spacing`
- Stick to the 8pt grid system (4pt minimum)
- Use `md` (16px) as default spacing for most layouts

### Button Usage
- Use `primary` variant for main actions
- Use `secondary` or `ghost` for secondary actions
- Use `danger` variant sparingly for destructive actions
- Always provide `accessibilityLabel` for screen readers

### Animation Usage
- Use spring animations for press feedback (buttons, cards, chips)
- Keep durations under 300ms for most interactions
- Use scale animations for press states (0.96-0.98 range)
- Test animations on lower-end devices for performance

## Accessibility

### Text Accessibility
- Minimum line height: `fontSize * 1.25` (enforced by `Text` component)
- Sufficient color contrast between text and background (WCAG AA compliant)
- Support for dynamic type scaling (system font size adjustments)

### Touch Targets
- Minimum button height: `48px`
- Minimum touch target size: `44x44px` (iOS) / `48x48px` (Android)

### Color Accessibility
- Color is never the only indicator (icons, labels, etc.)
- Sufficient contrast ratios for text on backgrounds
- Dark mode support for reduced eye strain

## Platform-Specific Notes

### iOS
- Supports tablet (`supportsTablet: true`)
- Uses Apple Sign In
- Notification icon with warm off-white color
- URL schemes: `forked`, `com.forked.app`

### Android
- Edge-to-edge enabled
- Adaptive icon with warm off-white background
- Notification icon with warm off-white color
- Predictive back gesture disabled
- URL schemes: `forked`, `com.forked.app`

### Web
- Favicon support
- Responsive design considerations
- Web-safe color fallbacks

## Best Practices

1. **Consistency**: Always use design tokens from `constants/` directory
2. **Theme Awareness**: Never hardcode colors; always use theme-aware colors
3. **Typography**: Always use the `Text` component for text
4. **Spacing**: Stick to the 8pt grid system
5. **Animations**: Keep animations subtle and performant
6. **Accessibility**: Ensure minimum touch targets and contrast ratios
7. **Dark Mode**: Test all components in both light and dark themes
8. **Platform**: Consider platform-specific styling when needed

---

*Last updated: Based on current codebase state*
*For questions or updates, refer to the design system implementation in `constants/` directory*

