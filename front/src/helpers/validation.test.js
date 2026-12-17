import { isValidEmail, isValidName, isValidPassword } from './validation';

test('names in any language are accepted', () => {
    for (const name of ['Karen', 'Карен', 'Կարեն', "O'Neil", 'Anne-Marie', 'Jean Luc', ' Karen ']) {
        expect([name, isValidName(name)]).toEqual([name, true]);
    }
});

test('names with digits or symbols, empty or too long are rejected', () => {
    for (const name of ['', '   ', 'Karen1', '<b>Karen</b>', 'a@b', 'K'.repeat(51)]) {
        expect([name, isValidName(name)]).toEqual([name, false]);
    }
});

test('email and password rules', () => {
    expect(isValidEmail(' k@a.com ')).toBe(true);
    expect(isValidEmail('k@a')).toBe(false);
    expect(isValidPassword('Secret1')).toBe(true);
    expect(isValidPassword('secret')).toBe(false); // one kind of character only
    expect(isValidPassword('Ab1')).toBe(false);    // too short
});

test('a password can be at most 72 bytes (the server limit), counted in bytes, not letters', () => {
    expect(isValidPassword('Ab1' + 'a'.repeat(69))).toBe(true);   // 72 bytes
    expect(isValidPassword('Ab1' + 'a'.repeat(70))).toBe(false);  // 73 bytes
    expect(isValidPassword('Ab1' + 'ա'.repeat(34))).toBe(true);   // 3 + 34*2 = 71 bytes
    expect(isValidPassword('Ab1' + 'ա'.repeat(35))).toBe(false);  // 3 + 35*2 = 73 bytes, only 38 letters
});
