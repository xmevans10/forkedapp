import './global.css';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';

export default function App() {
  return (
    <View className="flex-1 bg-background-light items-center justify-center">
      <Text className="text-lg text-text-light">forked</Text>
      <Text className="text-sm text-text-light mt-2">tailwind test successful ✓</Text>
      <StatusBar style="auto" />
    </View>
  );
}
