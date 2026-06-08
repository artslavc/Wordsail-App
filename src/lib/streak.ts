import AsyncStorage from '@react-native-async-storage/async-storage';

const STREAK_KEY = 'streakCount';
const LAST_LESSON_DATE_KEY = 'lastLessonDate';

export async function getStreak(): Promise<number> {
  return Number(await AsyncStorage.getItem(STREAK_KEY)) || 0;
}

export async function recordLessonAndUpdateStreak() {
  const today = new Date().toISOString().split('T')[0];
  const lastDate = await AsyncStorage.getItem(LAST_LESSON_DATE_KEY);
  let streak = Number(await AsyncStorage.getItem(STREAK_KEY)) || 0;

  if (lastDate === today) {
    // Уже проходил сегодня — streak не меняется
    return streak;
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  if (lastDate === yesterdayStr) {
    // Проходил вчера — увеличить streak
    streak += 1;
  } else {
    // Пропустил день — сбросить streak
    streak = 1;
  }

  await AsyncStorage.setItem(STREAK_KEY, String(streak));
  await AsyncStorage.setItem(LAST_LESSON_DATE_KEY, today);
  return streak;
}

export async function resetStreak() {
  await AsyncStorage.removeItem(STREAK_KEY);
  await AsyncStorage.removeItem(LAST_LESSON_DATE_KEY);
}
