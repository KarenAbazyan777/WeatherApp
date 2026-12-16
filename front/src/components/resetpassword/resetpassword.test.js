import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Context from '../../context';
import UserInfo from '../../state/UserInfo';
import PlaceStore from '../../state/placeStore';
import Settings from '../../state/Settings';
import SignIn from '../SignIn/SignIn';
import Resetpassword from './resetpassword';

const renderPage = () => render(
    <Context.Provider value={{ userinfo: new UserInfo(), placeStore: new PlaceStore(), settings: new Settings() }}>
        <MemoryRouter initialEntries={['/resetpassword/abc123']}>
            <Routes>
                <Route path='/resetpassword/:token' element={<Resetpassword />} />
                <Route path='/signin' element={<SignIn />} />
            </Routes>
        </MemoryRouter>
    </Context.Provider>
);

afterEach(() => {
    delete global.fetch;
});

test('after a successful reset, Sign in says the password was changed', async () => {
    global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }));
    renderPage();

    userEvent.type(screen.getByLabelText(/new password/i), 'Secret1');
    userEvent.type(screen.getByLabelText(/confirm/i), 'Secret1{enter}');

    expect(await screen.findByText(/Your password was changed/)).toBeTruthy();
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ token: 'abc123', userpassword: 'Secret1' });
});

test('an expired link shows an error and stays on the page', async () => {
    global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 400, json: () => Promise.resolve({}) }));
    renderPage();

    userEvent.type(screen.getByLabelText(/new password/i), 'Secret1');
    userEvent.type(screen.getByLabelText(/confirm/i), 'Secret1{enter}');

    expect(await screen.findByText(/expired/i)).toBeTruthy();
    expect(screen.queryByText(/Your password was changed/)).toBeNull();
});
