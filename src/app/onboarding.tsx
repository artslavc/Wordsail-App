import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ThemedText } from '@/components/themed-text';
import { generateProgramWithAI } from '@/lib/lesson-program';
import { AI_CONFIG } from '@/config/ai';

const STEPS = [
  {
    key: 'studyTime',
    question: 'Сколько времени в день вы готовы уделять обучению?',
    options: ['5 минут', '10 минут', '15 минут', '30 минут'],
  },
  {
    key: 'studyGoal',
    question: 'Для чего вы хотите изучать английский?',
    options: ['Для путешествий', 'Для работы', 'Для учебы', 'Для общения с друзьями'],
  },
  {
    key: 'englishLevel',
    question: 'Как вы оцениваете свой уровень английского?',
    options: ['Начинающий (A1)', 'Базовый (A2)', 'Средний (B1)', 'Продвинутый (B2+)'],
  },
  {
    key: 'preferredTasks',
    question: 'Какие типы заданий вам нравятся больше всего?',
    options: ['Перевод слов', 'Составление предложений', 'Аудирование', 'Игра с карточками'],
  },
] as const;

export default function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);

  const current = STEPS[step];

  async function selectOption(option: string) {
    const stepKey = STEPS[step].key;
    await AsyncStorage.setItem(stepKey, option);

    const newAnswers = [...answers, option];
    if (step < STEPS.length - 1) {
      setAnswers(newAnswers);
      setStep(step + 1);
    } else {
      setAnswers(newAnswers);
      const lvl = newAnswers[2]?.split('(')[1]?.replace(')', '') || 'A1';
      generateProgramWithAI(lvl, AI_CONFIG.apiKey, AI_CONFIG.model);
      router.replace('/start-lesson');
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <ThemedText style={styles.question}>{current.question}</ThemedText>

        <View style={styles.options}>
          {current.options.map((option) => (
            <Pressable
              key={option}
              style={({ pressed }) => [styles.button, pressed && styles.pressed]}
              onPress={() => selectOption(option)}>
              <ThemedText style={styles.buttonText}>{option}</ThemedText>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.dots}>
        {STEPS.map((_, i) => (
          <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#4ECDC4',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  question: {
    fontSize: 22,
    fontWeight: '600',
    color: '#000000',
    textAlign: 'center',
    marginBottom: 48,
    lineHeight: 30,
  },
  options: {
    width: '100%',
    gap: 12,
    alignItems: 'center',
  },
  button: {
    backgroundColor: '#ffffff',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    width: '100%',
    maxWidth: 280,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#000000',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 40,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  dotActive: {
    backgroundColor: '#000000',
  },
});
