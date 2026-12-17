import { useContext, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Context from '../../context';
import { weatherUrls } from '../constants/api';

const CACHE_TTL_MS = 10 * 60 * 1000; // weather data stays fresh for 10 minutes
const CACHE_MAX_ENTRIES = 30;
const cache = new Map(); // url -> { time, data, promise }

const fetchJson = (url) => fetch(url).then((res) => {
    if (!res.ok) {
        const error = new Error(`Weather request failed: ${res.status}`);
        // The weather APIs answer 400 or 404 for an unknown place.
        // Anything else (429, 401, 500...) is a problem on their side, not a wrong city.
        error.notFound = res.status === 400 || res.status === 404;
        throw error;
    }
    return res.json();
});

// The three weather APIs understand different languages: Visual Crossing does not
// know "иджеван", WeatherAPI does not know "Երևան". OpenWeather knows both, so it
// gives us the English name ("Ijevan,AM"), which every API understands.
// Asked once per typed name; null when it is not a real place.
const englishNames = new Map(); // "Իջևան" -> Promise<"Ijevan,AM" | null>
export const findEnglishName = (place) => {
    if (!englishNames.has(place)) {
        englishNames.set(place, fetch(weatherUrls.geocode(place))
            .then((res) => (res.ok ? res.json() : []))
            .then((list) => (list[0] ? `${list[0].name},${list[0].country}` : null))
            .catch(() => {
                englishNames.delete(place); // offline: ask again next time
                return null;
            }));
    }
    return englishNames.get(place);
};

// A letter that is not Latin (Armenian, Cyrillic...). Such names are turned into English
// BEFORE asking the weather APIs: WeatherAPI skips letters it does not know and answers
// "Իջևան,AM" with a village in Yemen it found by "AM", with 200 OK, not with an error.
const NON_LATIN_LETTER = /(?!\p{Script=Latin})\p{L}/u;

// Returns the cache entry for makeUrl(place). The same url is requested only once:
// pages asking for it at the same time share one request (entry.promise),
// and later visits get the saved answer right away (entry.data).
const loadWeather = (place, makeUrl) => {
    const url = makeUrl(place);
    const hit = cache.get(url);
    if (hit && Date.now() - hit.time < CACHE_TTL_MS) {
        return hit;
    }

    const entry = { time: Date.now(), data: null, promise: null };
    const name = NON_LATIN_LETTER.test(place)
        ? findEnglishName(place).then((english) => english || place)
        : Promise.resolve(place);
    entry.promise = name
        .then((askedName) => fetchJson(makeUrl(askedName)).catch(async (error) => {
            // A Latin name the API does not know: try once more with OpenWeather's English name
            if (!error.notFound || askedName !== place) throw error;
            const english = await findEnglishName(place);
            if (!english || english.toLowerCase() === place.toLowerCase()) throw error;
            return fetchJson(makeUrl(english));
        }))
        .then((data) => {
            entry.data = data;
            return data;
        })
        .catch((error) => {
            cache.delete(url); // do not remember failures, allow a retry
            throw error;
        });

    cache.delete(url);
    cache.set(url, entry);
    if (cache.size > CACHE_MAX_ENTRIES) {
        cache.delete(cache.keys().next().value); // drop the oldest entry
    }
    return entry;
};

// Loads the weather for `place` into the shared store. makeUrl builds the request
// address from a place name (e.g. weatherUrls.timeline); keep it a stable function.
// Returns { isLoading, data } where data is the latest response (or null).
export const useWeather = (place, makeUrl) => {
    const url = makeUrl(place);
    const { currentWeather } = useContext(Context);
    const attempt = currentWeather.attempt; // "Try again" increases it and runs the effect again
    useRedirectOnError();

    useEffect(() => {
        const entry = loadWeather(place, makeUrl);
        currentWeather.setError('');

        // Cached: show it immediately, no spinner, no request.
        if (entry.data) {
            currentWeather.setIsLoading(false);
            return;
        }

        let cancelled = false;
        currentWeather.setIsLoading(true);

        entry.promise
            .catch((error) => {
                if (!cancelled) currentWeather.setError(error);
            })
            .finally(() => {
                if (!cancelled) currentWeather.setIsLoading(false);
            });

        // A newer request replaces this one: ignore its late answer.
        return () => { cancelled = true; };
    }, [place, makeUrl, currentWeather, attempt]);

    // Data for exactly this url comes from the cache, so a page never shows
    // the previous city's data for a moment. Reading currentWeather.isLoading
    // makes the observer component re-render when the request finishes.
    const hit = cache.get(url);
    const data = hit && hit.data ? hit.data : null;

    return {
        isLoading: currentWeather.isLoading || !data,
        data,
    };
};

// The city comes from the URL (/now/:placeName), so refresh and Back work.
// The store is kept in sync because Search and the menu links read it.
export const usePlace = () => {
    const { placeName } = useParams();
    const { placeStore } = useContext(Context);

    useEffect(() => {
        if (placeName && placeName !== placeStore.weather) {
            placeStore.setWeather(placeName);
        }
    }, [placeName, placeStore]);

    return placeName || placeStore.weather;
};

// When a city is not found, go to the NotFound page.
// Other errors (offline, server problems) stay on the page: WeatherPage shows
// a message with "Try again" instead.
// Runs in an effect, because navigating during render is not allowed.
export const useRedirectOnError = () => {
    const { currentWeather, placeStore } = useContext(Context);
    const navigate = useNavigate();
    const error = currentWeather.error;

    useEffect(() => {
        if (error && error.notFound) {
            currentWeather.setError('');
            placeStore.setWeather('london,UK');
            // replace: Back should not return to the unknown city and redirect again
            navigate('/NotFound', { replace: true });
        }
    }, [error, currentWeather, placeStore, navigate]);
};
