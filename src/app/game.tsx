import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Colors, Spacing } from "@/constants/theme";
import { generateLessonByTopic, type Lesson, type TaskType } from "@/lib/ai";
import {
  getBlockName,
  getBlockTitle,
  getCurrentLessonNumber,
  getOrCreateProgram,
  incrementLessonNumber,
  TOTAL_LESSONS,
  type LessonTopic,
} from "@/lib/lesson-program";
import { recordLessonAndUpdateStreak } from "@/lib/streak";

const TYPE_LABELS: Record<TaskType, string> = {
  translation: "Перевод",
  sentence: "Предложение",
  listening: "Аудирование",
  flashcard: "Карточки",
};

type ViewState =
  | "preview"
  | "loading"
  | "theory"
  | "question"
  | "result"
  | "resume";

export default function GameScreen() {
  const router = useRouter();
  const [view, setView] = useState<ViewState>("loading");
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [lessonNumber, setLessonNumber] = useState(1);
  const [program, setProgram] = useState<LessonTopic[]>([]);
  const [blockName, setBlockName] = useState("");
  const [qIndex, setQIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    init();
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      Speech.stop();
    };
  }, []);

  async function init() {
    const saved = await AsyncStorage.getItem("lessonInProgress");
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Lesson;
        setLesson(parsed);
        setView("resume");
        return;
      } catch {}
    }
    await loadNewLesson();
  }

  const loadNewLesson = useCallback(async () => {
    setView("loading");
    const level =
      (await AsyncStorage.getItem("englishLevel")) || "Начинающий (A1)";
    const preferred =
      (await AsyncStorage.getItem("preferredTasks")) || "Перевод слов";
    const prefMap: Record<string, TaskType> = {
      "Перевод слов": "translation",
      "Составление предложений": "sentence",
      Аудирование: "listening",
      "Игра с карточками": "flashcard",
    };
    const preferredType = prefMap[preferred] || "translation";
    const lvl = level.split("(")[1]?.replace(")", "") || "A1";

    const prog = await getOrCreateProgram(lvl);
    setProgram(prog);

    const num = await getCurrentLessonNumber();
    setLessonNumber(num);
    setBlockName(getBlockName(num));

    const topic = prog[num - 1] || prog[0];

    const generated = await generateLessonByTopic(
      lvl,
      preferredType,
      topic.title,
      topic.description,
      8,
    );
    setLesson(generated);
    setView("preview");
  }, []);

  async function resumeLesson() {
    const savedIndex = Number(await AsyncStorage.getItem("lessonQIndex")) || 0;
    const savedScore = Number(await AsyncStorage.getItem("lessonScore")) || 0;
    const savedNum =
      Number(await AsyncStorage.getItem("lessonSavedNumber")) || 1;
    setLessonNumber(savedNum);
    setQIndex(savedIndex);
    setScore(savedScore);
    setSelected(null);
    setAnswered(false);

    const hasTheory = lesson?.theory && lesson.theory.length > 0;
    setView(savedIndex === 0 && hasTheory ? "theory" : "question");
    if (hasTheory && savedIndex === 0) {
    } else {
      speakQuestion(savedIndex);
    }
  }

  async function startFresh() {
    await AsyncStorage.removeItem("lessonInProgress");
    await AsyncStorage.removeItem("lessonQIndex");
    await AsyncStorage.removeItem("lessonScore");
    await AsyncStorage.removeItem("lessonSavedNumber");
    await loadNewLesson();
  }

  function startLesson() {
    const hasTheory = lesson?.theory && lesson.theory.length > 0;
    setView(hasTheory ? "theory" : "question");
    setQIndex(0);
    setScore(0);
    setSelected(null);
    setAnswered(false);
    saveProgress(0, 0);
    if (!hasTheory) speakQuestion(0);
  }

  function startQuestions() {
    setView("question");
    setQIndex(0);
    setSelected(null);
    setAnswered(false);
    saveProgress(0, score);
    speakQuestion(0);
  }

  async function saveProgress(idx: number, sc: number) {
    if (!lesson) return;
    await AsyncStorage.setItem("lessonInProgress", JSON.stringify(lesson));
    await AsyncStorage.setItem("lessonQIndex", String(idx));
    await AsyncStorage.setItem("lessonScore", String(sc));
    await AsyncStorage.setItem("lessonSavedNumber", String(lessonNumber));
  }

  function speakQuestion(index: number) {
    if (!lesson) return;
    const q = lesson.questions[index];
    if (q.type === "listening") {
      Speech.stop();
      const textToSpeak = q.options[q.correctIndex];
      Speech.speak(textToSpeak, { language: "en", rate: 0.8 });
    }
  }

  function replayAudio() {
    speakQuestion(qIndex);
  }

  if (!lesson) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <ActivityIndicator size="large" color="#FF4F6D" />
          <ThemedText style={styles.loadingText}>
            Нейросеть генерирует задания...
          </ThemedText>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const currentQ = lesson.questions[qIndex];

  function selectOption(idx: number) {
    if (answered || !lesson) return;
    setSelected(idx);
    setAnswered(true);
    const correct = idx === lesson.questions[qIndex].correctIndex;
    if (correct) {
      setScore((s) => s + 1);
    }

    const nextIndex = qIndex + 1;
    const nextScore = score + (correct ? 1 : 0);

    timeoutRef.current = setTimeout(() => {
      if (nextIndex < lesson.questions.length) {
        setQIndex(nextIndex);
        setSelected(null);
        setAnswered(false);
        saveProgress(nextIndex, nextScore);
        speakQuestion(nextIndex);
      } else {
        finishLesson(nextScore);
      }
    }, 800);
  }

  const LEVEL_ORDER = ["A1", "A2", "B1", "B2", "C1"];

  async function finishLesson(finalScore: number) {
    if (!lesson) return;
    const total = lesson.questions.length;
    const prevLessons =
      Number(await AsyncStorage.getItem("lessonsCompleted")) || 0;
    const prevTotal = Number(await AsyncStorage.getItem("totalAnswers")) || 0;
    const prevCorrect =
      Number(await AsyncStorage.getItem("correctAnswers")) || 0;
    const prevXP = Number(await AsyncStorage.getItem("userXP")) || 0;

    const accuracy = total > 0 ? Math.round((finalScore / total) * 100) : 0;
    const xpGain = Math.round((finalScore / total) * 50);

    await AsyncStorage.setItem("lessonsCompleted", String(prevLessons + 1));
    await AsyncStorage.setItem("totalAnswers", String(prevTotal + total));
    await AsyncStorage.setItem(
      "correctAnswers",
      String(prevCorrect + finalScore),
    );
    await AsyncStorage.setItem("userXP", String(prevXP + xpGain));
    await recordLessonAndUpdateStreak();
    await incrementLessonNumber();

    const nextLessonNum = lessonNumber + 1;
    if (nextLessonNum > TOTAL_LESSONS) {
      const currentLvl =
        (await AsyncStorage.getItem("englishLevel")) || "Начинающий (A1)";
      const lvlCode = currentLvl.split("(")[1]?.replace(")", "") || "A1";
      const nextIdx = LEVEL_ORDER.indexOf(lvlCode) + 1;
      if (nextIdx < LEVEL_ORDER.length) {
        const nextLvl = LEVEL_ORDER[nextIdx];
        const labelMap: Record<string, string> = {
          A1: "Начинающий (A1)",
          A2: "Базовый (A2)",
          B1: "Средний (B1)",
          B2: "Продвинутый (B2+)",
          C1: "Профессиональный (C1)",
        };
        await AsyncStorage.setItem(
          "englishLevel",
          labelMap[nextLvl] || `Уровень ${nextLvl}`,
        );
        await AsyncStorage.setItem("currentLessonNumber", "1");
        await AsyncStorage.removeItem("lessonProgram");
      }
    }

    await AsyncStorage.removeItem("lessonInProgress");
    await AsyncStorage.removeItem("lessonQIndex");
    await AsyncStorage.removeItem("lessonScore");
    await AsyncStorage.removeItem("lessonSavedNumber");

    setScore(finalScore);
    setView("result");
  }

  async function startNextLesson() {
    await loadNewLesson();
  }

  async function handleBack() {
    if ((view === "question" || view === "theory") && lesson) {
      await saveProgress(qIndex, score);
    }
    router.back();
  }

  if (view === "loading") {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <ActivityIndicator size="large" color="#FF4F6D" />
          <ThemedText style={styles.loadingText}>
            Нейросеть генерирует задания...
          </ThemedText>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (view === "resume") {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <ThemedText style={styles.blockName}>
            {getBlockTitle(lessonNumber)}: {blockName}
          </ThemedText>
          <ThemedText style={styles.lessonNumber}>
            Урок {lessonNumber}/{TOTAL_LESSONS}
          </ThemedText>
          <ThemedText style={styles.title}>{lesson.title}</ThemedText>
          <ThemedText style={styles.subtitle}>
            У вас есть несохранённый прогресс
          </ThemedText>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={resumeLesson}
          >
            <ThemedText style={styles.buttonText}>Продолжить урок</ThemedText>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.outlineButton,
              pressed && styles.pressed,
            ]}
            onPress={startFresh}
          >
            <ThemedText style={styles.outlineText}>Начать заново</ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (view === "preview") {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <ThemedText style={styles.blockName}>
            {getBlockTitle(lessonNumber)}: {blockName}
          </ThemedText>
          <ThemedText style={styles.lessonNumber}>
            Урок {lessonNumber}/{TOTAL_LESSONS}
          </ThemedText>
          <ThemedText style={styles.title}>{lesson.title}</ThemedText>
          <ThemedText style={styles.subtitle}>{lesson.subtitle}</ThemedText>

          <View style={styles.card}>
            {lesson.objectives.map((obj, i) => (
              <ThemedText key={i} style={styles.cardText}>
                • {obj}
              </ThemedText>
            ))}
          </View>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={startLesson}
          >
            <ThemedText style={styles.buttonText}>Начать урок</ThemedText>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.outlineButton,
              pressed && styles.pressed,
            ]}
            onPress={handleBack}
          >
            <ThemedText style={styles.outlineText}>Выйти в меню</ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (view === "theory") {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <ThemedText style={styles.blockName}>
            {getBlockTitle(lessonNumber)}: {blockName}
          </ThemedText>
          <ThemedText style={styles.lessonNumber}>
            Урок {lessonNumber}/{TOTAL_LESSONS}
          </ThemedText>
          <ThemedText style={styles.typeLabel}>ТЕОРИЯ</ThemedText>

          <ScrollView
            style={{ width: "100%", flex: 1 }}
            contentContainerStyle={{
              alignItems: "center",
              gap: Spacing.four,
              paddingBottom: Spacing.four,
            }}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[styles.card, { alignItems: "flex-start", width: "100%" }]}
            >
              {lesson.theory.map((rule, i) => (
                <ThemedText
                  key={i}
                  style={[styles.cardText, { textAlign: "left" }]}
                >
                  {i + 1}. {rule}
                </ThemedText>
              ))}
            </View>
          </ScrollView>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={startQuestions}
          >
            <ThemedText style={styles.buttonText}>
              Перейти к заданиям
            </ThemedText>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.outlineButton,
              pressed && styles.pressed,
            ]}
            onPress={handleBack}
          >
            <ThemedText style={styles.outlineText}>Выйти в меню</ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (view === "result") {
    const total = lesson.questions.length;
    const accuracy = Math.round((score / total) * 100);
    const isLevelUp = lessonNumber >= TOTAL_LESSONS;
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <ThemedText style={styles.blockName}>
            {getBlockTitle(lessonNumber)}: {blockName}
          </ThemedText>
          <ThemedText style={styles.lessonNumber}>
            Урок {lessonNumber}/{TOTAL_LESSONS}
          </ThemedText>
          <ThemedText style={styles.title}>
            {isLevelUp ? "Уровень повышен!" : "Урок завершён!"}
          </ThemedText>

          <View style={styles.card}>
            <ThemedText style={styles.cardText}>
              Правильных ответов: {score} из {total}
            </ThemedText>
            <ThemedText style={styles.cardText}>
              Точность: {accuracy}%
            </ThemedText>
            {isLevelUp && (
              <ThemedText
                style={[
                  styles.cardText,
                  { color: "#FF4F6D", fontWeight: "700" },
                ]}
              >
                Поздравляем! Вы завершили все уроки текущего уровня!
              </ThemedText>
            )}
          </View>

          {!isLevelUp ? (
            <Pressable
              style={({ pressed }) => [
                styles.button,
                pressed && styles.pressed,
              ]}
              onPress={startNextLesson}
            >
              <ThemedText style={styles.buttonText}>Следующий урок</ThemedText>
            </Pressable>
          ) : (
            <Pressable
              style={({ pressed }) => [
                styles.button,
                pressed && styles.pressed,
              ]}
              onPress={startNextLesson}
            >
              <ThemedText style={styles.buttonText}>
                Продолжить (новый уровень)
              </ThemedText>
            </Pressable>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.outlineButton,
              pressed && styles.pressed,
            ]}
            onPress={handleBack}
          >
            <ThemedText style={styles.outlineText}>Выйти в меню</ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText style={styles.blockName}>
          {getBlockTitle(lessonNumber)}: {blockName}
        </ThemedText>
        <ThemedText style={styles.lessonNumber}>
          Урок {lessonNumber}/{TOTAL_LESSONS}
        </ThemedText>

        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${((qIndex + 1) / lesson.questions.length) * 100}%` },
            ]}
          />
        </View>

        <ThemedText style={styles.typeLabel}>
          {TYPE_LABELS[currentQ.type]}
        </ThemedText>

        {currentQ.type === "listening" && (
          <Pressable
            style={({ pressed }) => [
              styles.audioButton,
              pressed && styles.pressed,
            ]}
            onPress={replayAudio}
          >
            <ThemedText style={styles.audioText}>🔊 Прослушать</ThemedText>
          </Pressable>
        )}

        <View style={styles.questionCard}>
          <ThemedText style={styles.instruction}>
            {currentQ.instruction}
          </ThemedText>
          {currentQ.type !== "listening" && (
            <ThemedText style={styles.question}>{currentQ.question}</ThemedText>
          )}

          <View style={styles.options}>
            {currentQ.options.map((opt, idx) => {
              const isCorrect = idx === currentQ.correctIndex;
              const isSelected = idx === selected;
              let bg = "#ffffff";
              if (answered && isCorrect) bg = "#90EE90";
              else if (answered && isSelected && !isCorrect) bg = "#FFB6C1";

              return (
                <Pressable
                  key={idx}
                  style={[styles.optionButton, { backgroundColor: bg }]}
                  onPress={() => selectOption(idx)}
                  disabled={answered}
                >
                  <ThemedText style={styles.optionText}>{opt}</ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.outlineButton,
            pressed && styles.pressed,
          ]}
          onPress={handleBack}
        >
          <ThemedText style={styles.outlineText}>Выйти в меню</ThemedText>
        </Pressable>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  safeArea: {
    flex: 1,
    width: "100%",
    maxWidth: 400,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.four,
    gap: Spacing.five,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#a0a0a0",
  },
  lessonNumber: {
    fontSize: 14,
    color: "#FF4F6D",
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  blockName: {
    fontSize: 12,
    color: "#a0a0a0",
    fontWeight: "500",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    color: "#ffffff",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "#a0a0a0",
    textAlign: "center",
  },
  card: {
    backgroundColor: "#4ECDC4",
    borderRadius: 8,
    paddingVertical: 32,
    paddingHorizontal: 24,
    width: "100%",
    alignItems: "center",
    gap: 16,
  },
  cardText: {
    fontSize: 18,
    fontWeight: "500",
    color: "#000000",
    textAlign: "center",
    lineHeight: 26,
  },
  progressBar: {
    width: "100%",
    height: 6,
    backgroundColor: "#333",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#FF4F6D",
    borderRadius: 3,
  },
  typeLabel: {
    fontSize: 14,
    color: "#a0a0a0",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  audioButton: {
    backgroundColor: "#ffffff",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: "center",
  },
  audioText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#000000",
  },
  questionCard: {
    backgroundColor: "#4ECDC4",
    borderRadius: 8,
    paddingVertical: 32,
    paddingHorizontal: 24,
    width: "100%",
    alignItems: "center",
    gap: 20,
  },
  instruction: {
    fontSize: 16,
    fontWeight: "400",
    color: "#000000",
    textAlign: "center",
    lineHeight: 22,
  },
  question: {
    fontSize: 18,
    fontWeight: "600",
    color: "#000000",
    textAlign: "center",
    lineHeight: 24,
  },
  options: {
    width: "100%",
    gap: 12,
    alignItems: "center",
  },
  optionButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    width: "100%",
    maxWidth: 280,
    alignItems: "center",
  },
  optionText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#000000",
  },
  button: {
    backgroundColor: Colors.dark.primary,
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 200,
  },
  pressed: {
    backgroundColor: Colors.dark.primaryPressed,
    transform: [{ scale: 0.98 }],
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  outlineButton: {
    backgroundColor: Colors.dark.primary,
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 200,
  },
  outlineText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
