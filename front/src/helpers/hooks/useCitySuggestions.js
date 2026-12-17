import { useEffect, useState } from 'react';
import { weatherUrls } from '../constants/api';

const MIN_LENGTH = 2;   // start suggesting after 2 letters
const DEBOUNCE_MS = 250; // wait until the user stops typing for a moment
const CACHE_MAX_ENTRIES = 50;
const cache = new Map(); // "yer" -> [...results], so typing back and forth is instant

// Open-Meteo finds "Москва" only with language=ru and "Երևան" only with language=hy,
// so the language is picked from the letters the user types.
export const searchLanguage = (text) => {
    if (/\p{Script=Armenian}/u.test(text)) return 'hy';
    if (/\p{Script=Cyrillic}/u.test(text)) return 'ru';
    return 'en';
};

// Open-Meteo result -> what the dropdown needs
const toSuggestion = (r) => ({
    id: r.id,
    name: r.name,
    details: [r.admin1, r.country].filter(Boolean).join(', '),
    country: (r.country_code || '').toUpperCase(), // shown as a small badge, e.g. AM
    // "Yerevan,AM": a format all three weather APIs understand
    place: `${r.name},${r.country_code}`,
});

// Returns city suggestions for the text typed in the search box.
export const useCitySuggestions = (query) => {
    const [suggestions, setSuggestions] = useState([]);
    const text = query.trim().toLowerCase();

    useEffect(() => {
        if (text.length < MIN_LENGTH) {
            setSuggestions([]);
            return undefined;
        }
        if (cache.has(text)) {
            setSuggestions(cache.get(text));
            return undefined;
        }

        const controller = new AbortController();
        const timer = setTimeout(() => {
            fetch(weatherUrls.citySearch(text, searchLanguage(text)), { signal: controller.signal })
                .then((res) => {
                    // an error answer (429, 500...) must not be saved as "no cities"
                    if (!res.ok) throw new Error(`City search failed: ${res.status}`);
                    return res.json();
                })
                .then((data) => {
                    // drop exact duplicates (same name, region and country)
                    const seen = new Set();
                    const list = (data.results || [])
                        // only cities, towns and villages (feature codes PPL...), not airports or countries
                        .filter((r) => !r.feature_code || r.feature_code.startsWith('PPL'))
                        .map(toSuggestion)
                        .filter((s) => {
                            const key = `${s.name}|${s.details}`;
                            if (seen.has(key)) return false;
                            seen.add(key);
                            return true;
                        });
                    cache.set(text, list);
                    if (cache.size > CACHE_MAX_ENTRIES) {
                        cache.delete(cache.keys().next().value); // drop the oldest search
                    }
                    setSuggestions(list);
                })
                .catch(() => {
                    // aborted because the user kept typing, or offline: just show nothing
                });
        }, DEBOUNCE_MS);

        // a newer keystroke cancels this one (both the wait and the request)
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [text]);

    return suggestions;
};
