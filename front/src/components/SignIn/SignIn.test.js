import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Context from '../../context';
import UserInfo from '../../state/UserInfo';
import PlaceStore from '../../state/placeStore';
import Settings from '../../state/Settings';
import SignIn from './SignIn';

const renderPage = (userinfo = new UserInfo()) => render(
    <Context.Provider value={{ userinfo, placeStore: new PlaceStore(), settings: new Settings() }}>
        <MemoryRouter initialEntries={['/signin']}>
            <Routes>
                <Route path='/signin' element={<SignIn />} />
                <Route path='/signup' element={<p>Sign up page</p>} />
                <Route path='/' element={<p>Home page</p>} />
            </Routes>
        </MemoryRouter>
    </Context.Provider>
);

afterEach(() => {
    localStorage.clear();
    delete global.fetch;
});

test('pressing Enter in the password field signs in', async () => {
    global.fetch = jest.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ token: 'abc', useremail: 'k@a.com' }),
    }));
    const userinfo = new UserInfo();
    renderPage(userinfo);

    userEvent.type(screen.getByLabelText(/email/i), ' k@a.com ');
    userEvent.type(screen.getByLabelText(/password/i), 'Secret1{enter}');

    expect(await screen.findByText('Home page')).toBeTruthy();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ useremail: 'k@a.com', userpassword: 'Secret1' });
    expect(localStorage.getItem('token')).toBe('abc');
    expect(userinfo.isAuth).toBe(true);
});

test('wrong password shows an error and keeps the typed email', async () => {
    global.fetch = jest.fn(() => Promise.resolve({
        ok: false,
        status: 401,
        json: () => Promise.resolve({ message: 'Invalid email or password' }),
    }));
    renderPage();

    userEvent.type(screen.getByLabelText(/email/i), 'k@a.com');
    userEvent.type(screen.getByLabelText(/password/i), 'wrong');
    userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Invalid email or password');
    expect(screen.getByLabelText(/email/i).value).toBe('k@a.com');
});

test('"Don\'t have an account?" opens Sign up without reloading the page', () => {
    renderPage();
    const link = screen.getByText(/account\?/i);
    expect(link.getAttribute('href')).toBe('/signup');
    userEvent.click(link);
    expect(screen.getByText('Sign up page')).toBeTruthy();
});

test('nothing typed stays behind: the page opens with empty fields every time', () => {
    const userinfo = new UserInfo();
    const { unmount } = renderPage(userinfo);
    userEvent.type(screen.getByLabelText(/email/i), 'k@a.com');
    userEvent.type(screen.getByLabelText(/password/i), 'Secret1');
    unmount();

    renderPage(userinfo);
    expect(screen.getByLabelText(/email/i).value).toBe('');
    expect(screen.getByLabelText(/password/i).value).toBe('');
});

test('the Sign in button works only when both fields are filled in', () => {
    global.fetch = jest.fn();
    renderPage();
    const button = screen.getByRole('button', { name: 'Sign in' });
    expect(button).toBeDisabled();

    userEvent.type(screen.getByLabelText(/email/i), 'k@a');            // not an email yet
    userEvent.type(screen.getByLabelText(/password/i), 'Secret1');
    expect(button).toBeDisabled();
    userEvent.type(screen.getByLabelText(/email/i), '.com');           // k@a.com
    expect(button).toBeEnabled();

    userEvent.clear(screen.getByLabelText(/password/i));
    expect(button).toBeDisabled();
    userEvent.type(screen.getByLabelText(/email/i), '{enter}');        // Enter does nothing either
    expect(global.fetch).not.toHaveBeenCalled();
});
