# Recipe Detail Flexibility - QA Checklist

## Overview
This checklist validates the implementation of flexible recipe metadata fields including custom cuisine, meal types, spice levels, course types, and custom tags.

## Test Environment
- **Date**: [To be filled during QA]
- **Build**: [Version]
- **Platform**: iOS / Android
- **Database**: Supabase production/staging

---

## 0. Environment Verification

- [ ] Open Diagnostics → verify Supabase URL/project ref matches expected environment (e.g., `xfredxwoohlabzvopfkw`)
- [ ] Tap **Re-run Connection Test** and confirm success message
- [ ] If errors reference missing columns, ensure migration `014_add_recipe_metadata_fields.sql` ran on the same project
- [ ] Review Metro cache instructions (Diagnostics → Metro Cache) and clear cache if line numbers look stale

**Evidence**: [Screenshot of Diagnostics Supabase card]

---

## 1. Database Schema

### 1.1 Migration Applied
- [ ] Migration `014_add_recipe_metadata_fields.sql` applied successfully
- [ ] New columns exist in `recipes` table:
  - `meal_type` (TEXT, nullable)
  - `spice_level` (TEXT, nullable)
  - `course_type` (TEXT, nullable)
  - `custom_tags` (TEXT[], default empty array)
- [ ] Indexes created for new fields
- [ ] Column comments added

**Evidence**: [Screenshot of Supabase table schema]

---

## 2. Manual Recipe Creation

### 2.1 Custom Cuisine (Not in Preset)
- [ ] Open Create tab → Manual Builder
- [ ] Select "Cuisine Style" → Choose "Other (custom)"
- [ ] Enter custom value: "Peruvian"
- [ ] Complete recipe with other required fields
- [ ] Save as draft
- [ ] Verify draft appears in Cookbook with custom cuisine

**Expected**: Custom cuisine "Peruvian" is stored and displayed
**Evidence**: [Screenshot of form, Screenshot of draft in cookbook]

### 2.2 Meal Type Selection
- [ ] Create new manual recipe
- [ ] Select "Meal Type" → Choose "Breakfast"
- [ ] Save as draft
- [ ] Verify meal type badge appears on recipe card

**Expected**: Yellow-tinted "Breakfast" badge displayed
**Evidence**: [Screenshot of meal type selection, Screenshot of recipe card]

### 2.3 Spice Level Selection
- [ ] Create new manual recipe
- [ ] Select "Spice Level" → Choose "Hot"
- [ ] Save and publish
- [ ] Verify spice level badge with pepper emoji appears

**Expected**: Orange-tinted "🌶️ Hot" badge displayed
**Evidence**: [Screenshot of spice level selection, Screenshot of published recipe]

### 2.4 Course Type Selection
- [ ] Create new manual recipe
- [ ] Select "Course Type" → Choose "Dessert"
- [ ] Save as draft
- [ ] Verify course type badge appears

**Expected**: Purple-tinted "Dessert" badge displayed
**Evidence**: [Screenshot of course type selection, Screenshot of recipe card]

### 2.5 Custom Tags
- [ ] Create new manual recipe
- [ ] Scroll to "Custom Tags (Optional)"
- [ ] Click "Add Tag"
- [ ] Enter "family-favorite"
- [ ] Click Add
- [ ] Add second tag: "quick-prep"
- [ ] Save as draft
- [ ] Verify both custom tags appear on recipe card

**Expected**: Custom tags displayed with light green background
**Evidence**: [Screenshot of tag input, Screenshot of recipe card with custom tags]

### 2.6 Maximum Custom Tags Limit
- [ ] Create new manual recipe
- [ ] Attempt to add 11 custom tags
- [ ] Verify maximum 10 tags enforced
- [ ] Verify "Maximum 10 tags reached" message appears

**Expected**: Only 10 tags allowed, helpful error message shown
**Evidence**: [Screenshot of max tags reached]

