# Enhanced Comments UI - Visual Guide

## Comment Display Layout

### Top-Level Comment
```
┌─────────────────────────────────────┐
│ [👤] sarah_k         3h ago         │
│      This recipe looks amazing!     │
│      ❤️ 42 Reply Delete              │
└─────────────────────────────────────┘
```

Components:
- Avatar (profile picture or initials)
- Display name / username
- Timestamp ("3h ago", "just now", etc.)
- Comment text
- Like button (heart icon)
- Like count
- Reply button
- Delete button (only for own comments)

### Nested Reply (Indented)
```
┌─────────────────────────────────────┐
│ [👤] sarah_k         3h ago         │
│      This recipe looks amazing!     │
│      ❤️ 42 Reply Delete              │
│                                      │
│ ┌─────────────────────────────────┐ │
│ │ [👤] john_chef        2h ago    │ │
│ │      I totally agree! 🔥        │ │
│ │      ❤️ 12 Reply Delete          │ │
│ └─────────────────────────────────┘ │
│                                      │
│ ┌─────────────────────────────────┐ │
│ │ [👤] jane_taste       1h ago    │ │
│ │      The secret is the butter!  │ │
│ │      ❤️ 8 Reply Delete           │ │
│ └─────────────────────────────────┘ │
│                                      │
│ ⌄ Hide replies                       │
└─────────────────────────────────────┘
```

Features:
- Left margin indentation for visual hierarchy
- Replies show in chronological order
- Each reply has same interaction options as top-level
- Collapse/expand with "Hide replies" / "View X replies"

## Mention System

### Before Mention (Input)
```
┌──────────────────────────────────┐
│ [👤] Add a comment...        [→] │
│                                  │
└──────────────────────────────────┘
```

### Typing @mention (Autocomplete Appears)
```
┌──────────────────────────────────┐
│ [👤] Hey @j                  [→] │
│      ┌────────────────────────┐  │
│      │ [👤] jane_taste        │  │
│      │      Jane Taste        │  │
│      │      @jane_taste       │  │
│      ├────────────────────────┤  │
│      │ [👤] john_chef         │  │
│      │      John Chef         │  │
│      │      @john_chef        │  │
│      │ [👤] james_gordon     │  │
│      │      James Gordon     │  │
│      │      @james_gordon    │  │
│      └────────────────────────┘  │
└──────────────────────────────────┘
```

Features:
- Triggered by typing "@"
- Shows username and display name
- Shows avatar for each user
- Debounced search (300ms)
- Click to select

### After Mention Selected
```
┌──────────────────────────────────┐
│ [👤] Hey @jane_taste looks     [→]│
│      great!                        │
│      [✕] 35 chars remaining        │
└──────────────────────────────────┘
```

Features:
- Mention inserted with space
- Ready to type more
- Character counter shows (at 80% limit)

### Mention in Comment (Display)
```
┌──────────────────────────────────┐
│ [👤] john_chef        2h ago      │
│      @jane_taste this looks       │
│      amazing! Great tips!         │
│      ❤️ 12 Reply Delete            │
└──────────────────────────────────┘
```

Features:
- @mentions displayed in accent color (blue/orange)
- **Bold** and colored for visibility
- Clickable for future profile navigation

## Reply Mode

### When Clicking Reply Button
```
┌──────────────────────────────────┐
│ Replying to @sarah_k             │
│ [✕]                               │
├──────────────────────────────────┤
│ [👤] Add a reply...          [→] │
│                                  │
└──────────────────────────────────┘
```

Features:
- "Replying to @username" indicator
- Clear indication of reply context
- Close button (✕) to cancel reply mode
- Input focuses on creating reply

### Submitting Reply
```
Replying to @sarah_k shown
User types: "@john yeah I love it!"
Clicks send button
→ Reply created with parent_comment_id set
→ Reply appears indented under original
→ Mentions parsed and notifications sent
```

## Like Animation

### Unlike → Like State
```
Step 1: Click heart         ❤️ 41
       ▼
Step 2: Optimistic update  ❤️ 42  (instant)
       ▼
Step 3: Server confirms    ❤️ 42  (persisted)
       ▼
Step 4: Error rollback     ❤️ 41  (if failed)
```

