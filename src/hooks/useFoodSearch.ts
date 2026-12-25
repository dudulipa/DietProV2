import { useLiveQuery } from 'dexie-react-hooks';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { db } from '@/db/database';
import { type FoodFilter, rankFoods } from '@/db/repositories/foodRepo';
import { searchOpenFoodFacts } from '@/services/openFoodFacts';
import type { FoodItem } from '@/types/domain';
import { useOnline } from './usePwaUpdate';

const MIN_ONLINE_CHARS = 3;

/** `ready`: há o que buscar, falta a pessoa pedir. */
type OnlineStatus = 'idle' | 'ready' | 'loading' | 'done' | 'error' | 'offline';

interface FoodSearch {
  local: FoodItem[] | undefined;
  online: { status: OnlineStatus; foods: FoodItem[] };
  /** Inicia ou repete a busca online do termo atual. */
  searchOnline: () => void;
}

/** Catálogo local na hora, a cada tecla; Open Food Facts só quando a pessoa pede, como a API deles exige. */
export function useFoodSearch(query: string, filter: FoodFilter): FoodSearch {
  const catalog = useLiveQuery(() => db.foods.toArray(), []);
  const deferredQuery = useDeferredValue(query);
  const local = useMemo(() => catalog && rankFoods(catalog, deferredQuery, filter), [catalog, deferredQuery, filter]);

  const isOnline = useOnline();
  const [request, setRequest] = useState({ term: '', attempt: 0 });
  const [result, setResult] = useState<{ term: string; foods: FoodItem[]; failed: boolean }>();
  const term = query.trim();
  const canSearch = filter === 'all' && term.length >= MIN_ONLINE_CHARS;
  const active = canSearch && request.term === term;

  useEffect(() => {
    if (!active || !isOnline) return;
    const controller = new AbortController();
    searchOpenFoodFacts(request.term, controller.signal).then(
      (foods) => setResult({ term: request.term, foods, failed: false }),
      () => !controller.signal.aborted && setResult({ term: request.term, foods: [], failed: true }),
    );
    return () => controller.abort();
  }, [request, active, isOnline]);

  const status: OnlineStatus = !canSearch
    ? 'idle'
    : !isOnline
      ? 'offline'
      : !active
        ? 'ready'
        : result?.term !== term
          ? 'loading'
          : result.failed
            ? 'error'
            : 'done';
  const known = useMemo(() => new Set(catalog?.map((food) => food.id)), [catalog]);

  return {
    local,
    online: { status, foods: status === 'done' ? (result?.foods.filter((food) => !known.has(food.id)) ?? []) : [] },
    searchOnline: () => {
      setResult(undefined);
      setRequest(({ attempt }) => ({ term, attempt: attempt + 1 }));
    },
  };
}
