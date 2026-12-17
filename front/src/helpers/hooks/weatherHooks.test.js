import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Context from '../../context';
import UserInfo from '../../state/UserInfo';
import PlaceStore from '../../state/placeStore';
import Settings from '../../state/Settings';
import Weather from '../../state/Weather';
import ShowCurrentWeather from '../../components/ShowCurrentWeather/ShowCurrentWeather';

// Each test uses its own city, so the module's weather cache can't mix them up
const renderPage = (city) => render(
    <Context.Provider value={{
        userinfo: new UserInfo(), placeStore: new PlaceStore(), settings: new Settings(), currentWeather: new Weather(),
    }}>
        <MemoryRouter initialEntries={[`/now/${city}`]}>
            <Routes>
                <Route path='/now/:placeName' element={<ShowCurrentWeather />} />
                <Route path='/NotFound' element={<p>Not found page</p>} />
            </Routes>
        </MemoryRouter>
    </Context.Provider>
);

const answer = (status) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve({}) });

afterEach(() => {
    delete global.fetch;
});

test('unknown city (404) opens the Not found page', async () => {
    global.fetch = jest.fn(() => answer(404));
    renderPage('Nowhereville');
    expect(await screen.findByText('Not found page')).toBeTruthy();
});

test('weather service problem (500) is not "city not found": message + Try again sends the request again', async () => {
    global.fetch = jest.fn(() => answer(500));
    renderPage('Paris');

    expect((await screen.findByRole('alert')).textContent).toMatch(/not answering/);
    expect(screen.queryByText('Not found page')).toBeNull();
    const calls = global.fetch.mock.calls.length;

    userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(global.fetch.mock.calls.length).toBeGreaterThan(calls);
});

test('no internet (fetch fails) is not "city not found" either: a message is shown', async () => {
    global.fetch = jest.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    renderPage('Rome');
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Not found page')).toBeNull();
});

test('a Latin name one API does not know ("Idzhevan") is asked again by its English name, not sent to Not found', async () => {
    const { renderHook, waitFor } = require('@testing-library/react');
    const { useWeather } = require('./weatherHooks');
    const { weatherUrls } = require('../constants/api');
    const json = (data) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) });
    global.fetch = jest.fn((url) => {
        if (url.includes('/geo/1.0/direct')) return json([{ name: 'Ijevan', country: 'AM' }]);
        if (url.includes('Ijevan%2CAM')) return json({ days: ['ok'] });
        return answer(400); // this API does not know the spelling
    });
    const currentWeather = new Weather();
    const wrapper = ({ children }) => (
        <Context.Provider value={{ placeStore: new PlaceStore(), currentWeather }}>
            <MemoryRouter>{children}</MemoryRouter>
        </Context.Provider>
    );

    const { result, rerender } = renderHook(() => useWeather('Idzhevan', weatherUrls.timeline), { wrapper });

    // renderHook is not a MobX observer, so render again once loading has finished
    await waitFor(() => expect(currentWeather.isLoading).toBe(false));
    rerender();
    expect(result.current.data).toEqual({ days: ['ok'] });
    expect(global.fetch).toHaveBeenCalledTimes(3); // name -> English name -> again with it
    expect(currentWeather.error).toBe('');
});

test('a non-Latin name ("Իջևան,AM") is turned into English BEFORE the weather request', async () => {
    const { renderHook, waitFor } = require('@testing-library/react');
    const { useWeather } = require('./weatherHooks');
    const { weatherUrls } = require('../constants/api');
    const json = (data) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) });
    global.fetch = jest.fn((url) => {
        if (url.includes('/geo/1.0/direct')) return json([{ name: 'Ijevan', country: 'AM' }]);
        if (url.includes('Ijevan%2CAM')) return json({ location: { name: 'Ijevan' } });
        // like WeatherAPI: skips the Armenian letters, finds a village in Yemen by "AM", 200 OK
        return json({ location: { name: "Am Mas'Am" } });
    });
    const currentWeather = new Weather();
    const wrapper = ({ children }) => (
        <Context.Provider value={{ placeStore: new PlaceStore(), currentWeather }}>
            <MemoryRouter>{children}</MemoryRouter>
        </Context.Provider>
    );

    const { result, rerender } = renderHook(() => useWeather('Իջևան,AM', weatherUrls.forecast), { wrapper });

    await waitFor(() => expect(currentWeather.isLoading).toBe(false));
    rerender();
    expect(result.current.data.location.name).toBe('Ijevan');
    expect(global.fetch).toHaveBeenCalledTimes(2); // English name, then the weather with it
});

test('a Latin name goes straight to the weather API (no extra request)', async () => {
    const { renderHook, waitFor } = require('@testing-library/react');
    const { useWeather } = require('./weatherHooks');
    const { weatherUrls } = require('../constants/api');
    global.fetch = jest.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ days: [] }) }));
    const currentWeather = new Weather();
    const wrapper = ({ children }) => (
        <Context.Provider value={{ placeStore: new PlaceStore(), currentWeather }}>
            <MemoryRouter>{children}</MemoryRouter>
        </Context.Provider>
    );

    renderHook(() => useWeather('Gyumri,AM', weatherUrls.timeline), { wrapper });

    await waitFor(() => expect(currentWeather.isLoading).toBe(false));
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][0]).toContain('Gyumri%2CAM');
});

test('useCityName gives the city in the user\'s language, or null when OpenWeather does not know it', async () => {
    const { act, renderHook, waitFor } = require('@testing-library/react');
    const { useCityName } = require('./weatherHooks');
    global.fetch = jest.fn((url) => Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(url.includes('Ijevan')
            ? [{ name: 'Ijevan', country: 'AM', local_names: { en: 'Ijevan', ru: 'Иджеван', hy: 'Իջևան' } }]
            : []),
    }));

    const { result: hy } = renderHook(() => useCityName('Ijevan', 'hy'));
    await waitFor(() => expect(hy.current).toEqual({ name: 'Իջևան', country: 'AM' }));

    const { result: ru } = renderHook(() => useCityName('Ijevan', 'ru'));
    await waitFor(() => expect(ru.current).toEqual({ name: 'Иджеван', country: 'AM' }));

    const { result: unknown } = renderHook(() => useCityName('Nowhere,XX', 'hy'));
    // let the geocoding answer arrive (inside act: it updates the hook's state)
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(global.fetch).toHaveBeenCalledTimes(2); // Ijevan asked once (cached), then Nowhere,XX
    expect(unknown.current).toBeNull(); // the page keeps the weather API's own name
});

test('"London,UK" is looked up as London,GB (UK is not a country code)', async () => {
    const { renderHook, waitFor } = require('@testing-library/react');
    const { useCityName } = require('./weatherHooks');
    global.fetch = jest.fn((url) => Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(url.includes('london%2CGB')
            ? [{ name: 'London', country: 'GB', local_names: { hy: 'Լոնդոն' } }]
            : []),
    }));
    const { result } = renderHook(() => useCityName('london,UK', 'hy'));
    await waitFor(() => expect(result.current).toEqual({ name: 'Լոնդոն', country: 'GB' }));
});
