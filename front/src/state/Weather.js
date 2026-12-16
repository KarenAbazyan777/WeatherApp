import { makeAutoObservable } from 'mobx';

// Loading / error state shared by the weather pages.
// The weather data itself lives in the cache in helpers/hooks/weatherHooks.js.
class Weather {
    isLoading = false;
    error = '';
    attempt = 0; // increased by "Try again" to send the request again

    constructor() {
        makeAutoObservable(this, {}, { autoBind: true });
    }

    setIsLoading(bool) {
        this.isLoading = bool;
    }

    setError(error) {
        this.error = error;
    }

    retry() {
        this.error = '';
        this.attempt += 1;
    }
}

export default Weather;
