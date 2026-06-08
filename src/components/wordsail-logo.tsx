import { Image, StyleSheet } from 'react-native';

export function WordSailLogo({ size = 280 }: { size?: number }) {
  return (
    <Image
      source={require('@/assets/wordsail-logo.png')}
      style={[styles.image, { width: size, height: size }]}
      resizeMode="contain"
    />
  );
}

const styles = StyleSheet.create({
  image: {
    transform: [{ rotate: '270deg' }],
  },
});
