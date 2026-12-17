import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Context from '../../context';
import UserInfo from '../../state/UserInfo';
import PlaceStore from '../../state/placeStore';
import Settings from '../../state/Settings';
import Search from './Search';

const city = (id, name) => ({ id, name, admin1: 'Region', country: 'Armenia', country_code: 'AM', feature_code: 'PPL' });
const results = {
    yer: [city(1, 'Yerevan'), city(2, 'Yeraskh')],
    yere: [city(3, 'Yerevan Town'), city(4, 'Yeremia')],
};

const renderSearch = () => {
    const placeStore = new PlaceStore();
    const navigation = jest.fn();
    render(
        <Context.Provider value={{ placeStore, userinfo: new UserInfo(), settings: new Settings() }}>
            <MemoryRouter>
                <Search navigation={navigation} />
            </MemoryRouter>
        </Context.Provider>
    );
    return { placeStore, navigation };
};

beforeEach(() => {
    global.fetch = jest.fn((url) => {
        const text = new URL(url).searchParams.get('name');
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ results: results[text] || [] }) });
    });
});

afterEach(() => {
    delete global.fetch;
});

test('arrows move the highlight; a new list starts with nothing highlighted; Enter opens the highlighted city', async () => {
    const { placeStore, navigation } = renderSearch();
    const input = screen.getByRole('combobox');

    userEvent.type(input, 'yer');
    expect(await screen.findByText('Yeraskh')).toBeInTheDocument();
    userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('option', { name: /Yeraskh/ })).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveAttribute('aria-activedescendant', 'city-2');

    userEvent.type(input, 'e'); // "yere": a new list of cities
    expect(await screen.findByText('Yeremia')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('option', { selected: true })).toBeNull());
    expect(input).not.toHaveAttribute('aria-activedescendant');

    userEvent.keyboard('{ArrowUp}{Enter}'); // up from "nothing" goes to the last one
    expect(placeStore.weather).toMatch(/^Yeremia/);
    expect(navigation).toHaveBeenCalledTimes(1);
});

test('a place is saved under one spelling: "Իջևան", "иджеван" and "Ijevan" all become "IJEVAN,AM"', async () => {
    localStorage.setItem('token', 'test-token');
    const saved = [];
    global.fetch = jest.fn((url, options) => {
        if (url.includes('/geo/1.0/direct')) {
            return Promise.resolve({ ok: true, json: () => Promise.resolve([{ name: 'Ijevan', country: 'AM' }]) });
        }
        if (url.endsWith('/places')) saved.push(JSON.parse(options.body).place);
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ results: [] }) });
    });
    const { placeStore } = renderSearch();

    const names = ['Իջևան', 'иджеван', 'Ijevan'];
    for (const [i, name] of names.entries()) {
        act(() => placeStore.setWeather(name)); // the store change re-renders the observer
        userEvent.click(screen.getByRole('button', { name: /save place/i }));
        await waitFor(() => expect(saved).toHaveLength(i + 1));
        expect(await screen.findByRole('status')).toHaveTextContent(/added/i);
    }
    expect(saved).toEqual(['IJEVAN,AM', 'IJEVAN,AM', 'IJEVAN,AM']);
    localStorage.removeItem('token');
});

test('saving a place that is already saved says so, not "Added"', async () => {
    localStorage.setItem('token', 'test-token');
    global.fetch = jest.fn((url) => {
        if (url.includes('/geo/1.0/direct')) {
            return Promise.resolve({ ok: true, json: () => Promise.resolve([{ name: 'Ijevan', country: 'AM' }]) });
        }
        if (url.endsWith('/places')) {
            return Promise.resolve({ ok: false, status: 409, json: () => Promise.resolve({ message: 'Place already added' }) });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ results: [] }) });
    });
    const { placeStore } = renderSearch();
    act(() => placeStore.setWeather('Ijevan'));

    userEvent.click(screen.getByRole('button', { name: /save place/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('Already in your places');
    localStorage.removeItem('token');
});
