import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Context from '../../context';
import UserInfo from '../../state/UserInfo';
import PlaceStore from '../../state/placeStore';
import Settings from '../../state/Settings';
import MyAccount from './MyAccount';

const renderPage = () => render(
    <Context.Provider value={{ userinfo: new UserInfo(), placeStore: new PlaceStore(), settings: new Settings() }}>
        <MemoryRouter>
            <MyAccount />
        </MemoryRouter>
    </Context.Provider>
);

beforeEach(() => {
    jest.useFakeTimers();
    localStorage.setItem('token', 'test-token');
});

afterEach(() => {
    jest.useRealTimers();
    localStorage.clear();
    delete global.fetch;
});

test('sleeping server: explains the wait after 4 s, gives up with "Try again" after 75 s', async () => {
    // A request that never answers, but stops when aborted (like a real fetch)
    global.fetch = jest.fn((url, { signal }) => new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }));

    renderPage();
    expect(screen.queryByText(/Waking up the server/)).toBeNull();

    act(() => { jest.advanceTimersByTime(4000); });
    expect(screen.getByText(/Waking up the server/)).toBeTruthy();

    // async act: also lets the aborted request's .catch/.finally run and React re-render
    await act(async () => { jest.advanceTimersByTime(71000); });
    expect(screen.getByText('The server did not answer in time')).toBeTruthy();

    // "Try again" sends the request again
    fireEvent.click(screen.getByText('Try again'));
    expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('awake server: shows the account, no waiting message', async () => {
    jest.useRealTimers();
    global.fetch = jest.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ username: 'Karen', userlname: 'A', useremail: 'k@a.com', places: ['YEREVAN,AM'] }),
    }));

    renderPage();
    expect(await screen.findByText('Karen A')).toBeTruthy();
    expect(screen.getByText('YEREVAN,AM')).toBeTruthy();
    expect(screen.queryByText(/Waking up the server/)).toBeNull();
});

test('StrictMode (effect runs twice): the spinner stays until the account arrives', async () => {
    jest.useRealTimers();
    // Answers after 50 ms, or fails at once when aborted (like a real fetch)
    global.fetch = jest.fn((url, { signal }) => new Promise((resolve, reject) => {
        const timer = setTimeout(() => resolve({
            ok: true,
            json: () => Promise.resolve({ username: 'Karen', userlname: 'A', useremail: 'k@a.com', places: [] }),
        }), 50);
        signal.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
        });
    }));

    render(
        <React.StrictMode>
            <Context.Provider value={{ userinfo: new UserInfo(), placeStore: new PlaceStore(), settings: new Settings() }}>
                <MemoryRouter>
                    <MyAccount />
                </MemoryRouter>
            </Context.Provider>
        </React.StrictMode>
    );
    // let the first (cancelled) request finish its .catch/.finally
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(await screen.findByText('Karen A')).toBeInTheDocument();
});

test('two deletes at once, one fails: only that place comes back', async () => {
    jest.useRealTimers();
    const resolvers = {};
    global.fetch = jest.fn((url, options = {}) => {
        if (url.endsWith('/myaccount')) {
            return Promise.resolve({
                ok: true,
                json: () => Promise.resolve({ username: 'Karen', userlname: 'A', useremail: 'k@a.com', places: ['PARIS', 'ROME', 'OSLO'] }),
            });
        }
        // deleteplaces: wait until the test decides the answer
        const { place } = JSON.parse(options.body);
        return new Promise((resolve) => { resolvers[place] = resolve; });
    });

    renderPage();
    await screen.findByText('PARIS');
    const removeButton = (place) => screen.getByRole('button', { name: `Remove ${place}` });
    fireEvent.click(removeButton('PARIS'));
    fireEvent.click(removeButton('ROME'));
    expect(screen.queryByText('PARIS')).toBeNull();
    expect(screen.queryByText('ROME')).toBeNull();

    await act(async () => {
        resolvers.ROME({ ok: true, json: () => Promise.resolve(['OSLO']) });
        resolvers.PARIS({ ok: false, status: 500, json: () => Promise.resolve({}) });
    });

    expect(screen.getByText('PARIS')).toBeInTheDocument();  // its delete failed: back
    expect(screen.queryByText('ROME')).toBeNull();          // its delete worked: stays gone
    expect(screen.getByText('OSLO')).toBeInTheDocument();
});