Color states:
- Unliked: Outline icon, gray text
- Liked: Filled icon, red (#FF6B6B)

## Comments Modal Full View

```
┌─ COMMENTS ─────────────────────────┐
│         ✓ Header                   │
│ [Close] COMMENTS [Spacer]          │
├────────────────────────────────────┤
│         ↑ Scrollable Comments      │
│ [👤] sarah_k        3h ago         │
│      Amazing recipe! ⭐             │
│      ❤️ 42 Reply Delete             │
│      ⌄ View 2 replies              │
│                                    │
│      [👤] john          2h ago     │
│            Totally!                │
│            ❤️ 12 Reply Delete       │
│                                    │
│      [👤] jane          1h ago     │
│            Best ever!              │
│            ❤️ 8 Reply Delete        │
│                                    │
│      ⌄ Hide replies                │
│                                    │
│ [👤] mike_cook        1h ago       │
│      Can't wait to try! 👨‍🍳         │
│      ❤️ 5 Reply Delete              │
│                          ↓          │
├────────────────────────────────────┤
│ Replying to @sarah_k               │
│                                    │
│ [👤] Type reply...          [→]    │
│      ┌──────────────────┐          │
│      │ @s               │          │
│      │ sarah_k          │          │
│      │ Sarah K          │          │
│      │ @sarah_k         │          │
│      └──────────────────┘          │
│      45 chars remaining            │
└────────────────────────────────────┘
```

## Responsive Design

### Mobile (Portrait)
```
┌──────────────────────┐
│ [●] COMMENTS    [x]  │  
├──────────────────────┤
│ [👤] user1    1h ago │
│      Comment text... │
│      ❤️ 5 Reply [●]   │
├──────────────────────┤
│ [👤] Add reply...[→] │
│      @mention...     │
└──────────────────────┘
```

### Tablet (Landscape)
```
┌─────────────────────────────────────────┐
│ [●] COMMENTS                         [x]│
├─────────────────────────────────────────┤
│ [👤] user1           1h ago             │
│      Comment with more text visible..   │
│      ❤️ 5  Reply  Delete  View replies   │
│                                         │
│ [👤] Add comment with mention...[→]     │
│      @search...                         │
└─────────────────────────────────────────┘
```

## Color Theme Examples

### Light Mode
- Avatar background: Light gray surface
- Text: Dark gray/black
- Mentions: Blue (#3498db equivalent)
- Like count: Light gray secondary text
- Like button liked: Red (#FF6B6B)
- Borders: Very light gray

### Dark Mode
- Avatar background: Dark gray surface
- Text: White/light gray
- Mentions: Bright accent color (blue/orange)
- Like count: Medium gray secondary text
- Like button liked: Red (#FF6B6B)
- Borders: Medium gray

## Interaction Flows

### Flow 1: Create Comment with Mention
```
User sees comments modal
↓
Types in input: "Great work @sarah!"
↓
Autocomplete shows sarah options
↓
Selects @sarah_k from dropdown
↓
Clicks send button
↓
Comment created with mention
↓
Sarah receives notification
↓
Comment shows with @sarah_k highlighted
```

### Flow 2: Reply to Comment
```
User sees comment from sarah
↓
Clicks "Reply" button
↓
"Replying to @sarah_k" appears
↓
Types reply message
↓
Can mention other users with @
↓
Clicks send
↓
Reply appears nested under sarah's comment
↓
Sarah gets notification about reply
↓
Mentioned users get notifications
```

### Flow 3: Like a Comment
```
User sees comment
↓
Clicks heart icon
↓
Heart fills with red immediately
↓
Like count increases instantly
↓
Like persists to database
↓
If error, heart reverts to outline
```

### Flow 4: Manage Thread
```
User sees comment with 3 replies
↓
"View 3 replies" button shown
↓
Clicks to expand
↓
3 replies appear nested/indented
↓
Can interact with any reply
↓
Clicks "Hide replies"
↓
Replies collapse, button becomes "View 3 replies"
```

## Accessibility Features

- Hit slops on all buttons (minimum 44pt touch targets)
- Semantic HTML/RN components
- Color contrast for text/mentions
- Loading states for interactive elements
- Clear focus states
- Descriptive button labels
- Character count feedback

## State Indicators

| State | Display |
|-------|---------|
| Loading comments | Spinner |
| No comments | "No comments yet" message |
| Comment loading | Activity indicator on delete |
| Submitting comment | Disabled input + loading spinner on send |
| Like loading | Optimistic update shown, then confirmed |
| Reply mode | "Replying to @username" shown |
| Mention search | Debounced 300ms, then dropdown appears |

## Typography

- Comment header: `weight="semibold" size="sm"` (username)
- Timestamp: `size="xs"` (lighter color)
- Comment text: `size="sm"` regular weight
- Action buttons: `size="xs"` secondary color
- Reply indicator: `size="xs"` semi-bold

## Spacing

- Container padding: 16px
- Comment horizontal gap: 12px (between avatar and content)
- Comment vertical gap: 4px (between lines)
- Reply indentation: 44px left margin
- Button gaps: 16px between action buttons
- Dropdown margin-top: 4px

## Realtime Comments

### Automatic Updates

Comments now update in real-time without requiring manual refresh. When users open the comments modal on a recipe, the app subscribes to comment changes for that specific recipe.

#### How It Works

```
User opens comments modal
↓
useRealtimeComments hook activates
↓
Supabase channel subscribes to comments table
↓
INSERT/DELETE events trigger automatic refresh
↓
Comments list updates instantly
```

#### Event Types

**INSERT Events**: When a new comment or reply is added
- Triggers immediate refresh of comment list
- New comments appear at the top (or nested under parent)
- No manual pull-to-refresh needed

**DELETE Events**: When a comment is removed
- Triggers immediate refresh of comment list
- Deleted comments disappear instantly
- Maintains thread integrity

#### Subscription Lifecycle

```
Modal opens → Subscription created
Modal closes → Subscription cleaned up
Recipe changes → Old subscription removed, new one created
App background → Subscriptions paused
App foreground → Subscriptions resumed
```

### Performance Considerations

- **Single Query Optimization**: Comments are fetched once using `get_recipe_comments_tree` RPC
- **Efficient Updates**: Realtime events trigger targeted refreshes, not full re-fetches
- **Memory Management**: Subscriptions automatically clean up on component unmount
- **Debouncing**: Rapid events are handled gracefully without overwhelming the UI

### Extending Realtime Support

To add realtime support for comment edits (UPDATE events):

```typescript
// In useRealtimeComments.ts
.on(
  'postgres_changes',
  {
    event: 'UPDATE',
    schema: 'public',
    table: 'comments',
    filter: `recipe_id=eq.${recipeId}`,
  },
  async () => {
    console.log('[useRealtimeComments] Comment updated, refreshing...');
    await onRefresh();
  }
)
```

For like count updates, you could listen to the `comment_likes` table:

```typescript
.on(
  'postgres_changes',
  {
    event: '*',
    schema: 'public',
    table: 'comment_likes',
    filter: `comment_id=in.(${commentIds.join(',')})`,
  },
  async () => {
    // Update like counts without full refresh
  }
)
```

## Editing Comments

### Inline Editor Design

Comments can be edited inline by their authors. When the Edit button is pressed, the comment text is replaced with a TextInput field styled to match the comment input component, featuring:

- Rounded border with theme-aware colors
- Multiline support with max height of ~100px
- Auto-focus for immediate typing
- Character counter when approaching the 500-character limit
- Save/Cancel buttons below the input

```
┌─────────────────────────────────────┐
│ [👤] sarah_k         3h ago         │
│ ┌─────────────────────────────────┐ │
│ │ This is the edited comment...   │ │
│ │                                 │ │
│ └─────────────────────────────────┘ │
│ 245 characters remaining           │
│          [Cancel] [Save]           │
└─────────────────────────────────────┘
```

### Save/Cancel Behavior

- **Save Button**: Disabled when text is empty, unchanged from original, or exceeds 500 characters
- **Cancel Button**: Always available, immediately restores original text without calling any services
- **Loading State**: Save button shows ActivityIndicator during update request
- **Validation**: 500-character limit enforced client-side with visual feedback

### Optimistic Updates

When saving an edit:

1. Text immediately updates in the UI (optimistic)
2. Update request sent to server
3. On success: optimistic text becomes permanent
4. On failure: text reverts to original with error alert

### Character Limits

- Maximum 500 characters (same as new comments)
- Counter appears when under 80 characters remaining
- Save disabled when over limit
- Visual feedback with red border and error color text

### Testing

Realtime functionality is tested with mocked Supabase channels:
- Subscription setup conditions
- Event handler execution
- Error handling for failed subscriptions
- Cleanup verification

See `hooks/__tests__/useRealtimeComments.test.ts` for comprehensive test coverage.

