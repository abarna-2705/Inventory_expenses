import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box,
  TextField,
  Button,
  Typography,
  Alert,
  Snackbar,
  CircularProgress,
  InputAdornment,
  IconButton,
  Link,
  useMediaQuery
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { login, clearError } from '../store/slices/authSlice';
import AuthLayout from '../components/Auth/AuthLayout';
import loginIllustration from '../assets/images/spike_auth_illustration.png';

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error, isAuthenticated } = useSelector((state) => state.auth);
  const isMobile = useMediaQuery('(max-width:600px)');
  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'error' });

  const handleSnackbarClose = (event, reason) => {
    if (reason === 'clickaway') return;
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  useEffect(() => {
    if (error) {
      setSnackbar({ open: true, message: error, severity: 'error' });
    }
  }, [error]);

  // Navigate to dashboard when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Clear error when component unmounts
  useEffect(() => {
    return () => {
      dispatch(clearError());
    };
  }, [dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(login(formData));
  };

  const handleChange = (e) => {
    if (error) {
      dispatch(clearError());
    }
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleTogglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  return isMobile ? (
    <Box
      sx={{
        minHeight: '100dvh',
        py: 0,
        px: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(180deg, #4a49c6 0%, #5958cf 100%)',
      }}
    >
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          maxWidth: '100%',
          minHeight: '100dvh',
          bgcolor: '#f6f7fb',
          borderRadius: 0,
          overflow: 'hidden',
          px: 4,
          py: 4,
          boxShadow: 'none',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            insetY: 0,
            left: 0,
            width: 24,
            background: 'linear-gradient(90deg, #4342be 0%, rgba(67, 66, 190, 0) 100%)',
            pointerEvents: 'none',
          }}
        />

        <Box
          component="img"
          src={loginIllustration}
          alt="Login"
          sx={{
            width: '100%',
            maxWidth: 250,
            display: 'block',
            mx: 'auto',
            mt: 1,
            mb: 4,
            filter: 'grayscale(8%)',
          }}
        />

        <Typography
          sx={{
            fontSize: '2.8rem',
            fontWeight: 800,
            color: '#262733',
            textAlign: 'center',
            letterSpacing: '-0.02em',
            mb: 4,
          }}
        >
          Login
        </Typography>

        <Box component="form" onSubmit={handleSubmit} sx={{ position: 'relative', zIndex: 1 }}>
          <Typography sx={inputLabelStyles}>Name</Typography>
          <TextField
            fullWidth
            id="username"
            name="username"
            autoComplete="username"
            autoFocus
            value={formData.username}
            onChange={handleChange}
            disabled={loading}
            variant="outlined"
            size="small"
            sx={inputStyles}
          />

          <Typography sx={inputLabelStyles}>Password</Typography>
          <TextField
            fullWidth
            name="password"
            type={showPassword ? 'text' : 'password'}
            id="password"
            autoComplete="current-password"
            value={formData.password}
            onChange={handleChange}
            disabled={loading}
            variant="outlined"
            size="small"
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={handleTogglePasswordVisibility}
                    edge="end"
                    sx={{ color: '#8b8fa5' }}
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={inputStyles}
          />

          <Link
            component={RouterLink}
            to="/forgot-password"
            sx={{
              display: 'inline-block',
              mt: -0.5,
              mb: 3,
              fontSize: '0.82rem',
              color: '#9da0ad',
              textDecoration: 'none',
              '&:hover': { color: '#6d71c9' },
            }}
          >
            Forgot password?
          </Link>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 3, flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
              <input type="checkbox" id="remember_mobile" style={{ marginRight: '8px' }} />
              <Typography variant="body2" sx={{ color: '#667085', fontWeight: 500 }}>
                Remember this Device
              </Typography>
            </Box>
            <Button
              type="submit"
              variant="contained"
              disabled={loading}
              sx={{
                minWidth: 132,
                py: 1.1,
                px: 3,
                borderRadius: '999px',
                background: 'linear-gradient(135deg, #5f5dcf 0%, #4f4dbf 100%)',
                color: '#fff',
                fontSize: '1.02rem',
                fontWeight: 700,
                textTransform: 'none',
                boxShadow: '0 10px 20px rgba(79, 77, 191, 0.28)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #5452c4 0%, #4644b5 100%)',
                  boxShadow: '0 12px 24px rgba(79, 77, 191, 0.35)',
                },
              }}
            >
              {loading ? <CircularProgress size={22} sx={{ color: '#fff' }} /> : 'Sign In'}
            </Button>
          </Box>

          <Typography sx={{ textAlign: 'center', fontSize: '0.9rem', color: '#6f7283', fontWeight: 500 }}>
            New user?{' '}
            <Link
              component={RouterLink}
              to="/sign_up"
              sx={{
                fontWeight: 700,
                color: '#4f4dbf',
                textDecoration: 'none',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              Sign Up
            </Link>
          </Typography>
        </Box>

        <Snackbar
          open={snackbar.open}
          autoHideDuration={6000}
          onClose={handleSnackbarClose}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert onClose={handleSnackbarClose} severity={snackbar.severity} variant="filled" sx={{ width: '100%' }}>
            {snackbar.message}
          </Alert>
        </Snackbar>
      </Box>
    </Box>
  ) : (
    <AuthLayout
      title="Welcome back !"
      subtitle="Ninja Media Inventory and Expense Management"
    >
      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
        <Box sx={{ mb: 3 }}>
          <Typography
            variant="body2"
            sx={{
              fontWeight: 600,
              color: '#1B2559',
              mb: 1,
              display: 'block'
            }}
          >
            Username
          </Typography>
          <TextField
            fullWidth
            id="username"
            name="username"
            autoComplete="username"
            autoFocus
            value={formData.username}
            onChange={handleChange}
            disabled={loading}
            variant="outlined"
            size="small"
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '8px',
                bgcolor: '#fff',
                '& fieldset': { borderColor: '#E0E5F2' },
                '&:hover fieldset': { borderColor: '#4fc3f7' },
              }
            }}
          />
        </Box>

        <Box sx={{ mb: 3 }}>
          <Typography
            variant="body2"
            sx={{
              fontWeight: 600,
              color: '#1B2559',
              mb: 1,
              display: 'block'
            }}
          >
            Password
          </Typography>
          <TextField
            fullWidth
            name="password"
            type={showPassword ? 'text' : 'password'}
            id="password"
            autoComplete="current-password"
            value={formData.password}
            onChange={handleChange}
            disabled={loading}
            variant="outlined"
            size="small"
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={handleTogglePasswordVisibility}
                    edge="end"
                    sx={{ color: '#D0D5DD' }}
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '8px',
                bgcolor: '#fff',
                '& fieldset': { borderColor: '#E0E5F2' },
                '&:hover fieldset': { borderColor: '#4fc3f7' },
              }
            }}
          />
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <input type="checkbox" id="remember" style={{ marginRight: '8px' }} />
            <Typography variant="body2" sx={{ color: '#667085', fontWeight: 500 }}>
              Remember this Device
            </Typography>
          </Box>
          <Link
            component={RouterLink}
            to="/forgot-password"
            sx={{
              fontSize: '0.875rem',
              fontWeight: 600,
              color: '#0085db',
              textDecoration: 'none',
              '&:hover': { textDecoration: 'underline' }
            }}
          >
            Forgot Password ?
          </Link>
        </Box>

        <Button
          type="submit"
          fullWidth
          variant="contained"
          disabled={loading}
          sx={{
            py: 1.5,
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #0056b3 0%, #0085db 60%, #00a3ff 100%)',
            color: '#fff',
            fontSize: '1rem',
            fontWeight: 700,
            textTransform: 'none',
            boxShadow: '0 4px 14px rgba(0, 133, 219, 0.4)',
            '&:hover': {
              background: 'linear-gradient(135deg, #004999 0%, #0076c6 60%, #0092e0 100%)',
              boxShadow: '0 6px 20px rgba(0, 133, 219, 0.55)',
              transform: 'translateY(-1px)',
            },
            '&:active': {
              transform: 'translateY(0)',
            },
            transition: 'all 0.2s ease',
            mb: 4,
          }}
        >
          {loading ? <CircularProgress size={24} sx={{ color: '#fff' }} /> : 'Sign In'}
        </Button>

        <Box sx={{ textAlign: 'center' }}>
          <Typography
            sx={{
              fontSize: '0.875rem',
              color: '#667085',
              fontWeight: 500,
            }}
          >
            New to Ninja Media?{' '}
            <Link
              component={RouterLink}
              to="/sign_up"
              sx={{
                fontWeight: 600,
                color: '#0085db',
                textDecoration: 'none',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              Create new account
            </Link>
          </Typography>
        </Box>
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleSnackbarClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={handleSnackbarClose} severity={snackbar.severity} variant="filled" sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </AuthLayout>
  );
};

const inputLabelStyles = {
  fontSize: '1.02rem',
  color: '#66697a',
  fontWeight: 500,
  mb: 1,
};

const inputStyles = {
  mb: 2.5,
  '& .MuiOutlinedInput-root': {
    borderRadius: '12px',
    bgcolor: '#f6f7fb',
    '& fieldset': {
      borderColor: '#b8bac6',
      borderWidth: '2px',
    },
    '&:hover fieldset': {
      borderColor: '#8f92a6',
    },
    '&.Mui-focused fieldset': {
      borderColor: '#5f5dcf',
      borderWidth: '2px',
    },
  },
  '& .MuiOutlinedInput-input': {
    py: 1.25,
  },
};

export default Login;
