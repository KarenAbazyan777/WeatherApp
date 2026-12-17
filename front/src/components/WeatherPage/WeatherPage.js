import React, { useContext, useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import Context from '../../context';
import { useT } from '../../i18n';
import Search from '../Search/Search';
import Loading from '../Loading/Loading';

// Shown instead of the spinner when the weather could not be loaded
// (offline or a problem on the weather service's side, not an unknown city).
const LoadError = observer(() => {
    const { currentWeather } = useContext(Context);
    const { t } = useT();
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return (
        <section className='card' role='alert'>
            <p className='error-text'>{offline ? t('weather.offline') : t('weather.unavailable')}</p>
            <button type='button' className='btn btn-primary' onClick={currentWeather.retry}>
                {t('common.tryAgain')}
            </button>
        </section>
    );
});

// Common frame of every weather page: search card on top,
// then either the spinner or the page's own content.
// `sky` ("rain", "night", ...) switches the page background to match the weather.
const WeatherPage = observer(({ navigation, isLoading, sky, children }) => {
    const { currentWeather } = useContext(Context);
    // notFound errors are not shown here: useRedirectOnError opens the NotFound page
    const loadError = isLoading && currentWeather.error && !currentWeather.error.notFound;

    // Keep the last sky while the next city loads (no flash), update when it arrives.
    useEffect(() => {
        if (sky) document.body.dataset.sky = sky;
    }, [sky]);

    // Leaving the weather pages (Home, forms, account): back to the default sky.
    useEffect(() => () => {
        delete document.body.dataset.sky;
    }, []);

    return (
        <main className='page'>
            <Search navigation={navigation} />
            {loadError ? <LoadError /> : isLoading ? <Loading /> : children}
        </main>
    );
});

export default WeatherPage;
