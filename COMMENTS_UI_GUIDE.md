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

