import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConfirmDialog from './ConfirmDialog';

// A page with a button that opens the dialog, like "Delete account"
const Page = ({ onConfirm = () => {} }) => {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button type='button' onClick={() => setOpen(true)}>Delete account</button>
            {open && (
                <ConfirmDialog
                    title='Delete your account?'
                    text='This cannot be undone.'
                    cancelText='Cancel'
                    confirmText='Delete'
                    onCancel={() => setOpen(false)}
                    onConfirm={onConfirm}
                />
            )}
        </>
    );
};

test('opens with focus on Cancel and is announced with its title and text', () => {
    render(<Page />);
    userEvent.click(screen.getByText('Delete account'));
    const dialog = screen.getByRole('dialog', { name: 'Delete your account?' });
    expect(dialog.getAttribute('aria-describedby')).toBe(screen.getByText('This cannot be undone.').id);
    expect(screen.getByText('Cancel')).toHaveFocus();
});

test('Esc closes it and the focus goes back to the button that opened it', () => {
    render(<Page />);
    const opener = screen.getByText('Delete account');
    userEvent.click(opener);
    userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
});

test('Tab and Shift+Tab stay inside the dialog', () => {
    render(<Page />);
    userEvent.click(screen.getByText('Delete account'));
    const cancel = screen.getByText('Cancel');
    const del = screen.getByText('Delete');

    userEvent.tab();
    expect(del).toHaveFocus();
    userEvent.tab(); // from the last button back to the first
    expect(cancel).toHaveFocus();
    userEvent.tab({ shift: true }); // from the first back to the last
    expect(del).toHaveFocus();
});

test('a click outside closes it; Delete calls onConfirm', () => {
    const onConfirm = jest.fn();
    render(<Page onConfirm={onConfirm} />);
    userEvent.click(screen.getByText('Delete account'));
    // the dark backdrop around the dialog (it has no role or text to find it by)
    // eslint-disable-next-line testing-library/no-node-access
    userEvent.click(screen.getByRole('dialog').parentElement);
    expect(screen.queryByRole('dialog')).toBeNull();

    userEvent.click(screen.getByText('Delete account'));
    userEvent.click(screen.getByText('Delete'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
});
