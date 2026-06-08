import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';

export default function StatisticsScreen() {
  const router = useRouter();
  const [lessons, setLessons] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [level, setLevel] = useState('A1');
  const [xp, setXp] = useState(0);
  const [lessonNum, setLessonNum] = useState(1);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('lessonsCompleted').then((v) => setLessons(Number(v) || 0));
      AsyncStorage.getItem('englishLevel').then((v) => setLevel(v?.split('(')[1]?.replace(')', '') || 'A1'));
      AsyncStorage.getItem('userXP').then((v) => setXp(Number(v) || 0));
      AsyncStorage.getItem('currentLessonNumber').then((v) => setLessonNum(Number(v) || 1));
      AsyncStorage.getItem('totalAnswers').then((total) => {
        AsyncStorage.getItem('correctAnswers').then((correct) => {
          const t = Number(total) || 0;
          const c = Number(correct) || 0;
          setAccuracy(t > 0 ? Math.round((c / t) * 100) : 100);
        });
      });
    }, [])
  );

  function handleBack() {
    router.back();
  }

  async function handleReset() {
    Alert.alert(
      'Сброс прогресса',
      'Все сохранённые данные будут удалены. Продолжить?',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Сбросить',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.multiRemove([
              'lessonProgram',
              'currentLessonNumber',
              'lessonInProgress',
              'lessonQIndex',
              'lessonScore',
              'lessonSavedNumber',
              'userXP',
              'lessonsCompleted',
              'totalAnswers',
              'correctAnswers',
              'hasOnboarded',
              'studyTime',
              'studyGoal',
              'englishLevel',
              'preferredTasks',
              'streakCount',
              'lastLessonDate',
            ]);
            router.replace('/');
          },
        },
      ]
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText style={styles.title}>Ваша статистика</ThemedText>

        <ThemedView style={styles.card}>
          <ThemedText style={styles.cardText}>Текущий урок: {lessonNum}/200</ThemedText>
          <ThemedText style={styles.cardText}>Уроков пройдено: {lessons}</ThemedText>
          <ThemedText style={styles.cardText}>Ваш уровень:{'\n'}{level}</ThemedText>
          <ThemedText style={styles.cardText}>XP: {xp}</ThemedText>
          <ThemedText style={styles.cardText}>Точность ответов:{'\n'}{accuracy}%</ThemedText>
        </ThemedView>

        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={handleBack}>
          <ThemedText style={styles.buttonText}>Выйти в меню</ThemedText>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.resetButton, pressed && styles.resetPressed]}
          onPress={handleReset}>
          <ThemedText style={styles.resetText}>Сбросить прогресс</ThemedText>
        </Pressable>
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
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.five,
  },
  title: {
    fontSize: 28,
    fontWeight: '600',
    color: '#ffffff',
  },
  card: {
    backgroundColor: '#4ECDC4',
    borderRadius: 8,
    paddingVertical: 48,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
    gap: 32,
  },
  cardText: {
    fontSize: 20,
    fontWeight: '500',
    color: '#000000',
    textAlign: 'center',
    lineHeight: 28,
  },
  button: {
    backgroundColor: Colors.dark.primary,
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 200,
  },
  pressed: {
    backgroundColor: Colors.dark.primaryPressed,
    transform: [{ scale: 0.98 }],
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  resetButton: {
    backgroundColor: 'transparent',
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  resetPressed: {
    opacity: 0.7,
  },
  resetText: {
    color: '#FF4F6D',
    fontSize: 16,
    fontWeight: '500',
  },
});
