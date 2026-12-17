import React, { useContext, useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Link from '@mui/material/Link';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import Grid from '@mui/material/Grid';
import Box from '@mui/material/Box';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Typography from '@mui/material/Typography';
import Container from '@mui/material/Container';
import { ThemeProvider } from '@mui/material/styles';
import { useAuthTheme } from '../../helpers/theme';
import Context from '../../context';
import { observer } from 'mobx-react-lite';
import { API_URL, jsonHeaders } from '../../helpers/constants/api';
import { rejectWithStatus } from '../../helpers/auth';
import { useT } from '../../i18n';
import { isValidEmail } from '../../helpers/validation';
import { useAutoClear } from '../../helpers/hooks/useAutoClear';

// HTTP status from the server -> translation key of the message to show
const SIGNIN_ERRORS = { 400: 'auth.invalidLogin', 401: 'auth.invalidLogin', 429: 'common.tooMany' };




const  SignIn = observer(()=>{
  const theme = useAuthTheme(); // MUI in the site's colors, light or dark

  const navigate = useNavigate();
  // Set by the reset-password page after a successful change
  const passwordChanged = useLocation().state?.passwordChanged;

  const {userinfo} = useContext(Context);
  const { t } = useT();

  // The form lives only in this page: nothing (and no password) stays in a store after leaving it
  const [useremail, setUserEmail] = useState('');
  const [userpassword, setUserPassword] = useState('');
  const [sending, setSending] = useState(false);
  // Nothing to send until both fields are filled in (and the email looks like one)
  const isDisabled = sending || !isValidEmail(useremail) || !userpassword;

// translation key (e.g. 'auth.invalidLogin'), translated when shown
const [loginError, setLoginError] = useState('');

// Signed in with a correct password, but the email is not confirmed yet
const [needsVerify, setNeedsVerify] = useState(false);
const [resendMessage, setResendMessage] = useState('');

const resendEmail = ()=>{
  setResendMessage('auth.sending');
  fetch(`${API_URL}/resendverification`,{
     method:"POST",
     headers: jsonHeaders,
     body:JSON.stringify({useremail: useremail.trim()})
  })
  .then((res)=>setResendMessage(res.ok ? 'auth.resendDone' : res.status === 429 ? 'common.tooMany' : 'common.emailFailed'))
  .catch(()=>setResendMessage('common.emailFailed'));
}

// Hide the error after 4 s
useAutoClear(loginError, setLoginError);

  const handleSignIn = (e)=>{
    e.preventDefault(); // runs from the form's submit (button or Enter): don't reload the page
    if (isDisabled) return;
    setSending(true);
    fetch(`${API_URL}/signin`,{
       method:"POST",
       headers: jsonHeaders,
       body:JSON.stringify({ useremail: useremail.trim(), userpassword })
    }).then((res)=> res.ok ? res.json() : rejectWithStatus(res))
    .then((response)=>{
      localStorage.setItem('token',response.token);
      localStorage.setItem('email',response.useremail);
      userinfo.setIsAuth(true);
      userinfo.setIsCreated(false);
      navigate('/');
    })
    .catch((e)=>{
      if(e.code === 'EMAIL_NOT_VERIFIED'){
        setNeedsVerify(true);
        setResendMessage('');
        return;
      }
      setNeedsVerify(false);
      setLoginError(SIGNIN_ERRORS[e.status] || 'common.somethingWrong');
    })
    .finally(()=>setSending(false));
}

  return (
        <div className='auth-page'>
        {loginError && <div className='alert alert-error' role='alert'>{t(loginError)}</div>}
        {userinfo.iscreated && !needsVerify && (
          <div className='alert alert-success' role='status'>
            {t('auth.created')}
          </div>
        )}
        {passwordChanged && !loginError && !needsVerify && (
          <div className='alert alert-success' role='status'>
            {t('auth.passwordChanged')}
          </div>
        )}
        {needsVerify && (
          <div className='alert alert-warning' role='alert'>
            <p>{t('auth.confirmFirst')}</p>
            {resendMessage
              ? <p className='alert-note'>{t(resendMessage)}</p>
              : <button type='button' className='btn btn-primary' onClick={resendEmail}>{t('auth.sendAgain')}</button>}
          </div>
        )}
      <ThemeProvider theme={theme}>
      <Container component="main" maxWidth="xs">
        <Box
          sx={{
            marginTop: 8,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Avatar sx={{ m: 1, bgcolor: 'primary.main' }}>
            <LockOutlinedIcon />
          </Avatar>
          <Typography component="h1" variant="h5">
            {t('auth.signInTitle')}
          </Typography>
          <Box component="form" noValidate sx={{ mt: 1 }} onSubmit={handleSignIn}>
            <TextField  
              margin="normal"
              required
              fullWidth
              id="email"
              label={t('auth.email')}
              name="useremail"
              autoComplete="email"
              autoFocus
              value={useremail}
              onChange={(e) => setUserEmail(e.target.value)}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              name="userpassword"
              label={t('auth.password')}
              type="password"
              id="password"
              autoComplete="current-password"
              value={userpassword}
              onChange={(e) => setUserPassword(e.target.value)}
            />
            <Button
              type="submit"
              disabled={isDisabled}
              fullWidth
              variant="contained"
              sx={{ mt: 3, mb: 2 }}
            >
              {t('auth.signInButton')}
            </Button>
            {/* space-between + spacing: on a phone the two links wrap instead of running together */}
            <Grid container justifyContent="space-between" columnSpacing={2} rowSpacing={1}>
              <Grid item>
                <Link component={RouterLink} to='/forgotpassword' variant="body2">
                  {t('auth.forgot')}
                </Link>
              </Grid>
              <Grid item>
                <Link component={RouterLink} to='/signup' variant="body2">
                  {t('auth.noAccount')}
                </Link>
              </Grid>
            </Grid>
          </Box>
        </Box>
      </Container>
    </ThemeProvider>
        </div>
  );
})

export default SignIn;