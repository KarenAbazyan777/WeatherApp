import { useContext, useMemo } from 'react';
import { createTheme } from '@mui/material/styles';
import Context from '../context';

// The form pages use Material UI. This theme gives MUI the site's own look
// (the same colors, font and rounded buttons as index.css), so Sign in / Sign up
// do not look like a different app, and it follows the light / dark switch.
// Colors are the --accent, --text, --muted, --danger and --surface values of index.css.
const COLORS = {
    light: { accent: '#1f6feb', text: '#0f172a', muted: '#475569', danger: '#dc2626', surface: '#ffffff' },
    dark: { accent: '#4d8dff', text: '#e2e8f0', muted: '#94a3b8', danger: '#f87171', surface: '#1e293b' },
};

const makeTheme = (mode) => {
    const c = COLORS[mode];
    return createTheme({
        palette: {
            mode,
            primary: { main: c.accent },
            error: { main: c.danger },
            text: { primary: c.text, secondary: c.muted },
            background: { paper: c.surface },
        },
        shape: { borderRadius: 12 },
        typography: {
            fontFamily: '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
            h5: { fontWeight: 700 },
            // site buttons: normal case, bold, not "SIGN IN"
            button: { textTransform: 'none', fontWeight: 600, fontSize: '1rem' },
        },
        components: {
            MuiButton: {
                styleOverrides: {
                    root: { borderRadius: 999, paddingTop: 10, paddingBottom: 10, boxShadow: 'none' },
                },
            },
            MuiLink: { defaultProps: { underline: 'hover' } },
        },
    });
};

// Use inside observer() components: reading settings.theme re-renders them on a switch.
// The two themes are built once each, not on every render.
export const useAuthTheme = () => {
    const { settings } = useContext(Context);
    const mode = settings.theme === 'dark' ? 'dark' : 'light';
    return useMemo(() => makeTheme(mode), [mode]);
};
