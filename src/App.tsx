import { loadSeries } from './lib/loadSeries';

const { series, issues } = loadSeries(
  import.meta.glob('./data/*.json', { eager: true, import: 'default' }),
);

export default function App() {
  return (
    <main className="mx-auto max-w-xl p-4">
      <h1 className="text-xl font-bold">series-tracker</h1>
      {series.length === 0 ? (
        <p className="mt-2">作品データはまだありません（シリーズ 0 件）。</p>
      ) : (
        <ul className="mt-2">
          {series.map((s) => (
            <li key={s.id}>
              {s.title}: {s.works.length} 件
            </li>
          ))}
        </ul>
      )}
      {issues.length > 0 && (
        <ul className="mt-4 text-red-700">
          {issues.map((issue) => (
            <li key={`${issue.file} ${issue.path} ${issue.message}`}>
              {issue.file} {issue.path}: {issue.message}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
