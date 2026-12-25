import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useFoodSearch } from '../useFoodSearch';

afterEach(() => vi.unstubAllGlobals());

it('só consulta o Open Food Facts quando a pessoa pede, uma vez por termo', async () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ hits: [] })));
  vi.stubGlobal('fetch', fetchMock);
  const { result, rerender } = renderHook(({ query }) => useFoodSearch(query, 'all'), { initialProps: { query: 'gr' } });
  expect(result.current.online.status).toBe('idle');

  rerender({ query: 'granola' });
  expect(result.current.online.status).toBe('ready');
  expect(fetchMock).not.toHaveBeenCalled();

  act(() => result.current.searchOnline());
  await waitFor(() => expect(result.current.online.status).toBe('done'));
  expect(fetchMock).toHaveBeenCalledTimes(1);

  rerender({ query: 'granola diet' });
  expect(result.current.online.status).toBe('ready');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
