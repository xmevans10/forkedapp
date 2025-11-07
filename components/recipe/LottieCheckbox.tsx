import React, { useEffect, useRef } from 'react';
import { TouchableOpacity } from 'react-native';
import LottieView from 'lottie-react-native';
import checkAnimation from '@assets/animations/checkbox-check.json';
import uncheckAnimation from '@assets/animations/checkbox-uncheck.json';

interface LottieCheckboxProps {
  checked: boolean;
  onPress: () => void;
  size?: number;
}

export const LottieCheckbox: React.FC<LottieCheckboxProps> = ({ checked, onPress, size = 24 }) => {
  const lottieRef = useRef<LottieView>(null);

  useEffect(() => {
    if (checked) {
      lottieRef.current?.play(0, 30); // Play forward
    } else {
      lottieRef.current?.play(30, 0); // Play backward
    }
  }, [checked]);

  return (
    <TouchableOpacity onPress={onPress} style={{ width: size, height: size }}>
      <LottieView
        ref={lottieRef}
        source={checked ? checkAnimation : uncheckAnimation}
        style={{ width: size, height: size }}
        loop={false}
        autoPlay={false}
      />
    </TouchableOpacity>
  );
};





