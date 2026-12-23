import type { Recovery, SaveProblem } from '../lib/store';

const PROBLEM_TEXT: Record<SaveProblem, string> = {
  unavailable:
    'このブラウザでは保存が使えません。変更は、ページを閉じると消えます。残すには、設定からエクスポートしてください。',
  'write-failed':
    '保存できていません。空き容量かブラウザの設定を確かめてください。残すには、設定からエクスポートしてください。',
  'backup-failed':
    '保存されていたデータを読めず、退避もできませんでした。元のデータを守るため、いまの変更は保存していません。残すには、設定からエクスポートしてください。',
  'newer-version':
    '別のタブが新しい形式で保存しました。このタブの変更は保存していません。ページを再読み込みしてください。',
};

/** 保存できていない間、出し続ける */
export function ProblemNotice({ problem }: { problem: SaveProblem | null }) {
  if (!problem) return null;
  return (
    <p
      role="alert"
      className="mb-2 rounded-xl border-2 border-special bg-surface px-3 py-2 text-sm font-bold"
    >
      {PROBLEM_TEXT[problem]}
    </p>
  );
}

export function RecoveryNotice({
  recovery,
  onDismiss,
}: {
  recovery: Recovery | null;
  onDismiss: () => void;
}) {
  if (!recovery) return null;
  const cause =
    recovery.reason === 'unknown-version'
      ? '保存されていた視聴記録が、知らない形式でした。'
      : '保存されていた視聴記録が壊れていました。';
  const result =
    recovery.when === 'load' ? '初期状態で始めています。' : 'このタブの内容で保存し直しました。';

  return (
    <div role="alert" className="mb-2 rounded-xl border-2 border-special bg-surface px-3 py-2">
      <p className="text-sm [overflow-wrap:anywhere]">
        {cause}
        {result}元のデータは、このブラウザの「{recovery.backupKey}」に残しています。設定の「退避したデータ」から、ファイルに保存できます。
      </p>
      <button
        type="button"
        onClick={onDismiss}
        className="min-h-11 px-1 text-sm font-bold underline underline-offset-4"
      >
        わかりました
      </button>
    </div>
  );
}
