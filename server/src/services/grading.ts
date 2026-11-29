/** 客观题判分：严格规范化后比较；数学表达式的同义改写首期不做符号计算，由自评兜底 */

function normalize(text: string): string {
  return text
    .replace(/[\s\u3000]/g, '')
    .replace(/[（）]/g, (m) => (m === '（' ? '(' : ')'))
    .replace(/[，]/g, ',')
    .replace(/[＋]/g, '+')
    .replace(/[－−]/g, '-')
    .replace(/[＝]/g, '=')
    .replace(/[。]/g, '.')
    .replace(/[∏]/g, 'π')
    .replace(/[⅓]/g, '1/3')
    .replace(/[½]/g, '1/2')
    .toLowerCase();
}

/** 统一集合括号写法：去外层 {}、统一分隔符 */
function normalizeSet(text: string): string {
  let s = normalize(text);
  s = s.replace(/^\{+/, '').replace(/\}+$/, '');
  s = s.replace(/[;；]/g, ',');
  const parts = s.split(',').filter(Boolean).map((p) => p.replace(/^\(+|\)+$/g, '')).sort();
  return parts.join('|');
}

export interface GradeInput {
  questionType: '单选' | '多选' | '填空' | '解答';
  expected: string;
  actual: string;
  expectedOptions?: string[] | null;
  selfResult?: 'correct' | 'wrong';
}

export interface GradeOutput {
  auto: boolean;
  correct: boolean | null;
  hint?: string;
}

export function gradeAnswer(input: GradeInput): GradeOutput {
  const { questionType, expected, actual, selfResult } = input;

  if (questionType === '解答') {
    if (selfResult !== 'correct' && selfResult !== 'wrong') {
      return { auto: false, correct: null, hint: '解答题请对照解析自评' };
    }
    return { auto: false, correct: selfResult === 'correct' };
  }

  if (!actual.trim()) return { auto: true, correct: false, hint: '未作答' };

  if (questionType === '单选') {
    let chosen = normalize(actual).replace(/^\(+|\)+$/g, '');
    const first = chosen.charAt(0).toUpperCase();
    chosen = /^[A-D]$/.test(first) ? first : chosen;
    return { auto: true, correct: chosen === normalize(expected).toUpperCase() };
  }

  if (questionType === '多选') {
    let expectedList: string[];
    try {
      const parsed = JSON.parse(expected);
      expectedList = Array.isArray(parsed) ? parsed.map(String) : [expected];
    } catch {
      expectedList = expected.split(',');
    }
    const normalizedExpected = expectedList
      .map((x) => normalize(x).replace(/^\(+|\)+$/g, '').toUpperCase()).filter(Boolean).sort().join('');
    const chosen = normalize(actual).replace(/^[{(+]|[})]+$/g, '').toUpperCase();
    const normalizedActual = chosen.split(/[,，、\s]/).map((x) => x.replace(/^[(+|)]+$/g, '')).filter(Boolean).sort().join('');
    return { auto: true, correct: normalizedExpected === normalizedActual };
  }

  // 填空：先严格比较，再尝试集合/分隔符归一化
  const strict = normalize(expected) === normalize(actual);
  const setMatch = normalizeSet(expected) === normalizeSet(actual);
  if (strict || setMatch) return { auto: true, correct: true };

  return {
    auto: true,
    correct: null,
    hint: '自动判分未能确认答案是否等价，请对照解析自行判断',
  };
}
