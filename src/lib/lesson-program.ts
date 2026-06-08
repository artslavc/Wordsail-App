import AsyncStorage from '@react-native-async-storage/async-storage';

export interface LessonTopic {
  title: string;
  description: string;
}

export const LESSONS_PER_BLOCK = 10;
export const TOTAL_BLOCKS = 20;
export const TOTAL_LESSONS = 200;

const PROGRAM_KEY = 'lessonProgram';
const LESSON_NUMBER_KEY = 'currentLessonNumber';

export async function getOrCreateProgram(level: string): Promise<LessonTopic[]> {
  const saved = await AsyncStorage.getItem(PROGRAM_KEY);
  if (saved) {
    try {
      return JSON.parse(saved) as LessonTopic[];
    } catch {
      // parse error, regenerate
    }
  }
  return generateProgram(level);
}

export async function getCurrentLessonNumber(): Promise<number> {
  const v = await AsyncStorage.getItem(LESSON_NUMBER_KEY);
  return Number(v) || 1;
}

export async function incrementLessonNumber() {
  const current = await getCurrentLessonNumber();
  await AsyncStorage.setItem(LESSON_NUMBER_KEY, String(current + 1));
}

export async function resetProgram() {
  await AsyncStorage.removeItem(PROGRAM_KEY);
  await AsyncStorage.removeItem(LESSON_NUMBER_KEY);
}

export function getBlockIndex(lessonNum: number): number {
  return Math.min(Math.floor((lessonNum - 1) / LESSONS_PER_BLOCK), TOTAL_BLOCKS - 1);
}

export function getBlockTitle(lessonNum: number): string {
  const idx = getBlockIndex(lessonNum);
  return `Блок ${idx + 1}`;
}

export function getBlockName(lessonNum: number): string {
  const names = [
    'Базовые фразы',
    'Представления',
    'Семья',
    'Еда и ресторан',
    'Покупки',
    'Город',
    'Транспорт',
    'Погода',
    'Время',
    'Работа',
    'Образование',
    'Дом',
    'Здоровье',
    'Путешествия',
    'Хобби',
    'Связь',
    'Эмоции',
    'События',
    'Будущее',
    'Свободное общение',
  ];
  const idx = getBlockIndex(lessonNum);
  return names[idx] || `Блок ${idx + 1}`;
}

async function generateProgram(level: string): Promise<LessonTopic[]> {
  const program = buildFallbackProgram(level);
  await AsyncStorage.setItem(PROGRAM_KEY, JSON.stringify(program));
  return program;
}

export async function generateProgramWithAI(
  level: string,
  apiKey: string,
  model: string
): Promise<LessonTopic[]> {
  const names = [
    'Базовые фразы', 'Представления', 'Семья', 'Еда и ресторан', 'Покупки',
    'Город', 'Транспорт', 'Погода', 'Время', 'Работа',
    'Образование', 'Дом', 'Здоровье', 'Путешествия', 'Хобби',
    'Связь', 'Эмоции', 'События', 'Будущее', 'Свободное общение',
  ];

  const prompt = `Create a 200-lesson English learning program for level ${level}.
Divide into 20 blocks (10 lessons each). Block themes:
${names.map((n, i) => `${i + 1}. ${n}`).join('\n')}
Return ONLY valid JSON array of 200 objects with "title" and "description" fields (in Russian).
Format: [{"title": "...", "description": "..."}]
No markdown, no extra text.`;

  try {
    const res = await fetch('https://router.huggingface.co/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 8192,
        temperature: 0.7,
      }),
    });

    console.log('[Program] HTTP status:', res.status);

    if (!res.ok) {
      const errText = await res.text();
      console.warn('[Program] AI failed, status:', res.status, 'body:', errText);
      return buildFallbackProgram(level);
    }

    const json = await res.json();
    const finishReason = json.choices?.[0]?.finish_reason;
    const raw = json.choices?.[0]?.message?.content ?? '';
    console.log('[Program] Response length:', raw.length, 'finish_reason:', finishReason);

    const clean = raw.replace(/```json\s?/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(clean);

    if (Array.isArray(parsed) && parsed.length > 0) {
      console.log('[Program] Parsed items:', parsed.length);
      const program = parsed
        .slice(0, 200)
        .filter((p: any) => p.title && p.description)
        .map((p: any) => ({ title: String(p.title), description: String(p.description) }));

      console.log('[Program] Valid items after filter:', program.length);

      if (program.length >= 50) {
        await AsyncStorage.setItem(PROGRAM_KEY, JSON.stringify(program));
        return program;
      }
    }
  } catch (e) {
    console.warn('[Program] parse error', e);
  }

  return buildFallbackProgram(level);
}

function buildFallbackProgram(level: string): LessonTopic[] {
  const names = [
    'Базовые фразы', 'Представления', 'Семья', 'Еда и ресторан', 'Покупки',
    'Город', 'Транспорт', 'Погода', 'Время', 'Работа',
    'Образование', 'Дом', 'Здоровье', 'Путешествия', 'Хобби',
    'Связь', 'Эмоции', 'События', 'Будущее', 'Свободное общение',
  ];

  const program: LessonTopic[] = [];
  for (let i = 0; i < 200; i++) {
    const blockIdx = Math.floor(i / 10);
    const blockName = names[blockIdx] || `Блок ${blockIdx + 1}`;
    program.push({
      title: `Урок ${i + 1}: ${blockName}`,
      description: `Тема: ${blockName}. Уровень ${level}.`,
    });
  }
  return program;
}
