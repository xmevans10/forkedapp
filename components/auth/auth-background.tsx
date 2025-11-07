import { ImageBackground, Platform } from 'react-native';
import { ReactNode } from 'react';

interface AuthBackgroundProps {
  children: ReactNode;
}

export function AuthBackground({ children }: AuthBackgroundProps) {
  const resizeMode = Platform.OS === 'android' ? 'cover' : 'repeat';

  return (
    <ImageBackground
      source={require('../../assets/patterns/forked-monogram.png')}
      resizeMode={resizeMode}
      style={{ flex: 1, backgroundColor: '#F9F5EC' }}
      imageStyle={{ opacity: 0.08, tintColor: '#00640D' }}
    >
      {children}
    </ImageBackground>
  );
}



