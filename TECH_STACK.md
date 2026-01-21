# Tech Stack

## Core Framework & Runtime

### **Expo** (~54.0.24)
- React Native framework that provides a managed workflow for building cross-platform mobile apps
- Handles native module configuration, builds, and deployment
- Enables development with Expo Dev Client for custom native code

### **React Native** (0.81.5)
- Core framework for building native mobile applications using React
- Provides platform-specific components and APIs for iOS and Android

### **React** (19.1.0)
- UI library for building component-based user interfaces
- Latest version with improved concurrent rendering and performance

### **TypeScript** (~5.9.2)
- Typed superset of JavaScript for better code safety and developer experience
- Strict mode enabled with comprehensive type checking

## UI & Styling

### **NativeWind** (^4.2.1)
- Tailwind CSS for React Native
- Utility-first CSS framework for rapid UI development

### **Tailwind CSS** (^3.4.18)
- Utility-first CSS framework
- Configured with custom theme colors, typography, and spacing

### **Expo Router** (~6.0.15)
- File-based routing system for Expo apps
- Handles navigation, deep linking, and screen transitions

### **React Native Reanimated** (^4.1.3)
- High-performance animation library using worklets
- Enables smooth 60fps animations on the UI thread

### **React Native Gesture Handler** (^2.28.0)
- Declarative API for handling touch gestures
- Works seamlessly with Reanimated for gesture-driven animations

### **React Native Skia** (@shopify/react-native-skia 2.2.12)
- 2D graphics library for React Native
- Used for custom graphics, charts, and visualizations

### **Lottie React Native** (^7.3.4)
- Library for rendering After Effects animations
- Used for loading states and micro-interactions

### **Expo Image** (~3.0.10)
- Optimized image component with caching and lazy loading
- Better performance than standard Image component

### **Expo Linear Gradient** (^15.0.7)
- Linear gradient component for backgrounds and overlays

### **Expo Blur** (~15.0.7)
- Blur effects for modals, navigation bars, and overlays

### **React Native SVG** (15.12.1)
- SVG rendering library for custom icons and graphics

### **Flash List** (@shopify/flash-list 2.0.2)
- High-performance list component optimized for large datasets
- Drop-in replacement for FlatList with better performance

### **React Native Safe Area Context** (^5.6.1)
- Handles safe area insets for notches, status bars, and navigation bars
- Ensures content displays correctly on all device types

### **React Native Screens** (^4.16.0)
- Native navigation container for React Navigation
- Provides native screen transitions and gestures

## State Management

### **Zustand** (^5.0.8)
- Lightweight state management library
- Used for global app state (recipes, auth, social, etc.)
- Includes persistence middleware with AsyncStorage

### **React Context API**
- Built-in React state management for theme and app-wide context
- Used for CustomPurchaseController and SuperwallIdentityBridge

## Backend & Database

### **Supabase** (@supabase/supabase-js ^2.75.0)
- Backend-as-a-Service providing PostgreSQL database, authentication, storage, and edge functions
- Handles user data, recipes, social features, and real-time subscriptions

### **Postgres** (^3.4.7)
- Direct PostgreSQL client for server-side operations
- Used in edge functions and migrations

### **Supabase Edge Functions**
- Serverless functions for backend logic
- Handles AI generation, image processing, and API integrations

## Authentication

### **Expo Apple Authentication** (^8.0.7)
- Native Apple Sign In integration for iOS

### **Expo Auth Session** (~7.0.9)
- OAuth and authentication session management
- Handles OAuth flows for various providers

### **Expo Secure Store** (^15.0.7)
- Encrypted key-value storage for sensitive data
- Stores authentication tokens and credentials securely

### **Expo Local Authentication** (^17.0.7)
- Biometric authentication (Face ID, Touch ID, fingerprint)
- Used for app lock and secure access

## AI & ML Services

### **Google Generative AI** (@google/generative-ai ^0.24.1)
- Gemini AI models for text generation and image generation
- Powers recipe generation and image creation

### **Axios** (^1.12.2)
- HTTP client for API requests
- Used for external API integrations

## Payments & Monetization

### **Expo Superwall** (^0.5.1)
- Paywall and subscription management platform
- Handles paywall presentation, subscription tracking, and entitlements

## Storage & File Management

### **AsyncStorage** (@react-native-async-storage/async-storage 2.2.0)
- Persistent key-value storage for app data
- Used with Zustand for state persistence

### **Expo File System** (^19.0.17)
- File system access for reading and writing files
- Used for image caching and local file management

### **Expo Image Picker** (~17.0.8)
- Native image picker for selecting photos from device
- Used for user profile pictures and recipe images

