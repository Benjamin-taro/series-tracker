import { useEffect, useState } from 'react';
import { watchToday } from '../lib/date';

export function useToday(getToday: () => string): string {
  const [today, setToday] = useState(getToday);
  useEffect(() => watchToday(document, getToday, setToday), [getToday]);
  return today;
}