### 2.7 All Metadata Fields Combined
- [ ] Create manual recipe with:
  - Custom cuisine: "Moroccan"
  - Meal type: "Dinner"
  - Spice level: "Medium"
  - Course type: "Main"
  - Dietary tags: vegan, gluten-free
  - Custom tags: traditional, aromatic
- [ ] Save and publish
- [ ] Verify all metadata displays correctly on recipe card
- [ ] Verify all metadata displays in recipe detail view

**Expected**: All metadata fields render without conflicts
**Evidence**: [Screenshot of complete recipe card, Screenshot of detail view]

---

## 3. AI Recipe with Custom Metadata

### 3.1 AI Recipe Preview Editing
- [ ] Generate AI recipe via prompt
- [ ] Navigate to preview screen
- [ ] Edit meal type to "Lunch"
- [ ] Add custom tags: "comfort-food", "crowd-pleaser"
- [ ] Add spice level: "Mild"
- [ ] Post recipe
- [ ] View in feed
- [ ] Verify metadata persisted

**Expected**: Metadata added in preview is saved and displayed
**Evidence**: [Screenshot of preview editing, Screenshot of published recipe]

---

## 4. Editing Published Recipes

### 4.1 Edit Published Recipe Metadata
- [ ] Create and publish a recipe
- [ ] Navigate to recipe detail screen (as recipe owner)
- [ ] Click "Edit Details" button (to be implemented)
- [ ] Change meal type from "Dinner" to "Lunch"
- [ ] Add custom tag "updated"
- [ ] Save changes
- [ ] Verify updates reflected immediately
- [ ] Refresh page and verify persistence

**Expected**: Published recipes can be edited, changes persist
**Evidence**: [Screenshot before edit, Screenshot after edit, Screenshot after refresh]

**Note**: Edit mode for published recipes is part of Step 7 of implementation plan. If not yet implemented, mark as N/A.

---

## 5. Editing Draft Recipes

### 5.1 Edit Draft Recipe Metadata
- [ ] Create manual recipe, save as draft
- [ ] Go to Cookbook drafts
- [ ] Open draft in preview
- [ ] Change course type to "Appetizer"
- [ ] Add custom tags
- [ ] Save changes
- [ ] Verify updates reflected in draft

**Expected**: Draft metadata can be edited before publishing
**Evidence**: [Screenshot of draft editing]

---

## 6. Database Persistence

### 6.1 Verify Data in Supabase
- [ ] Create recipe with all new metadata fields
- [ ] Open Supabase dashboard
- [ ] Navigate to `recipes` table
- [ ] Find the created recipe by ID
- [ ] Verify columns populated correctly:
  - `meal_type`: actual value or NULL
  - `spice_level`: actual value or NULL
  - `course_type`: actual value or NULL
  - `custom_tags`: array of strings or empty array

**Expected**: All fields stored correctly in database
**Evidence**: [Screenshot of database row]

### 6.2 Empty Fields Handled Gracefully
- [ ] Create recipe without any optional metadata
- [ ] Save and publish
- [ ] Verify no badges/sections shown for empty fields
- [ ] Verify recipe renders correctly
- [ ] Check database: verify NULL/empty array values

**Expected**: Empty fields don't break UI, stored as NULL or empty array
**Evidence**: [Screenshot of minimal recipe, Screenshot of database]

---

## 7. Validation

### 7.1 Max Length Validation
- [ ] Attempt to enter 51+ character custom value in ComboBox
- [ ] Verify truncated to 50 characters
- [ ] Attempt to enter 51+ character custom tag
- [ ] Verify truncated to 50 characters

**Expected**: Validation enforces max lengths
**Evidence**: [Screenshot showing truncation]

### 7.2 Custom Tag Character Limits
- [ ] Add custom tag with exactly 50 characters
- [ ] Verify tag accepted
- [ ] Verify tag displays correctly (may wrap)

