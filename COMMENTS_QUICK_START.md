# Enhanced Comments System - Quick Start Guide

## What's New?

Your comments system now has Instagram-like features! 🚀

### 1. Profile Pictures Next to Comments ✅
- Each comment shows the user's avatar
- Falls back to initials if no photo
- Built with the existing Avatar component

### 2. Comment Likes ❤️
- Click the heart icon to like a comment
- See like count next to the heart
- Works just like recipe likes with optimistic updates

### 3. Comment Threading/Replies 💬
- Click "Reply" button to respond to a specific comment
- Replies show nested under parent comment
- Expand/collapse reply threads with "View X replies" button
- Indented layout makes threading clear

### 4. User Mentions (@tags) 👤
- Type `@` to mention a user
- Autocomplete suggestions appear
- Select user to tag them
- Tagged users get notified
- @mentions highlighted in comment text

## How to Use

### As a Developer

**Basic imports:**
```typescript
import { CommentList, CommentInput, CommentsModal, MentionAutocomplete } from '@components/recipe';
```

**Create a comment with replies:**
```typescript
// Main comment
await createComment(recipeId, "This looks amazing!");

// Reply to comment
await createComment(recipeId, "I agree!", parentCommentId);

// With mentions
await createComment(recipeId, "Hey @john check this out!");
```

**Like a comment:**
```typescript
import { likeComment, unlikeComment } from '@services/comments';

await likeComment(commentId, userId);
await unlikeComment(commentId, userId);
```

**Fetch comments with replies:**
```typescript
import { getRecipeComments } from '@services/comments';

const { data: comments } = await getRecipeComments(recipeId);
// Returns array with nested replies in each comment.replies
```

**Search users for mentions:**
```typescript
import { searchUsersByUsername } from '@services/user';

const { data: users } = await searchUsersByUsername("j", 10);
// Returns array of User objects matching "j%"
```

### As a User

1. **View Profile Pictures**: See commenter's profile photo in comment area
2. **Like Comments**: Click heart icon → instant feedback with count
3. **Reply**: Click "Reply" button → "Replying to @username" appears → type message
4. **Mention**: Type `@` → see suggestions → select user → they're notified
5. **Expand Replies**: Click "View 3 replies" to see threaded responses

## Architecture

### Database
- `comments.parent_comment_id` - Links replies to parent comments
- `comment_likes` table - Tracks who liked which comments
- `comment_mentions` table - Tracks mentions for notifications

### Services
- `services/comments.ts` - All comment operations
  - `createComment()` - Create/reply with mention support
  - `likeComment()` / `unlikeComment()` - Like management
  - `getRecipeComments()` - Fetch with nested replies
  - `getCommentReplies()` - Fetch specific thread replies
  - `parseMentions()` - Extract @usernames
  
- `services/user.ts` - New user search
  - `searchUsersByUsername()` - Mention autocomplete

### Components
- `CommentList` - Displays comments with threading, likes, mentions
- `CommentInput` - Input with mention autocomplete and reply mode
- `MentionAutocomplete` - Dropdown for user suggestions
- `CommentsModal` - Container for comment thread UI

### Types
All TypeScript types in `types/database.ts`:
- `Comment` - Base comment interface
- `CommentWithAuthor` - With user info + likes + replies
- `CommentLike` - Like relationship
- `CommentMention` - Mention relationship

## Key Features

### Smart Threading
- Automatically loads replies when fetching comments
- Collapses long threads with "View X replies"
- Preserves reply order (chronological)
- Indented layout for visual hierarchy

### Mention System
- Parses `@username` format in text
- Searches users as you type
- Case-insensitive matching
- Notifications to mentioned users
- Text highlighting in comments

### Likes with Optimism
- Immediate UI response (no loading delay)
- Automatic rollback on failure
- Like count updates instantly
- Heart icon animated state

### Notifications Integration
- Comment notifications for recipe owner
- Reply notifications for parent comment author
- Mention notifications for tagged users
- All use existing notification system

## Notifications

When you:
- **Comment on recipe** → Recipe owner notified
- **Reply to comment** → Comment author notified
- **Mention someone** → Mentioned user notified

All notifications use type: 'comment'

## Database Migration

Run this to enable the features:
```sql
-- Applied in migration: 20251112210326_add_comment_features.sql
-- Creates comment_likes table
-- Creates comment_mentions table
-- Adds parent_comment_id to comments
-- Adds database functions for querying
```

The migration file is in `supabase/migrations/`

## Performance

- Replies fetched separately (lazy-load efficiency)
- Mention search debounced 300ms
- Optimistic updates prevent loading states
- Like counts cached in component state
- RLS policies for data security

## Styling

All components respect theme colors:
- `colors.text` - Primary text
- `colors.textSecondary` - Secondary text
- `colors.accentPrimary` - Mentions, highlights
- `colors.border` - Dividers
- `colors.surface` - Backgrounds

Dark mode supported automatically via theme context.

## Browser/Platform Support

- Works on iOS and Android
- Keyboard handling for safe areas
- Responsive layout
- Touch-optimized hit slops

## What's NOT Included

These are potential future enhancements:
- Comment editing
- Comment deletion (implemented for own comments)
- Comment reporting
- Deep linking to comments
- Comment history
- Emoji reactions
- Animated likes

## Troubleshooting

**Comments not showing nested replies?**
- Make sure `parent_comment_id` is set when creating replies
- Check `getRecipeComments()` is fetching replies

**Mentions not working?**
- Ensure `@` is followed by username without spaces
- Check `searchUsersByUsername()` returns users
- Verify mention notification is being sent

**Likes not persisting?**
- Check `likeComment()` completes successfully
- Verify user is authenticated
- Check comment_likes table has the record

**Autocomplete not appearing?**
- Type `@` in input field
- Make sure query is more than 0 characters
- Check `searchUsersByUsername()` has results

## Next Steps

1. Apply the database migration (if not auto-applied)
2. Test comment creation with replies
3. Test mention autocomplete
4. Verify notifications are sent
5. Test like/unlike functionality
6. Check nested thread rendering

Enjoy your enhanced comments system! 🎉

