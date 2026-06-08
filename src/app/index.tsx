import { useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { PrimaryButton } from '@/components/primary-button';
import { WordSailLogo } from '@/components/wordsail-logo';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { getStreak } from '@/lib/streak';

export default function HomeScreen() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem('hasOnboarded').then(() => setReady(true));
  }, []);

  useFocusEffect(
    useCallback(() => {
      getStreak().then(setStreak);
    }, [])
  );

  async function handleStart() {
    const hasOnboarded = await AsyncStorage.getItem('hasOnboarded');
    if (hasOnboarded === 'true') {
      router.push('/game');
    } else {
      router.push('/onboarding');
    }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {streak > 0 && (
          <ThemedText style={styles.streak}>🔥 {streak} дней подряд</ThemedText>
        )}

        <ThemedView style={styles.logoSection}>
          <WordSailLogo size={320} />
        </ThemedView>

        <ThemedView style={styles.buttonsSection}>
          <PrimaryButton title="Начать" onPress={handleStart} />
          <PrimaryButton title="Статистика" onPress={() => router.push('/statistics')} />
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: Spacing.four,
    paddingTop: 80,
  },
  logoSection: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
  },
  buttonsSection: {
    gap: Spacing.three,
    alignItems: 'center',
  },
  streak: {
    fontSize: 18,
    color: '#FF4F6D',
    fontWeight: '700',
    marginBottom: 16,
    letterSpacing: 0.5,
  },
});