### **Expo Image Manipulator** (~14.0.7)
- Image editing and manipulation (resize, crop, rotate)
- Used for processing user-uploaded images

### **Expo Sharing** (^14.0.7)
- Native sharing dialog for sharing content
- Used for sharing recipes and images

## Notifications

### **Expo Notifications** (~0.32.13)
- Push notification system
- Handles local and remote notifications

## Networking

### **React Native NetInfo** (@react-native-community/netinfo 11.4.1)
- Network state detection
- Monitors connectivity status and network type

## Utilities & Helpers

### **Zod** (^3.24.1)
- TypeScript-first schema validation
- Used for runtime type checking and validation

### **Bad Words** (^4.0.0)
- Profanity filter for content moderation

### **Expo Crypto** (^15.0.7)
- Cryptographic functions for hashing and encryption

### **Expo Linking** (~8.0.9)
- Deep linking and URL handling
- Enables app-to-app navigation and universal links

### **Expo Web Browser** (~15.0.9)
- In-app browser for OAuth flows and external links

### **Expo Constants** (^18.0.9)
- Access to app constants and environment variables
- Provides app version, device info, and configuration

### **Expo Status Bar** (~3.0.8)
- Control status bar appearance and behavior

### **Expo Haptics** (~15.0.7)
- Haptic feedback for user interactions
- Provides tactile responses for buttons and gestures

### **Expo Font** (^14.0.9)
- Custom font loading
- Used for DM Sans font family

### **DM Sans Font** (@expo-google-fonts/dm-sans ^0.4.2)
- Custom typography for the app

## Monitoring & Error Tracking

### **Sentry** (@sentry/react-native ~7.2.0)
- Error tracking and performance monitoring
- Captures crashes, exceptions, and performance metrics

## Development Tools

### **Expo Dev Client** (~6.0.18)
- Custom development build for testing native modules
- Enables development with custom native code

### **Babel** (babel-preset-expo ^54.0.4)
- JavaScript compiler for transforming code
- Configured with module resolver for path aliases

### **ESLint** (^9.39.0)
- Code linting and quality checking
- Configured with React, React Hooks, and React Native plugins

### **TypeScript ESLint** (@typescript-eslint/eslint-plugin ^8.46.2)
- TypeScript-specific linting rules
- Ensures type safety and code quality

### **Depcheck** (^1.4.7)
- Detects unused dependencies
- Helps maintain clean dependency tree

### **TS-Prune** (^0.10.3)
- Finds unused TypeScript exports
- Helps identify dead code

### **TS-Node** (^10.9.2)
- TypeScript execution environment for Node.js
- Used for running TypeScript scripts

### **Puppeteer** (^23.10.4)
- Headless browser automation
- Used for testing and automation scripts

### **Sharp** (^0.34.5)
- High-performance image processing
- Used in build scripts and image generation

## Testing

### **Jest** (^29.7.0)
- JavaScript testing framework
- Configured for Expo 54 Winter architecture with ESM support

### **Jest Expo** (~54.0.13)
- Jest preset for Expo projects
- Provides Expo-specific test environment

### **React Native Testing Library** (@testing-library/react-native ^12.4.0)
- Testing utilities for React Native components
- Encourages testing user behavior over implementation

### **Jest Native** (@testing-library/jest-native ^5.0.4)
- Custom Jest matchers for React Native
- Additional assertions for mobile-specific testing

### **React Test Renderer** (19.1.0)
- React component renderer for testing
- Used for snapshot testing and component testing

## Build & Deployment

### **EAS Build** (Expo Application Services)
- Cloud-based build service for iOS and Android
- Configured in `eas.json` for development, preview, and production builds

### **Metro Bundler** (@expo/metro-config ^54.0.9)
- JavaScript bundler for React Native
- Configured with NativeWind and path aliases

### **Expo Build Properties** (~1.0.9)
- Configure native build settings
- Sets minimum SDK versions and deployment targets

## Worklets & Performance

### **React Native Worklets** (0.5.1)
- Enables running JavaScript functions on UI thread
- Used with Reanimated for high-performance animations

## Environment & Configuration

### **Dotenv** (^17.2.3)
- Environment variable management
- Loads configuration from `.env` files

## Architecture Features

- **New Architecture Enabled**: React Native's new architecture (Fabric + TurboModules) is enabled
- **TypeScript Path Aliases**: Configured for clean imports (`@components`, `@stores`, `@services`, etc.)
- **ESM Support**: Configured for Expo 54's Winter architecture with ESM modules
- **Strict TypeScript**: Full type safety with strict mode enabled
- **Code Splitting**: Lazy loading and code splitting for performance
- **Offline Support**: Zustand persistence and sync queue for offline functionality


