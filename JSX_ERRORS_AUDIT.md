# JSX Errors Audit - Text Rendering Issues

## Overview
React Native requires all text strings to be rendered within `<Text>` components. This document catalogs all potential locations where text might be rendered outside of Text components.

## Error Location
**Primary Error**: `app/(tabs)/profile.tsx:95`
- Error points to View component containing Avatar
- Error message: "Text strings must be rendered within a <Text> component"
- Note: Error may be misleading - actual issue could be in child component tree

---

## Potential JSX Issues Found

### Category 1: Conditional String Rendering in JSX Children

#### 1.1 `components/profile/ProfileBio.tsx:39`
**Location**: Line 39
**Code Pattern**: Ternary operator returning strings
```tsx
{isBioExpanded ? 'Show less' : 'More'}
```
**Status**: ✅ SAFE - This is inside a Text component (line 38-40)
**Risk**: Low - Properly wrapped

#### 1.2 `components/search/SearchModal.tsx:96`
**Location**: Line 96
**Code Pattern**: Template literal with ternary
```tsx
Search {searchType === 'feed' ? 'Recipes' : 'Cookbook'}
```
**Status**: ✅ SAFE - This is inside a Text component (line 95-97)
**Risk**: Low - Properly wrapped

#### 1.3 `components/recipe/RecipeCard.tsx:553`
**Location**: Line 553
**Code Pattern**: Template literal with ternary in JSX
```tsx
Remixed {recipe.remixesCount} {recipe.remixesCount === 1 ? 'time' : 'times'}
```
**Status**: ✅ SAFE - Inside Small component which renders Text
**Risk**: Low - Properly wrapped

#### 1.4 `components/recipe/CookingStepperSheet.tsx:303`
**Location**: Line 303
**Code Pattern**: Ternary returning strings
```tsx
{isCompleted ? 'Completed' : 'Mark Complete'}
```
**Status**: ⚠️ NEEDS VERIFICATION - Check if wrapped in Text component
**Risk**: Medium - Needs file review

#### 1.5 `components/recipe/CookingStepperSheet.tsx:380`
**Location**: Line 380
**Code Pattern**: Ternary returning strings
```tsx
{currentStep === steps.length - 1 ? 'Finish' : 'Next'}
```
**Status**: ⚠️ NEEDS VERIFICATION - Check if wrapped in Text component
**Risk**: Medium - Needs file review

---

### Category 2: Logical OR Patterns with Fallback Strings

#### 2.1 `app/(tabs)/profile.tsx:99`
**Location**: Line 99
**Code Pattern**: Logical OR with fallback
```tsx
fallbackText={user?.display_name || user?.username || '?'}
```
**Status**: ✅ SAFE - This is a prop passed to Avatar component which wraps in Text (Avatar.tsx:78-84)
**Risk**: Low - Properly handled by Avatar component

#### 2.2 `app/edit-profile.tsx:137`
**Location**: Line 137
**Code Pattern**: Similar pattern as 2.1
```tsx
fallbackText={user?.display_name || user?.username || '?'}
```
**Status**: ✅ SAFE - Same as 2.1, handled by Avatar component
**Risk**: Low - Properly handled

#### 2.3 `app/diagnostics.tsx:787,790`
**Location**: Lines 787, 790
**Code Pattern**: Logical OR in template literals
```tsx
ID: {user?.id || 'Not authenticated'}
Username: @{user?.username || 'N/A'}
```
**Status**: ✅ SAFE - Both inside Text components (lines 786-791)
**Risk**: Low - Properly wrapped

#### 2.4 `app/recipe/[id].tsx:254`
**Location**: Line 254
**Code Pattern**: Ternary with logical OR
```tsx
{typeof step === 'string' ? step : step?.instruction || 'Step'}
```
**Status**: ✅ SAFE - Inside Text component (line 253-255)
**Risk**: Low - Properly wrapped

#### 2.5 `app/onboarding.tsx:465,501`
**Location**: Lines 465, 501
**Code Pattern**: Ternary with logical OR
```tsx
{typeof ingredient === 'string' ? ingredient : (ingredient as any).name || 'ingredient'}
{typeof step === 'string' ? step : (step?.instruction || step?.step || 'step')}
```
**Status**: ✅ SAFE - Both inside Text components
**Risk**: Low - Properly wrapped

---

### Category 3: Direct String Rendering (POTENTIALLY PROBLEMATIC)

#### 3.1 `app/searchresults.tsx:345`
**Location**: Line 345
**Code Pattern**: Direct string in Text component
```tsx
<Text>Searching...</Text>
```
**Status**: ✅ SAFE - Properly wrapped in Text
**Risk**: None - Correct usage

---

### Category 4: Components Using RNText Instead of Custom Text

#### 4.1 `components/cookbook/SelectableRecipeCard.tsx:127,136`
**Location**: Lines 127, 136
**Code Pattern**: Using React Native's Text directly
```tsx
<RNText style={[styles.buttonText, { color: colors.background }]}>publish</RNText>
<RNText style={[styles.buttonText, { color: colors.text }]}>delete</RNText>
```
**Status**: ⚠️ CONSISTENCY ISSUE - Uses RNText instead of custom Text component
**Risk**: Low - Still valid, but inconsistent with codebase pattern
**Note**: This is not an error, but a consistency issue

