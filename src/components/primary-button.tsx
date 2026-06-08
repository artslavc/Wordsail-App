import { Pressable, StyleSheet, type PressableProps } from 'react-native';
import { ThemedText } from './themed-text';
import { Colors } from '@/constants/theme';

export type PrimaryButtonProps = PressableProps & {
  title: string;
};

export function PrimaryButton({ title, style, ...rest }: PrimaryButtonProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        style,
      ]}
      {...rest}>
      <ThemedText style={styles.text}>{title}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: Colors.dark.primary,
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 200,
  },
  pressed: {
    backgroundColor: Colors.dark.primaryPressed,
    transform: [{ scale: 0.98 }],
  },
  text: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});
