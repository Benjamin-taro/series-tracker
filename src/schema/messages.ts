import { z } from 'zod';
import { ja } from 'zod/locales';

const TYPE_NAMES: Record<string, string> = {
  string: '文字列',
  number: '数値',
  int: '整数',
  boolean: 'true か false',
  array: '配列',
  object: 'オブジェクト',
  record: 'オブジェクト',
  null: 'null',
};

const typeName = (value: unknown): string => {
  const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  return TYPE_NAMES[type] ?? type;
};

const list = (values: readonly unknown[]) => values.map((v) => JSON.stringify(v)).join('、');

// zod の日本語ロケールは型名が英語のまま出るので、よく出る間違いは言い直す。
// ここにないものはロケールの文言になる。
z.config({
  ...ja(),
  customError: (issue) => {
    if (issue.input === undefined && ['invalid_type', 'invalid_value'].includes(issue.code ?? '')) {
      return '項目がない';
    }
    switch (issue.code) {
      case 'invalid_type':
        return `${TYPE_NAMES[issue.expected] ?? issue.expected}で書く（今は${typeName(issue.input)}）`;
      case 'invalid_value':
        return `${list(issue.values)} のどれかにする（今は ${JSON.stringify(issue.input)}）`;
      case 'too_small':
        if (issue.origin === 'string') return '空にできない';
        return `${issue.minimum} ${issue.inclusive ? '以上' : 'より大きい値'}にする`;
      case 'unrecognized_keys':
        return `知らない項目がある: ${list(issue.keys)}`;
      default:
        return undefined;
    }
  },
});