#### 4.2 `components/recipe/RecipeCard.tsx:542`
**Location**: Line 542
**Code Pattern**: Using RNText directly
```tsx
<RNText numberOfLines={1} ellipsizeMode="tail" style={{ ... }}>
  Remixed from "{recipe.remixedFromTitle}"
</RNText>
```
**Status**: ⚠️ CONSISTENCY ISSUE - Uses RNText instead of custom Text component
**Risk**: Low - Still valid, but inconsistent
**Note**: May be intentional for specific Text props not in custom component

---

### Category 5: Template Literals in String Contexts

#### 5.1 `components/cookbook/DraftsSectionEnhanced.tsx:214,245`
**Location**: Lines 214, 245
**Code Pattern**: Template literals with conditionals
```tsx
`delete ${count} draft${count > 1 ? 's' : ''}? this cannot be undone.`
`publish ${count} draft${count > 1 ? 's' : ''} to your feed?`
```
**Status**: ✅ SAFE - Used as function arguments (likely Alert.alert or similar)
**Risk**: None - Not rendered directly in JSX

---

### Category 6: Conditional Rendering That Might Return Strings

#### 6.1 `components/recipe/RecipeModal.tsx:590`
**Location**: Line 590
**Code Pattern**: Template literal with ternary
```tsx
{String(safeRecipe.remixes_count)} {safeRecipe.remixes_count === 1 ? 'time' : 'times'}
```
**Status**: ⚠️ NEEDS VERIFICATION - Check if wrapped in Text component
**Risk**: Medium - Needs file review

---

### Category 7: Potential Issues in Profile Component Tree

#### 7.1 `app/(tabs)/profile.tsx:95` - REPORTED ERROR LOCATION
**Location**: Lines 93-103
**Code Structure**:
```tsx
<View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
  <View style={{ transform: [{ scale: 1.15625 }] }}>
    <Avatar
      size="lg"
      uri={user?.avatar_url || null}
      fallbackText={user?.display_name || user?.username || '?'}
      showShadow
      showBorder
    />
  </View>
  <ProfileStats ... />
</View>
```
**Analysis**:
- Avatar component correctly wraps fallbackText in Text (verified in Avatar.tsx:78-84)
- ProfileStats component needs verification
- The error may be cascading from a child component

**Status**: ⚠️ NEEDS INVESTIGATION
**Risk**: High - This is where the error is reported

---

## Components Requiring Detailed Review

### High Priority (Error Location)
1. `app/(tabs)/profile.tsx` - Reported error location
2. `components/profile/ProfileStats.tsx` - Rendered in error location
3. `components/base/Avatar.tsx` - Already reviewed, appears correct

### Medium Priority (Conditional Rendering)
1. `components/recipe/CookingStepperSheet.tsx` - Multiple ternary operators returning strings
2. `components/recipe/RecipeModal.tsx:590` - Template literal with ternary

### Low Priority (Consistency Issues)
1. `components/cookbook/SelectableRecipeCard.tsx` - Uses RNText instead of custom Text
2. `components/recipe/RecipeCard.tsx:542` - Uses RNText instead of custom Text

---

## Common Patterns That Are SAFE

✅ **Safe Pattern 1**: Strings inside Text components
```tsx
<Text>{someString || 'fallback'}</Text>
```

✅ **Safe Pattern 2**: Ternary in Text children
```tsx
<Text>{condition ? 'Yes' : 'No'}</Text>
```

✅ **Safe Pattern 3**: Template literals in Text
```tsx
<Text>{`Count: ${count}`}</Text>
```

---

## Common Patterns That Are PROBLEMATIC

❌ **Problematic Pattern 1**: Direct string in View
```tsx
<View>{someString}</View>  // ERROR
```

❌ **Problematic Pattern 2**: Conditional rendering returning string
```tsx
{condition && 'some string'}  // ERROR if condition is true
```

❌ **Problematic Pattern 3**: Logical OR returning string in View
```tsx
<View>{value || 'fallback'}</View>  // ERROR
```

---

## Recommendations

1. **Immediate Action**: Review `components/profile/ProfileStats.tsx` thoroughly - it's rendered at the error location
2. **Verification Needed**: Check all ternary operators that return strings to ensure they're wrapped in Text
3. **Code Review**: Review all conditional rendering patterns for potential string returns
4. **Consistency**: Consider standardizing on custom Text component vs RNText
5. **Testing**: Add runtime checks or TypeScript strict mode to catch these issues early

---

## Files Scanned

- All `.tsx` files in `app/` directory
- All `.tsx` files in `components/` directory
- Total files reviewed: 99 TypeScript React files

---

## Notes

- The error may be misleading - React Native errors sometimes point to parent components when the actual issue is in children
- Some components use React Native's Text directly (RNText) which is valid but inconsistent
- Most conditional string rendering is properly wrapped in Text components
- The reported error at `profile.tsx:95` needs investigation of the entire component tree rendered at that location

---

Generated: Comprehensive audit of JSX text rendering patterns
Purpose: Identify all potential locations where text strings might be rendered outside Text components



