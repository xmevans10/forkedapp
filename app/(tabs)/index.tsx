import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { APP_NAME } from '@constants';

export default function FeedScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background-light">
      <View className="flex-1 items-center justify-center">
        <Text className="text-xxl text-text-light font-bold mb-2">{APP_NAME}</Text>
        <Text className="text-base text-text-light">feed screen (home)</Text>
        <Text className="text-xs text-text-light mt-2">✓ path aliases working</Text>
      </View>
    </SafeAreaView>
  );
}

