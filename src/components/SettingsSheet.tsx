import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import type { Lang } from '../lib/lang';
import { backupFile, exportFile, readImport, summarizeImport } from '../lib/transfer';
import type { ReplaceResult, TrackerStore } from '../lib/store';
import type { SavedState, Series } from '../schema';
import { BUTTON, DANGER, PRIMARY } from './buttonStyles';
import { Confirm } from './Confirm';
import { Sheet } from './Sheet';

type Props = {
  series: readonly Series[];
  state: SavedState;
  store: TrackerStore;
  getToday: () => string;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  /** 保存についての知らせ。後ろの画面は見えないので、ここにも出す */
  notice: ReactNode;
  onClose: () => void;
};

function download(file: { name: string; text: string }, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([file.text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // すぐに捨てると、保存が始まる前に消えるブラウザがある
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-4">
      <h3 className="mb-2 font-display text-lg font-bold">{title}</h3>
      {children}
    </section>
  );
}

const LANGS: { lang: Lang; label: string; example: string }[] = [
  { lang: 'ja', label: '日本語を大きく', example: '日本語の下に、英語を小さく添えます' },
  { lang: 'en', label: '英語を大きく', example: '英語の下に、日本語を小さく添えます' },
];

const change = ({ now, next }: { now: number; next: number }) => (
  <>
    {now}件<span aria-hidden="true"> → </span>
    <span className="sr-only">から</span>
    <strong className="text-ink">{next}件</strong>
  </>
);

export function SettingsSheet(props: Props) {
  const { series, state, store, getToday, notice, onClose } = props;
  const [incoming, setIncoming] = useState<{ name: string; state: SavedState } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [done, setDone] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLButtonElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);

  const exportNow = () => {
    const file = exportFile(state, getToday());
    download(file);
    setDone(`${file.name} を書き出しました。`);
  };

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // 同じファイルを続けて選んでも change が起きるようにする
    input.value = '';
    if (!file) return;
    setIncoming(null);
    setError(null);
    setDone('');
    setResetError(null);
    const result = await readImport(file);
    if (result.ok) setIncoming({ name: file.name, state: result.state });
    else setError(result.message);
  };

  const finish = (message: string, back: HTMLButtonElement | null) => {
    setIncoming(null);
    setResetting(false);
    setDone(message);
    back?.focus();
  };

  /** 置き換えの結果を伝える。保存できなければ取りやめになっている */
  const report = (
    result: ReplaceResult,
    success: string,
    action: string,
    fail: (message: string) => void,
    back: HTMLButtonElement | null,
  ) => {
    setError(null);
    setResetError(null);
    if (result === 'failed') {
      finish('', back);
      fail(`保存できなかったので、${action}を取りやめました。記録は置き換えていません。`);
      return;
    }
    const unsaved = 'このブラウザには保存されないので、ページを閉じると消えます。';
    finish(result === 'saved' ? success : success + unsaved, back);
  };

  const backups = store.backups();
  const saveBackup = (backup: (typeof backups)[number]) => {
    const file = backupFile(backup, getToday());
    download(file, 'text/plain');
    setDone(`${file.name} を書き出しました。`);
  };

  const spoilers = (value: boolean) => (value ? '隠す' : '隠さない');

  return (
    <Sheet titleId="settings-title" onClose={onClose}>
      <h2
        id="settings-title"
        tabIndex={-1}
        className="pb-3 font-display text-2xl font-bold outline-none"
      >
        設定
      </h2>
      {notice}

      <Section title="題名と人物名">
        <div role="radiogroup" aria-label="題名と人物名の表示">
          {LANGS.map(({ lang, label, example }) => (
            <label key={lang} className="flex min-h-12 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="lang"
                checked={props.lang === lang}
                onChange={() => props.onLangChange(lang)}
                className="h-6 w-6 shrink-0 accent-accent"
              />
              <span>
                <span className="block font-bold">{label}</span>
                <span className="block text-sm text-muted">{example}</span>
              </span>
            </label>
          ))}
        </div>
      </Section>

      <Section title="ネタバレ">
        <label className="flex min-h-14 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={state.settings.hideSpoilers}
            onChange={(event) => store.setHideSpoilers(event.currentTarget.checked)}
            className="h-6 w-6 shrink-0 accent-accent"
          />
          <span>
            <span className="block font-bold">未視聴の作品の内容を隠す</span>
            <span className="block text-sm text-muted">
              作中の年代、位置付け、登場人物、別の世界の印、本編との関係。「人物」では、未視聴の作品にだけ出る人物と、予告編でわからない出演も隠します
            </span>
          </span>
        </label>
      </Section>

      <Section title="書き出しと読み込み">
        <p className="mb-3 text-sm text-muted">
          記録はこのブラウザの中だけにあります。別の端末へ移すときや、控えを残すときに使います。
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={exportNow} className={BUTTON}>
            エクスポート
          </button>
          <button
            type="button"
            ref={importRef}
            onClick={() => fileRef.current?.click()}
            className={BUTTON}
          >
            インポート
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          onChange={pick}
          className="hidden"
        />
        {error && (
          <p role="alert" className="mt-3 text-sm font-bold text-special">
            {error}
          </p>
        )}
        {incoming && (
          <Confirm key={incoming.name} title="この内容に置き換えますか？">
            <p className="text-sm text-muted [overflow-wrap:anywhere]">{incoming.name}</p>
            <ul className="mt-2 space-y-2">
              {summarizeImport(series, state, incoming.state).map((summary) => (
                <li key={summary.seriesId} className="border-t border-line pt-2">
                  <p className="font-bold [overflow-wrap:anywhere]">
                    {summary.title ?? `${summary.seriesId}（いまのデータにないシリーズ）`}
                  </p>
                  <p className="text-sm text-muted tabular-nums">
                    視聴済み {change(summary.watched)}
                  </p>
                  <p className="text-sm text-muted tabular-nums">ルート {change(summary.routes)}</p>
                </li>
              ))}
            </ul>
            {incoming.state.settings.hideSpoilers !== state.settings.hideSpoilers && (
              <p className="mt-2 text-sm">
                未視聴の内容: {spoilers(state.settings.hideSpoilers)} →{' '}
                {spoilers(incoming.state.settings.hideSpoilers)}
              </p>
            )}
            <p className="mt-2 text-sm">
              いまの記録とネタバレの設定は、すべてこのファイルの内容になります。
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => finish('', importRef.current)}
                className={BUTTON}
              >
                やめる
              </button>
              <button
                type="button"
                onClick={() => {
                  report(
                    store.replace(incoming.state),
                    '読み込みました。',
                    '読み込み',
                    setError,
                    importRef.current,
                  );
                }}
                className={PRIMARY}
              >
                置き換える
              </button>
            </div>
          </Confirm>
        )}
      </Section>

      {backups.length > 0 && (
        <Section title="退避したデータ">
          <p className="mb-3 text-sm text-muted">
            読み込めなかった記録を、そのまま残したものです。ファイルに保存して控えにできます。
          </p>
          <ul className="space-y-2">
            {backups.map((backup) => (
              <li key={backup.key}>
                <button
                  type="button"
                  onClick={() => saveBackup(backup)}
                  className={`${BUTTON} w-full py-1`}
                >
                  <span className="block">退避データ {backup.number} を保存</span>
                  <span className="block text-xs font-normal text-muted [overflow-wrap:anywhere]">
                    {backup.key}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="初期状態に戻す">
        <button
          type="button"
          ref={resetRef}
          aria-expanded={resetting}
          onClick={() => {
            setDone('');
            setResetError(null);
            setResetting(true);
          }}
          className={`${DANGER} w-full`}
        >
          初期状態に戻す
        </button>
        {resetError && (
          <p role="alert" className="mt-3 text-sm font-bold text-special">
            {resetError}
          </p>
        )}
        {resetting && (
          <Confirm title="本当に初期状態に戻しますか？">
            <p className="mt-1 text-sm">
              全シリーズの視聴記録、ルート、ネタバレの設定が最初の状態になります。元に戻せないので、先にエクスポートすることをおすすめします。
            </p>
            <div className="mt-3 grid gap-2">
              <button type="button" onClick={exportNow} className={BUTTON}>
                先にエクスポートする
              </button>
              <button
                type="button"
                onClick={() => {
                  report(
                    store.reset(),
                    '初期状態に戻しました。',
                    '初期化',
                    setResetError,
                    resetRef.current,
                  );
                }}
                className={DANGER}
              >
                すべて消して初期状態にする
              </button>
              <button type="button" onClick={() => finish('', resetRef.current)} className={BUTTON}>
                やめる
              </button>
            </div>
          </Confirm>
        )}
      </Section>

      <p role="status" className="text-sm font-bold text-accent [overflow-wrap:anywhere]">
        {done}
      </p>
    </Sheet>
  );
}
