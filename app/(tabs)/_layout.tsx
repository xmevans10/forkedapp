import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@components/base';
import { useNotificationStore } from '@stores/notificationStore';
import { useAuthStore } from '@stores/authStore';
import { memo, useEffect } from 'react';
import { supabase } from '@services/supabase';

// Component for notifications tab with badge
// Memoized to prevent infinite re-renders when used in tabBarIcon
const NotificationsTabIcon = memo(({ color, focused }: { color: string; focused: boolean }) => {
  // Use selector to only subscribe to unreadCount changes, not all store updates
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  
  return (
    <View style={{ position: 'relative' }}>
      <Ionicons 
        name={focused ? "notifications" : "notifications-outline"} 
        color={color} 
        size={24} 
      />
      {unreadCount > 0 && <Badge count={unreadCount} />}
    </View>
  );
});

NotificationsTabIcon.displayName = 'NotificationsTabIcon';

export default function TabLayout() {
  const { user } = useAuthStore();

  // Initialize notification count when tabs layout mounts
  useEffect(() => {
    if (user) {
      useNotificationStore.getState().refreshUnreadCount();
    }
  }, [user?.id]);

  // Set up realtime listener for notifications to update badge live
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          // Refresh unread count when a new notification is inserted
          useNotificationStore.getState().refreshUnreadCount();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          // Refresh unread count when a notification is updated (e.g., marked as read)
          useNotificationStore.getState().refreshUnreadCount();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          // Refresh unread count when a notification is deleted
          useNotificationStore.getState().refreshUnreadCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#004D0A', // accent-primary
        tabBarInactiveTintColor: '#333333', // text-light
        tabBarStyle: {
          backgroundColor: '#FFFFFF', // Clean white background like Instagram
          borderTopWidth: 0, // Remove border completely
          height: 84, // Increased height for better proportions
          paddingBottom: 20, // Safe area padding
          paddingTop: 8,
          paddingHorizontal: 12, // Reduced for 5 tabs
          elevation: 0, // Remove shadow for cleaner look
          shadowOpacity: 0,
        },
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: 8,
          minHeight: 56, // Larger touch targets
          flex: 1,
          marginHorizontal: 2, // Reduced for 5 tabs
        },
        tabBarShowLabel: false, // Hide text labels
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons 
              name={focused ? "home" : "home-outline"} 
              color={color} 
              size={24} 
            />
          ),
        }}
      />
      <Tabs.Screen
        name="cookbook"
        options={{
          title: 'Cookbook',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons 
              name={focused ? "book" : "book-outline"} 
              color={color} 
              size={24} 
            />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color }) => (
            <Ionicons 
              name="add-circle" 
              color={color} 
              size={28} 
            />
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Notifications',
          tabBarIcon: ({ color, focused }) => (
            <NotificationsTabIcon color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons 
              name={focused ? "person" : "person-outline"} 
              color={color} 
              size={24} 
            />
          ),
        }}
      />
    </Tabs>
  );
}
