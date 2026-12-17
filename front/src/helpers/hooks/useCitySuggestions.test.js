import { renderHook, waitFor } from '@testing-library/react';
import { useCitySuggestions } from './useCitySuggestions';

afterEach(() => {
    delete global.fetch;
});

const results = { results: [{ id: 1, name: 'Yerevan', admin1: 'Yerevan', country: 'Armenia', feature_code: 'PPLC' }] };

test('an error answer is not saved: the same text is asked again and then shows cities', async () => {
    global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 429, json: () => Promise.resolve({ error: true }) }));
    const { result: firstResult, unmount } = renderHook(() => useCitySuggestions('yere'));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    expect(firstResult.current).toEqual([]);
    unmount();

    global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(results) }));
    const { result } = renderHook(() => useCitySuggestions('yere'));
    await waitFor(() => expect(result.current).toHaveLength(1));
    expect(global.fetch).toHaveBeenCalledTimes(1); // asked again, not taken from the cache
    expect(result.current[0].name).toBe('Yerevan');
});

test('suggestions are asked in the language of the typed letters', async () => {
    const { searchLanguage } = require('./useCitySuggestions');
    expect(searchLanguage('Ереван')).toBe('ru');
    expect(searchLanguage('Երևան')).toBe('hy');
    expect(searchLanguage('Yerevan')).toBe('en');

    global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(results) }));
    renderHook(() => useCitySuggestions('Моск'));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    expect(global.fetch.mock.calls[0][0]).toContain('language=ru');
});
