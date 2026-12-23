import { z } from 'zod';

export const routeItemSchema = z.strictObject({
  workId: z.string().min(1),
  note: z.string().optional(),
  optional: z.boolean().optional(),
});

export const routeSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  items: z.array(routeItemSchema),
});

export type RouteItem = z.infer<typeof routeItemSchema>;
export type Route = z.infer<typeof routeSchema>;