**Expected**: 50-char tags accepted and display properly
**Evidence**: [Screenshot of long tag]

---

## 8. Recipe Card Display

### 8.1 Badge Rendering
- [ ] Create recipes with various metadata combinations
- [ ] View in feed/search results
- [ ] Verify badges render correctly:
  - Meal type: yellow background
  - Spice level: orange background with 🌶️
  - Course type: purple background
- [ ] Verify dietary tags still render (unchanged)
- [ ] Verify custom tags render with light green background
- [ ] Verify "+N more" overflow works for custom tags

**Expected**: All badges render with correct colors and layout
**Evidence**: [Screenshot of recipe cards with various metadata]

### 8.2 Dark/Light Theme
- [ ] Switch device to dark mode
- [ ] View recipes with metadata badges
- [ ] Verify readability and contrast
- [ ] Switch back to light mode
- [ ] Verify appearance

**Expected**: Badges readable in both themes
**Evidence**: [Screenshot in dark mode, Screenshot in light mode]

---

## 9. Search and Filter (Optional)

### 9.1 Search by Metadata
- [ ] If search filters implemented:
  - [ ] Filter by meal type
  - [ ] Filter by spice level
  - [ ] Filter by custom tags
  - [ ] Verify results match filters

**Expected**: Filters work correctly (if implemented)
**Evidence**: [Screenshots of filtered results]

**Note**: Mark N/A if not yet implemented per plan Step 10.

---

## 10. Edge Cases

### 10.1 Very Long Custom Cuisine Name
- [ ] Enter custom cuisine: "Traditional Southern Italian with Modern Influences"
- [ ] Verify displayed correctly (may truncate with ellipsis)

**Expected**: Long names handled gracefully
**Evidence**: [Screenshot]

### 10.2 Special Characters in Custom Tags
- [ ] Add custom tag: "mom's-recipe"
- [ ] Add custom tag: "5-ingredient"
- [ ] Verify tags saved and displayed correctly

**Expected**: Common punctuation handled correctly
**Evidence**: [Screenshot]

### 10.3 Removing Custom Tags
- [ ] Create recipe with 3 custom tags
- [ ] Edit recipe, remove middle tag
- [ ] Save
- [ ] Verify only 2 tags remain

**Expected**: Tags can be removed
**Evidence**: [Screenshot before/after]

---

## 11. Performance

### 11.1 Load Time with Metadata
- [ ] Create 10 recipes with full metadata
- [ ] Load feed
- [ ] Verify no noticeable performance degradation

**Expected**: Metadata doesn't impact load times significantly
**Evidence**: [Performance metrics or subjective assessment]

### 11.2 Database Query Performance
- [ ] Check Supabase logs for slow queries
- [ ] Verify indexes being used for new fields

**Expected**: Indexes improve query performance
**Evidence**: [Query explain plans or logs]

---

## 12. Backward Compatibility

### 12.1 Existing Recipes
- [ ] View recipes created before migration
- [ ] Verify they display correctly (no metadata badges)
- [ ] Verify no errors in console

**Expected**: Existing recipes unaffected
**Evidence**: [Screenshot of old recipe]

### 12.2 Edit Old Recipe
- [ ] Edit a pre-migration recipe
- [ ] Add new metadata fields
- [ ] Save
- [ ] Verify updates applied correctly

**Expected**: Old recipes can be updated with new fields
**Evidence**: [Screenshot]

---

## Summary

### Total Tests: [Count]
- **Passed**: [Count]
- **Failed**: [Count]
- **N/A**: [Count]

### Critical Issues
[List any blocking issues]

### Non-Critical Issues
[List any minor issues or improvements]

### Overall Assessment
[Pass/Fail with reasoning]

---

## Test Evidence Archive
All screenshots should be stored in `qa-evidence/screenshots/recipe-flexibility/`

## Next Steps
[Actions required based on QA results]
