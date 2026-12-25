import { useLiveQuery } from 'dexie-react-hooks';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { db } from '@/db/database';
import { type FoodFilter, rankFoods } from '@/db/repositories/foodRepo';
import { searchOpenFoodFacts } from '@/services/openFoodFacts';
import type { FoodItem } from '@/types/domain';
import { useOnline } from './usePwaUpdate';

const DEBOUNCE_MS = 450;
const MIN_ONLINE_CHARS = 3;

type OnlineStatus = 'idle' | 'loading' | 'done' | 'error' | 'offline';

interface FoodSearch {
  local: FoodItem[] | undefined;
  online: { status: OnlineStatus; foods: FoodItem[] };
  retryOnline: () => void;
}

/** Catálogo local na hora, a cada tecla; Open Food Facts logo depois, sem travar a digitação. */
export function useFoodSearch(query: string, filter: FoodFilter): FoodSearch {
  const catalog = useLiveQuery(() => db.foods.toArray(), []);
  const deferredQuery = useDeferredValue(query);
  const local = useMemo(() => catalog && rankFoods(catalog, deferredQuery, filter), [catalog, deferredQuery, filter]);

  const isOnline = useOnline();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ term: string; foods: FoodItem[]; failed: boolean }>();
  const term = query.trim();
  const wantsOnline = filter === 'all' && term.length >= MIN_ONLINE_CHARS;

  useEffect(() => {
    if (!wantsOnline || !isOnline) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchOpenFoodFacts(term, controller.signal).then(
        (foods) => setResult({ term, foods, failed: false }),
        () => !controller.signal.aborted && setResult({ term, foods: [], failed: true }),
      );
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, wantsOnline, isOnline, attempt]);

  const status: OnlineStatus = !wantsOnline
    ? 'idle'
    : !isOnline
      ? 'offline'
      : result?.term !== term
        ? 'loading'
        : result.failed
          ? 'error'
          : 'done';
  const known = useMemo(() => new Set(catalog?.map((food) => food.id)), [catalog]);

  return {
    local,
    online: { status, foods: status === 'done' ? (result?.foods.filter((food) => !known.has(food.id)) ?? []) : [] },
    retryOnline: () => {
      setResult(undefined);
      setAttempt((count) => count + 1);
    },
  };
}
