import React, { useEffect, useId, useRef } from 'react';

// A small accessible "Are you sure?" dialog:
// - focus moves into it (to Cancel, the safe choice) and comes back when it closes
// - Tab / Shift+Tab stay inside it, Esc or a click outside closes it
// - screen readers read its title and text (aria-labelledby / aria-describedby)
const ConfirmDialog = ({ title, text, confirmText, cancelText, onConfirm, onCancel }) => {
    const titleId = useId();
    const textId = useId();
    const dialogRef = useRef(null);
    const cancelRef = useRef(null);

    useEffect(() => {
        const opener = document.activeElement; // the button that opened the dialog
        cancelRef.current.focus();
        return () => {
            if (opener && opener.focus) opener.focus();
        };
    }, []);

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.stopPropagation();
            onCancel();
            return;
        }
        if (e.key !== 'Tab') return;
        // Keep the focus inside: from the last button go to the first, and back
        const buttons = dialogRef.current.querySelectorAll('button');
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    };

    return (
        <div className='modal-backdrop' onClick={onCancel}>
            <div
                ref={dialogRef}
                className='card modal'
                role='dialog'
                aria-modal='true'
                aria-labelledby={titleId}
                aria-describedby={textId}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={handleKeyDown}
            >
                <h2 id={titleId}>{title}</h2>
                <p id={textId} className='muted'>{text}</p>
                <div className='modal-actions'>
                    <button ref={cancelRef} type='button' className='btn btn-ghost' onClick={onCancel}>{cancelText}</button>
                    <button type='button' className='btn btn-danger-solid' onClick={onConfirm}>{confirmText}</button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmDialog;
