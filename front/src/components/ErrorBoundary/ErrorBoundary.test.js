import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom';
import Context from '../../context';
import Settings from '../../state/Settings';
import ErrorBoundary from './ErrorBoundary';

const Broken = () => { throw new Error('boom'); };

test('after a page crashes, going to another page shows that page', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {}); // React logs the crash
    render(
        <Context.Provider value={{ settings: new Settings() }}>
            <MemoryRouter initialEntries={['/broken']}>
                <Link to='/fine'>go to a fine page</Link>
                <ErrorBoundary>
                    <Routes>
                        <Route path='/broken' element={<Broken />} />
                        <Route path='/fine' element={<p>Fine page</p>} />
                    </Routes>
                </ErrorBoundary>
            </MemoryRouter>
        </Context.Provider>
    );
    expect(screen.getByText('Something went wrong')).toBeTruthy();

    userEvent.click(screen.getByText('go to a fine page'));
    expect(screen.getByText('Fine page')).toBeTruthy();
    expect(screen.queryByText('Something went wrong')).toBeNull();
    console.error.mockRestore();
});
