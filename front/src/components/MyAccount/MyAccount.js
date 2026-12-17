import React, { useContext, useEffect, useState } from 'react';
import Context from '../../context';
import { observer } from 'mobx-react-lite';
import Loading from '../Loading/Loading';
import { useNavigate } from 'react-router-dom';
import { toJS } from 'mobx';
import { API_URL, authHeaders } from '../../helpers/constants/api';
import { isLoggedIn, logout, rejectWithStatus } from '../../helpers/auth';
import { useT } from '../../i18n';
import { cityPath } from '../../helpers/paths';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';


const MyAccount = observer(() => {    

    const navigate = useNavigate();
    const {userinfo} = useContext(Context);
    const {placeStore} = useContext(Context);
    const { t } = useT();
    const [showPopup,setShowPopup] = useState(false);

    // translation key of the error to show (e.g. 'account.timeout'), translated when shown
    const [error,setError] = useState('');
    // This page's own loading state (not shared with the weather pages)
    const [loading,setLoading] = useState(true);
    // true after a few seconds of waiting: explain that the server is waking up
    const [slow,setSlow] = useState(false);
    // "Try again" increases this, which runs the loading effect again
    const [attempt,setAttempt] = useState(0);

    const handleError = (err)=>{
        if(err.status === 401){
            logout(userinfo);
            navigate('/signin', { replace: true });
            return;
        }
        setError('common.somethingWrong');
    }

    useEffect (()=>{
        if(!isLoggedIn()){
            navigate('/signin', { replace: true });
            return undefined;
        }
        setError('');
        setLoading(true);
        setSlow(false);

        const controller = new AbortController();
        let timedOut = false;
        // After 4 s tell the user why it takes long; after 75 s stop waiting.
        const slowTimer = setTimeout(()=> setSlow(true), 4000);
        const timeoutTimer = setTimeout(()=>{
            timedOut = true;
            controller.abort();
        }, 75000);

        fetch(`${API_URL}/myaccount`,{
            method:"GET",
            headers: authHeaders(),
            signal: controller.signal,
        })
        .then(res=> res.ok ? res.json() : rejectWithStatus(res))
        .then(result=>{
            userinfo.setAccountInfo(result);
        })
        .catch(err=>{
            if(err.name === 'AbortError'){
                // aborted by the 75 s timeout -> show an error; aborted because we left the page -> nothing
                if(timedOut) setError('account.timeout');
                return;
            }
            if(err.status === 401){
                logout(userinfo);
                navigate('/signin', { replace: true });
                return;
            }
            setError('common.somethingWrong');
        })
        .finally(()=>{
            clearTimeout(slowTimer);
            clearTimeout(timeoutTimer);
            // Cancelled because we left the page (or React re-ran this effect):
            // a newer request may be loading now, so don't hide its spinner.
            if(controller.signal.aborted && !timedOut) return;
            setLoading(false);
        });

        // Leaving the page cancels the request and both timers
        return ()=>{
            clearTimeout(slowTimer);
            clearTimeout(timeoutTimer);
            controller.abort();
        };
   },[userinfo, navigate, attempt])

   const deletePlace = (place)=>{
    // Remove it from the screen right away; undo if the server says no.
    const position = toJS(userinfo.accountInfo.places).indexOf(place);
    userinfo.setPlaces(toJS(userinfo.accountInfo.places).filter((p)=> p !== place));
    setError('');

    fetch(`${API_URL}/deleteplaces`,{
            method:"POST",
            headers: authHeaders(),
            body:JSON.stringify({place})
        })
        .then(res=> res.ok ? res.json() : rejectWithStatus(res))
        // Success: the screen is already right. (Not replaced by the server's list:
        // with two deletes at once, the older answer could bring the other place back.)
        .catch((err)=>{
            // Put back only THIS place, where it was; other changes made meanwhile stay
            const now = userinfo.accountInfo ? toJS(userinfo.accountInfo.places) : null;
            if(now && !now.includes(place)){
                now.splice(Math.min(position, now.length), 0, place);
                userinfo.setPlaces(now);
            }
            handleError(err);
        })
   }

    const deleteAccount = ()=>{
    fetch(`${API_URL}/deleteaccount`,{
            method:"POST",
            headers: authHeaders(),
        })
        .then(res=> res.ok ? res.json() : rejectWithStatus(res))
        .then(()=>{
            logout(userinfo);
            navigate('/', { replace: true });
        })
        .catch(handleError)
   }


    if(loading){
        return (
            <main className='page'>
                <Loading />
                {slow && (
                    <p className='waking-note' role='status'>
                        {t('account.waking')}
                    </p>
                )}
            </main>
        );
    }

    if(error && !userinfo.accountInfo){
        return (
            <main className='page'>
                <section className='card account'>
                    <p className='error-text'>{t(error)}</p>
                    <button type='button' className='btn btn-primary' onClick={()=>setAttempt((n)=>n+1)}>
                        {t('common.tryAgain')}
                    </button>
                </section>
            </main>
        );
    }

    if(!userinfo.accountInfo){
        return null;
    }

    const info = userinfo.accountInfo;
    const initials = `${info.username[0] || ''}${info.userlname[0] || ''}`.toUpperCase();

    const openPlace = (place)=>{
        placeStore.setWeather(place);
        navigate(cityPath('now', place));
    }

    return(
        <main className='page'>
            <section className='card account'>
                <div className='account-head'>
                    <div className='avatar' aria-hidden='true'>{initials}</div>
                    <div className='account-who'>
                        <h1 className='account-name'>{info.username} {info.userlname}</h1>
                        <p className='muted'>{info.useremail}</p>
                    </div>
                    {/* Also in the header, but there it is hidden on phones */}
                    <button type='button' className='btn btn-ghost' onClick={()=>{ logout(userinfo); navigate('/'); }}>
                        {t('common.logOut')}
                    </button>
                </div>

                {error && <p className='error-text'>{t(error)}</p>}

                <h2>{t('account.myPlaces')}</h2>
                {info.places.length > 0 ? (
                    <div className='chips'>
                        {info.places.map((place)=>(
                            <span className='chip' key={place}>
                                <button type='button' className='chip-link' onClick={()=>openPlace(place)}>
                                    {place}
                                </button>
                                <button type='button' className='chip-remove' aria-label={t('account.removePlace', { place })} onClick={()=>deletePlace(place)}>
                                    ×
                                </button>
                            </span>
                        ))}
                    </div>
                ) : (
                    <p className='muted'>{t('account.noPlaces')}</p>
                )}

                <div className='danger-zone'>
                    <p className='muted'>{t('account.dangerNote')}</p>
                    <button type='button' className='btn btn-danger' onClick={()=>setShowPopup(true)}>
                        {t('account.deleteAccount')}
                    </button>
                </div>
            </section>

            {showPopup && (
                <ConfirmDialog
                    title={t('account.deleteQuestion')}
                    text={t('account.cantUndo')}
                    cancelText={t('common.cancel')}
                    confirmText={t('common.delete')}
                    onCancel={()=>setShowPopup(false)}
                    onConfirm={deleteAccount}
                />
            )}
        </main>
    )
});

export default MyAccount;
