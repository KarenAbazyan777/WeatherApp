import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Context from '../../context';
import UserInfo from '../../state/UserInfo';
import PlaceStore from '../../state/placeStore';
import Settings from '../../state/Settings';
import SignUp from './SignUp';

const renderPage = () => render(
    <Context.Provider value={{ userinfo: new UserInfo(), placeStore: new PlaceStore(), settings: new Settings() }}>
        <MemoryRouter initialEntries={['/signup']}>
            <Routes>
                <Route path='/signup' element={<SignUp />} />
                <Route path='/signin' element={<p>Sign in page</p>} />
            </Routes>
        </MemoryRouter>
    </Context.Provider>
);

const answer = (status) => jest.fn(() => Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve({ message: 'from server' }),
}));

const fillForm = () => {
    userEvent.type(screen.getByLabelText(/first name/i), 'Karen');
    userEvent.type(screen.getByLabelText(/last name/i), 'A');
    userEvent.type(screen.getByLabelText(/^email/i), 'k@a.com');
    userEvent.type(screen.getByLabelText(/^password/i), 'Secret1');
};

afterEach(() => {
    delete global.fetch;
});

test('pressing Enter signs up and opens Sign in', async () => {
    global.fetch = answer(201);
    renderPage();
    fillForm();
    userEvent.type(screen.getByLabelText(/^password/i), '{enter}');

    expect(await screen.findByText('Sign in page')).toBeTruthy();
    expect(global.fetch).toHaveBeenCalledTimes(1);
});

test.each([
    [409, 'A user with this email already exists.'],
    [429, 'Too many attempts'],
    [500, 'Something went wrong'],
])('server answers %i -> the right message', async (status, message) => {
    global.fetch = answer(status);
    renderPage();
    fillForm();
    userEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    expect((await screen.findByRole('alert')).textContent).toContain(message);
});
