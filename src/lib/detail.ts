import type { Route, RouteItem, Work } from '../schema';

/** 前提作品を、データに書いた順で返す */
export function prerequisiteWorks(works: readonly Work[], work: Work): Work[] {
  const byId = new Map(works.map((w) => [w.id, w]));
  return work.prerequisites.flatMap((id) => byId.get(id) ?? []);
}

/** 作品が入っているルートと、そのルートでの項目 */
export function routesContaining(
  routes: readonly Route[],
  workId: string,
): { route: Route; item: RouteItem }[] {
  return routes.flatMap((route) => {
    const item = route.items.find((i) => i.workId === workId);
    return item ? [{ route, item }] : [];
  });
}
