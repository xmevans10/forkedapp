# Notification RLS Fix - Deployment Instructions

## Summary

Fixed the RLS policy violation that prevented users from liking recipes by implementing a secure RPC function for notification creation.

## Changes Made

### 1. New Migration: `20251113000000_create_notification_rpc.sql`

- Created `create_notification_secure()` RPC function with `SECURITY DEFINER`
- Validates that `auth.uid() = p_actor_id` to ensure only authenticated users can create notifications on their behalf
- Returns enriched notification data with actor and recipe information
- Includes proper parameter validation and error handling

### 2. Updated `services/notifications.ts`

- Modified `createNotification()` to use the new RPC instead of direct table insert
- Maintains all existing functionality including push notifications
- Proper error handling and response transformation

## Deployment Steps

### 1. Apply the Migration

Run this SQL in your Supabase SQL Editor (Dashboard > SQL Editor):

```sql
-- Create a secure RPC function for creating notifications
-- Migration: 20251113000000_create_notification_rpc.sql

-- Function to create notifications securely
CREATE OR REPLACE FUNCTION create_notification_secure(
  p_user_id UUID,        -- recipient user_id
  p_type TEXT,           -- notification type: 'follow' | 'like' | 'comment' | 'remix'
  p_actor_id UUID,       -- actor (user performing action)
  p_recipe_id UUID DEFAULT NULL,  -- recipe involved (for like, comment, remix)
  p_comment_id UUID DEFAULT NULL   -- comment involved (for comment notifications)
)
RETURNS JSONB AS $$
DECLARE
  notification_record JSONB;
  result_id UUID;
BEGIN
  -- Validate required parameters
  IF p_user_id IS NULL OR p_type IS NULL OR p_actor_id IS NULL THEN
    RAISE EXCEPTION 'Missing required parameters: user_id, type, and actor_id are required';
  END IF;

  -- Validate notification type
  IF p_type NOT IN ('follow', 'like', 'comment', 'remix') THEN
    RAISE EXCEPTION 'Invalid notification type: %', p_type;
  END IF;

  -- Don't create notification if user is acting on their own content
  IF p_user_id = p_actor_id THEN
    RETURN NULL;
  END IF;

  -- Validate that the actor is the authenticated user
  -- This is critical for security - only the authenticated user can create notifications on their behalf
  IF auth.uid() != p_actor_id THEN
    RAISE EXCEPTION 'Unauthorized: actor_id must match authenticated user';
  END IF;

  -- Insert the notification
  INSERT INTO public.notifications (
    user_id,
    type,
    actor_id,
    recipe_id,
    comment_id
  )
  VALUES (
    p_user_id,
    p_type,  -- Type is VARCHAR with CHECK constraint
    p_actor_id,
    p_recipe_id,
    p_comment_id
  )
  RETURNING id INTO result_id;

  -- Get the enriched notification data
  SELECT jsonb_build_object(
    'id', n.id,
    'user_id', n.user_id,
    'type', n.type,
    'actor_id', n.actor_id,
    'recipe_id', n.recipe_id,
    'comment_id', n.comment_id,
    'is_read', n.is_read,
    'created_at', n.created_at,
    'updated_at', n.updated_at,
    'actor_username', u.username,
    'actor_display_name', u.display_name,
    'actor_avatar_url', u.avatar_url,
    'recipe_title', r.title
  ) INTO notification_record
  FROM public.notifications n
  LEFT JOIN public.users u ON u.id = n.actor_id
  LEFT JOIN public.recipes r ON r.id = n.recipe_id
  WHERE n.id = result_id;

  RETURN notification_record;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION create_notification_secure(UUID, TEXT, UUID, UUID, UUID) TO authenticated;

-- Add comment
COMMENT ON FUNCTION create_notification_secure(UUID, TEXT, UUID, UUID, UUID) IS 'Securely creates notifications with proper authentication validation';
```

### 2. Verify the Migration

After applying, verify the function exists:

```sql
-- Check if function exists
SELECT proname, proargnames, prorettype::regtype
FROM pg_proc
WHERE proname = 'create_notification_secure';

-- Test the function (replace with real UUIDs)
-- This should work if you're authenticated
SELECT create_notification_secure(
  'recipient-user-id'::uuid,
  'like',
  'your-user-id'::uuid,  -- Must match auth.uid()
  'recipe-id'::uuid,
  NULL
);
```

## Testing

### Manual Testing Steps

1. **Deploy to Test Environment**
   - Apply the migration to your test Supabase project
   - Deploy the updated code

2. **Test Like Functionality**
   - Log in to the app as User A
   - Find a recipe created by User B
   - Click the like button
   - Verify:
     - ✅ Like succeeds without RLS errors
     - ✅ No console errors: "new row violates row-level security policy"
     - ✅ Notification appears for User B (if push notifications enabled)

3. **Test Edge Cases**
   - Try liking your own recipe (should succeed but not create notification)
   - Try liking already liked recipes (should handle gracefully)
   - Test with invalid recipe IDs

### Automated Testing

Create a test in `__tests__/notifications.test.ts`:

```typescript
import { createNotification } from '../services/notifications';

describe('createNotification', () => {
  it('should create notification via RPC', async () => {
    // Mock authenticated user
    const mockUserId = 'test-user-id';
    const mockRecipeId = 'test-recipe-id';

    // This test will need proper mocking of Supabase auth
    const result = await createNotification({
      user_id: mockUserId,
      type: 'like',
      actor_id: mockUserId,
      recipe_id: mockRecipeId,
    });

    // Verify the notification was created successfully
    expect(result).toBeDefined();
    expect(result?.type).toBe('like');
  });
});
```

## Security Analysis

### Before Fix
- ❌ Direct table insert vulnerable to RLS bypass
- ❌ Client-side authentication context issues
- ❌ Potential for users to create notifications for others

### After Fix
- ✅ Server-side validation with `SECURITY DEFINER`
- ✅ `auth.uid()` validation ensures actor authenticity
- ✅ Proper parameter validation and type checking
- ✅ Enriched data returned securely

## Rollback Plan

If issues arise:

1. **Immediate Rollback**: Comment out the RPC call in `createNotification()` and revert to direct insert
2. **Database Cleanup**: Drop the RPC function if needed
3. **Alternative**: Implement server-side notification creation via Edge Function

## Success Criteria

✅ Users can like recipes without RLS errors
✅ Notifications appear for recipe owners
✅ No console errors during like operations
✅ Push notifications still work (if enabled)
✅ Security maintained - users can't spoof notifications

## Monitoring

After deployment, monitor:

- Supabase logs for RPC function errors
- Client-side error reports for like failures
- Notification delivery success rates
- Database performance (RPC vs direct insert)

