import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useParams } from 'react-router-dom';
import { cityPath } from './paths';

test('city names are encoded in page addresses', () => {
    expect(cityPath('now', 'New York')).toBe('/now/New%20York');
    expect(cityPath('daily', 'Yerevan', '2026-12-17')).toBe('/daily/Yerevan/2026-12-17');
    expect(cityPath('now', 'a/b?c#d%')).toBe('/now/a%2Fb%3Fc%23d%25');
    expect(cityPath('weekly', 'london,UK')).toBe('/weekly/london,UK'); // comma stays readable
});

test('the route gets back exactly the typed name, even with / % ? #', () => {
    const ShowName = () => <p>{useParams().placeName}</p>;
    for (const name of ['a/b', 'what?', 'C#', 'Երևան', 'New York', 'London, UK']) {
        const { unmount } = render(
            <MemoryRouter initialEntries={[cityPath('now', name)]}>
                <Routes>
                    <Route path='/now/:placeName' element={<ShowName />} />
                    <Route path='*' element={<p>no match</p>} />
                </Routes>
            </MemoryRouter>
        );
        expect(screen.getByText(name)).toBeTruthy();
        unmount();
    }
});
