import type { Issue } from '../lib/integrity';

export function IssueList({ issues }: { issues: readonly Issue[] }) {
  return (
    <section role="alert" className="m-4 rounded-lg border-2 border-special bg-surface p-4">
      <h2 className="font-bold text-special">作品データに問題があるため、読み込めないファイルがあります</h2>
      <ul className="mt-2 space-y-1 text-sm [overflow-wrap:anywhere]">
        {issues.map((issue) => (
          <li key={`${issue.file} ${issue.path} ${issue.message}`}>
            {issue.file} {issue.path}: {issue.message}
          </li>
        ))}
      </ul>
    </section>
  );
}
