// One place for the form rules, used by SignUp, ForgotPassword and Resetpassword.

const EMAIL = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

// Letters of any language (Karen, Карен, Կարեն), spaces and , . ' -
// (for names like "O'Neil" or "Anne-Marie"), at most 50 characters
const NAME = /^[\p{L} ,.'-]{1,50}$/u;

// At least 6 characters and two of: lowercase, uppercase, digit
const PASSWORD = /^(((?=.*[a-z])(?=.*[A-Z]))|((?=.*[a-z])(?=.*[0-9]))|((?=.*[A-Z])(?=.*[0-9])))(?=.{6,})/;

export const isValidEmail = (value) => EMAIL.test(value.trim());
export const isValidName = (value) => NAME.test(value.trim());
// bcrypt on the server reads only the first 72 bytes, so the server refuses longer
// passwords. Count bytes, not letters: "ա" or "я" is 2 bytes, an emoji is 4.
const MAX_PASSWORD_BYTES = 72;
const utf8Bytes = (text) => {
    let bytes = 0;
    for (const ch of text) {
        const code = ch.codePointAt(0);
        bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
    }
    return bytes;
};

export const isValidPassword = (value) =>
    PASSWORD.test(value) && utf8Bytes(value) <= MAX_PASSWORD_BYTES;
