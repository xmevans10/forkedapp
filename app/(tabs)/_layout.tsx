import { Tabs } from 'expo-router';
import { BookOpen, Plus, Search, User } from 'lucide-react-native';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#A8C5A8', // accent-primary
        tabBarInactiveTintColor: '#333333', // text-light
        tabBarStyle: {
          backgroundColor: '#F9F8F6', // background-light
          borderTopColor: '#E5E4E2', // border-light
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'home',
          tabBarIcon: ({ color, size }) => <BookOpen {...({ color, size } as any)} />,
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'create',
          tabBarIcon: ({ color, size }) => <Plus {...({ color, size } as any)} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'explore',
          tabBarIcon: ({ color, size }) => <Search {...({ color, size } as any)} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'profile',
          tabBarIcon: ({ color, size }) => <User {...({ color, size } as any)} />,
        }}
      />
    </Tabs>
  );
}

