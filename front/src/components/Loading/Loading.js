import React from 'react';
import { observer } from 'mobx-react-lite';
import { useT } from '../../i18n';

const Loading = observer(() => {
    const { t } = useT();
    return (
        <div className='loading' role='status' aria-label={t('common.loading')}>
            <div className='loader'></div>
        </div>
    );
});

export default Loading;
