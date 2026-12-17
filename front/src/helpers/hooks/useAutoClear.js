import { useEffect } from 'react';

// Hides a message after a while: useAutoClear(error, setError) empties `error`
// 4 s after it is set. The cleanup stops the timer if the page closes first,
// and a new message starts the 4 s again.
export const useAutoClear = (value, setValue, ms = 4000) => {
    useEffect(() => {
        if (!value) return undefined;
        const timer = setTimeout(() => setValue(''), ms);
        return () => clearTimeout(timer);
    }, [value, setValue, ms]);
};
