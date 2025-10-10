import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ExploreScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background-light">
      <View className="flex-1 items-center justify-center">
        <Text className="text-xxl text-text-light font-bold mb-2">explore</Text>
        <Text className="text-base text-text-light">search & discovery screen</Text>
      </View>
    </SafeAreaView>
  );
}

