import React, { useContext, useEffect, useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import CssBaseline from '@mui/material/CssBaseline';
import TextField from '@mui/material/TextField';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import Link from '@mui/material/Link';
import Grid from '@mui/material/Grid';
import Box from '@mui/material/Box';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Typography from '@mui/material/Typography';
import Container from '@mui/material/Container';
import { ThemeProvider } from '@mui/material/styles';
import theme from '../../helpers/theme';
import { isValidEmail, isValidName, isValidPassword } from '../../helpers/validation';
import Context from '../../context'
import { observer } from 'mobx-react-lite';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useT } from '../../i18n';
import { API_URL, jsonHeaders } from '../../helpers/constants/api';
import { rejectWithStatus } from '../../helpers/auth';

// HTTP status from the server -> translation key of the message to show
const SIGNUP_ERRORS = { 409: 'auth.emailTaken', 429: 'common.tooMany' };



const SignUp = observer(() =>{

  
  const navigate = useNavigate();
  const {userinfo} = useContext(Context);
  const { t } = useT();

  // The form lives only in this page: nothing (and no password) stays in a store after leaving it
  const [form, setForm] = useState({ username: '', userlname: '', useremail: '', userpassword: '' });
  const [sending, setSending] = useState(false);
  const [signupError, setSignupError] = useState(''); // translation key, translated when shown

  const {username,userlname,useremail,userpassword} = form;
  const isDisabled = sending || !isValidPassword(userpassword) || !isValidEmail(useremail)
    || !isValidName(username) || !isValidName(userlname);

  const handleInput = (e)=>{
      const { name, value } = e.target;
      setForm((old) => ({ ...old, [name]: value }));
  }

  // Hide the error after 4 s (cleanup stops the timer if the page closes first)
  useEffect(() => {
    if (!signupError) return undefined;
    const timer = setTimeout(() => setSignupError(''), 4000);
    return () => clearTimeout(timer);
  }, [signupError]);

  const handleSignUp = (e)=>{
    e.preventDefault(); // runs from the form's submit (button or Enter): don't reload the page
    if (isDisabled) return;
    setSending(true);
    fetch(`${API_URL}/signup`,{
       method:"POST",
       headers: jsonHeaders,
       body:JSON.stringify({ ...form, useremail: useremail.trim() })
    })
    .then((res)=> res.ok ? res.json() : rejectWithStatus(res))
    .then(()=>{
      userinfo.setIsCreated(true);
      navigate('/signin');
    })
    .catch((err)=>setSignupError(SIGNUP_ERRORS[err.status] || 'common.somethingWrong'))
    .finally(()=>setSending(false));
}
  return (
      <div className='auth-page'>
        {signupError && <div className='alert alert-error' role='alert'>{t(signupError)}</div>}
            <ThemeProvider theme={theme}>
      <Container component="main" maxWidth="xs">
        <CssBaseline />
        <Box
          sx={{
            marginTop: 8,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Avatar sx={{ m: 1, bgcolor: 'secondary.main' }}>
            <LockOutlinedIcon />
          </Avatar>
          <Typography component="h1" variant="h5">
            {t('auth.signUpTitle')}
          </Typography>
          <Box component="form" noValidate sx={{ mt: 3 }} onSubmit={handleSignUp}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  autoComplete="given-name"
                  name="username"
                  required
                  fullWidth
                  id="firstName"
                  label={t('auth.firstName')}
                  autoFocus
                  value={username}
                  onChange={handleInput}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  id="lastname"
                  label={t('auth.lastName')}
                  name="userlname"
                  autoComplete="family-name"
                  value={userlname}
                  onChange={handleInput}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  required
                  fullWidth
                  id="email"
                  label={t('auth.email')}
                  name="useremail"
                  autoComplete="email"
                  value={useremail}
                  onChange={handleInput}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  required
                  fullWidth
                  name="userpassword"
                  label={t('auth.password')}
                  helperText={t('auth.passwordHint')}
                  type="password"
                  id="password"
                  autoComplete="new-password"
                  value={userpassword}
                  onChange={handleInput}
                />
              </Grid>
              <Grid item xs={12}>
                <FormControlLabel disableTypography
                  control={<Checkbox value="allowExtraEmails" color="primary" />}
                  label={t('auth.marketing')}
                />
              </Grid>
            </Grid>
            <Button
              type="submit"
              fullWidth
              variant="contained"
              disabled={isDisabled}
              sx={{ mt: 3, mb: 2 }}
            >
              {t('auth.signUpButton')}
            </Button>
            <Grid container justifyContent="flex-end">
              <Grid item>
                <Link component={RouterLink} to='/signin' variant="body2">
                  {t('auth.haveAccount')}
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

export default SignUp