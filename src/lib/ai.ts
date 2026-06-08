import { AI_CONFIG } from '@/config/ai';

export type TaskType = 'translation' | 'sentence' | 'listening' | 'flashcard';

export interface Question {
  type: TaskType;
  instruction: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface Lesson {
  title: string;
  subtitle: string;
  objectives: string[];
  theory: string[];
  questions: Question[];
}

/**
 * Генерирует урок через AI на основе уровня пользователя.
 * Возвращает JSON с заданиями или null при ошибке.
 */
export async function generateLesson(
  level: string,
  preferredType: TaskType,
  taskCount = 8
): Promise<Lesson | null> {
  const apiKey = AI_CONFIG.apiKey;
  if (!apiKey || apiKey.length < 10) {
    console.warn('[AI] API key not set, using fallback lesson');
    return buildFallbackLesson(level, preferredType, taskCount);
  }

  const prompt = buildPrompt(level, preferredType, taskCount);

  // 1. Try Router API (Inference Providers)
  try {
    const res = await fetch(`${AI_CONFIG.baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: AI_CONFIG.model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 2048,
        temperature: 0.7,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      const raw = json.choices?.[0]?.message?.content ?? '';
      const lesson = parseLesson(raw);
      if (lesson) return lesson;
    } else {
      console.warn('[AI] Router HTTP', res.status);
    }
  } catch (e) {
    console.warn('[AI] Router error', e);
  }

  // 2. Fallback
  return buildFallbackLesson(level, preferredType, taskCount);
}

export async function generateLessonByTopic(
  level: string,
  preferredType: TaskType,
  topic: string,
  description: string,
  taskCount = 8
): Promise<Lesson | null> {
  const apiKey = AI_CONFIG.apiKey;
  if (!apiKey || apiKey.length < 10) {
    return buildFallbackLesson(level, preferredType, taskCount);
  }

  const prompt = buildTopicPrompt(level, preferredType, topic, description, taskCount);

  try {
    const res = await fetch(`${AI_CONFIG.baseURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: AI_CONFIG.model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 4096,
        temperature: 0.7,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      const raw = json.choices?.[0]?.message?.content ?? '';
      const lesson = parseLesson(raw);
      if (lesson) return lesson;
    } else {
      console.warn('[AI] Topic Router HTTP', res.status);
    }
  } catch (e) {
    console.warn('[AI] Topic Router error', e);
  }

  return buildFallbackLesson(level, preferredType, taskCount);
}

function buildPrompt(level: string, preferred: TaskType, count: number): string {
  return buildTopicPrompt(level, preferred, 'General English', `Level ${level} general lesson`, count);
}

function buildTopicPrompt(level: string, preferred: TaskType, topic: string, description: string, count: number): string {
  return `Create an English lesson for level ${level}.
Topic: ${topic}. ${description}.
The user prefers "${preferred}" tasks, but include a mix of all types.
Return ONLY valid JSON in this exact shape (no markdown, no extra text):
{
  "title": "Lesson title in Russian",
  "subtitle": "Short description in Russian",
  "objectives": ["objective 1", "objective 2", "objective 3"],
  "theory": ["Rule 1 in Russian", "Example: ...", "Tip: ..."],
  "questions": [
    {
      "type": "translation|sentence|listening|flashcard",
      "instruction": "explanation in Russian",
      "question": "question text in Russian",
      "options": ["option A", "option B", "option C"],
      "correctIndex": 1
    }
  ]
}
CRITICAL RULES:
- Exactly ${count} questions.
- About 30% of questions should be of type "${preferred}" (not more!).
- translation: options are English words/phrases. question is Russian word to translate.
- sentence: options are complete English sentences, one correct grammar.
- listening: instruction "Какое слово вы слышите?", options are English words (e.g. Water, Waiter, Weather), the question field can be empty or "🔊". The correct answer MUST be an English word that TTS can speak.
- flashcard: options are English words. question shows an emoji or Russian word.
- All options must be short (1-4 words).
- correctIndex is zero-based.
- theory must have 3-5 useful rules/examples for this topic.`;
}

function parseLesson(raw: string): Lesson | null {
  try {
    const clean = raw.replace(/```json\s?/g, '').replace(/```/g, '').trim();
    const data = JSON.parse(clean);
    if (
      data.title &&
      data.questions &&
      Array.isArray(data.questions) &&
      data.questions.every(
        (q: any) =>
          typeof q.question === 'string' &&
          Array.isArray(q.options) &&
          typeof q.correctIndex === 'number'
      )
    ) {
      if (!Array.isArray(data.theory)) data.theory = [];
      if (!Array.isArray(data.objectives)) data.objectives = [];
      return data as Lesson;
    }
  } catch {
    // ignore parse errors
  }
  return null;
}

/**
 * Фолбэк-урок если AI недоступен или ключ не задан.
 */
function buildFallbackLesson(
  level: string,
  preferred: TaskType,
  count: number
): Lesson {
  const allQuestions: Question[] = [
    {
      type: 'translation',
      instruction: 'Выберите правильный перевод',
      question: '"Привет"',
      options: ['Hello', 'Goodbye', 'Please'],
      correctIndex: 0,
    },
    {
      type: 'translation',
      instruction: 'Выберите правильный перевод',
      question: '"Спасибо"',
      options: ['Sorry', 'Thank you', 'Welcome'],
      correctIndex: 1,
    },
    {
      type: 'sentence',
      instruction: 'Составьте предложение из слов',
      question: 'I / like / coffee',
      options: ['I like coffee', 'Like I coffee', 'Coffee I like'],
      correctIndex: 0,
    },
    {
      type: 'sentence',
      instruction: 'Выберите правильный порядок слов',
      question: 'She / is / teacher / a',
      options: ['She is a teacher', 'Is she a teacher', 'A teacher she is'],
      correctIndex: 0,
    },
    {
      type: 'listening',
      instruction: 'Какое слово вы слышите?',
      question: '🔊',
      options: ['Water', 'Waiter', 'Weather'],
      correctIndex: 0,
    },
    {
      type: 'listening',
      instruction: 'Какое слово вы слышите?',
      question: '🔊',
      options: ['Thirteen', 'Thirty', 'Thursday'],
      correctIndex: 0,
    },
    {
      type: 'flashcard',
      instruction: 'Как переводится это слово?',
      question: '🐱 Cat',
      options: ['Cat', 'Dog', 'Bird'],
      correctIndex: 0,
    },
    {
      type: 'flashcard',
      instruction: 'Как переводится это слово?',
      question: '🐕 Dog',
      options: ['Cat', 'Dog', 'Horse'],
      correctIndex: 1,
    },
    {
      type: 'translation',
      instruction: 'Выберите правильный перевод',
      question: '"Как дела?"',
      options: ["How are you?", "Who are you?", "Where are you?"],
      correctIndex: 0,
    },
    {
      type: 'sentence',
      instruction: 'Выберите грамматически правильное предложение',
      question: '',
      options: ['He go to school', 'He goes to school', 'He going to school'],
      correctIndex: 1,
    },
    {
      type: 'listening',
      instruction: 'Какое слово вы слышите?',
      question: '🔊',
      options: ['Tomorrow', 'Today', 'Tonight'],
      correctIndex: 0,
    },
    {
      type: 'flashcard',
      instruction: 'Какое слово обозначает эмоцию?',
      question: '😊',
      options: ['Angry', 'Happy', 'Sad'],
      correctIndex: 1,
    },
  ];

  const shuffled = [...allQuestions].sort(() => Math.random() - 0.5);
  const preferredQs = shuffled.filter((q) => q.type === preferred);
  const otherQs = shuffled.filter((q) => q.type !== preferred);

  const prefCount = Math.ceil(count * 0.3);
  const result: Question[] = [
    ...preferredQs.slice(0, prefCount),
    ...otherQs.slice(0, count - prefCount),
  ].slice(0, count);

  while (result.length < count && shuffled.length > result.length) {
    const next = shuffled.find((q) => !result.includes(q));
    if (next) result.push(next);
    else break;
  }

  return {
    title: `Урок: Базовые фразы (${level})`,
    subtitle: 'Практика разных типов заданий',
    objectives: ['Выучить базовые слова', 'Потренировать перевод', 'Практиковать составление предложений'],
    theory: ['Hello = Привет', 'Thank you = Спасибо', 'В present simple с he/she/it добавляем -s к глаголу'],
    questions: result,
  };
}
