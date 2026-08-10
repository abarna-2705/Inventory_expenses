import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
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
import { Link as RouterLink } from 'react-router-dom';

import { Visibility, VisibilityOff } from '@mui/icons-material';
import { login, clearError } from '../store/slices/supplierAuthSlice';
import AuthLayout from '../components/Auth/AuthLayout';
import supplierIllustration from '../assets/images/supplier_auth_illustration.png';

const SupplierLogin = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error, success, isSupplierAuthenticated } = useSelector((state) => state.supplierAuth);
  const isMobile = useMediaQuery('(max-width:600px)');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: true,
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
    if (isSupplierAuthenticated) {
      navigate('/supplier_dashboard', { replace: true });
    }
  }, [isSupplierAuthenticated, navigate]);

  // Clear error when component unmounts or user starts typing
  useEffect(() => {
    return () => {
      dispatch(clearError());
    };
  }, [dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = await dispatch(login(formData));
    if (login.rejected.match(result)) {
      // Error handling is already managed via the selector 'error'
    }
  };

  const handleChange = (e) => {
    if (error || success) {
      dispatch(clearError());
    }
    const { name, type, value, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleTogglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const formContent = (
    <>
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Typography
          variant="subtitle2"
          sx={labelStyle}
        >
          E-mail *
        </Typography>
        <TextField
          fullWidth
          size="small"
          id="email"
          name="email"
          placeholder="yatingzang0215@gmail.com"
          value={formData.email}
          onChange={handleChange}
          disabled={loading}
          sx={inputStyles}
        />

        <Typography
          variant="subtitle2"
          sx={labelStyle}
        >
          Password *
        </Typography>
        <TextField
          fullWidth
          size="small"
          name="password"
          type={showPassword ? 'text' : 'password'}
          id="password"
          placeholder="••••••••••••"
          value={formData.password}
          onChange={handleChange}
          disabled={loading}
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <IconButton onClick={handleTogglePasswordVisibility} edge="end" size="small">
                  {showPassword ? <VisibilityOff sx={{ fontSize: '1.2rem' }} /> : <Visibility sx={{ fontSize: '1.2rem' }} />}
                </IconButton>
              </InputAdornment>
            ),
          }}
          sx={inputStyles}
        />

        <Box sx={{ display: 'flex', alignItems: 'center', mb: 5 }}>
          <Box
            component="input"
            type="checkbox"
            name="rememberMe"
            checked={formData.rememberMe}
            onChange={handleChange}
            sx={{
              width: '18px',
              height: '18px',
              mr: 1.5,
              accentColor: '#1E96FF',
              cursor: 'pointer',
            }}
          />
          <Typography variant="body2" sx={{ color: '#6B7280', fontWeight: 500 }}>
            Keep me signed in
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 3 }}>
          <Link
            component={RouterLink}
            to="/supplier-forgot-password"
            sx={{
              color: '#1E96FF',
              fontWeight: 600,
              textDecoration: 'none',
              '&:hover': { textDecoration: 'underline' },
            }}
          >
            Forgot Password?
          </Link>
        </Box>

        <Button
          type="submit"
          fullWidth
          variant="contained"
          disabled={loading}
          sx={{
            py: 2,
            backgroundColor: '#1E96FF',
            borderRadius: '8px',
            fontSize: '1rem',
            fontWeight: 600,
            textTransform: 'none',
            boxShadow: 'none',
            '&:hover': {
              backgroundColor: '#007FFF',
              boxShadow: '0 4px 12px rgba(30,150,255,0.25)',
            },
          }}
        >
          {loading ? <CircularProgress size={24} color="inherit" /> : 'Sign In'}
        </Button>

        <Box sx={{ mt: 6, display: 'flex', justifyContent: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ color: '#9CA3AF' }}>
            Don't Have an Account?
          </Typography>
          <Link
            component={RouterLink}
            to="/supplier_registration"
            sx={{
              color: '#1E96FF',
              fontWeight: 600,
              textDecoration: 'none',
              '&:hover': { textDecoration: 'underline' },
            }}
          >
            Sign up
          </Link>
        </Box>
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={handleSnackbarClose}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          onClose={handleSnackbarClose}
          severity={snackbar.severity}
          variant="filled"
          sx={{
            width: '100%',
            fontWeight: 600,
            borderRadius: '12px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
            '& .MuiAlert-icon': { fontSize: '1.5rem' }
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );

  return isMobile ? (
    <Box
      sx={{
        minHeight: '100dvh',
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
          minHeight: '100dvh',
          bgcolor: '#f6f7fb',
          overflow: 'hidden',
          px: 4,
          py: 4,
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
          src={supplierIllustration}
          alt="Supplier Login"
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

        {formContent}
      </Box>
    </Box>
  ) : (
    <AuthLayout
      title="Sign in"
      subtitle="Welcome to the Supplier Portal. Empower your business with Ninja Media."
      illustration={supplierIllustration}
    >
      {formContent}
    </AuthLayout>
  );
};

const labelStyle = { 
  fontWeight: 700, 
  color: '#2A3547', 
  mb: 0.8, 
  display: 'block', 
  fontSize: '0.85rem'
};

const inputStyles = {
  mb: 3,
  '& .MuiOutlinedInput-root': {
    backgroundColor: '#F5F9FF',
    borderRadius: '10px',
    fontSize: '0.9rem',
    '& fieldset': { 
      borderColor: 'rgba(0, 0, 0, 0.1) !important',
      borderWidth: '1px !important'
    },
    '&:hover fieldset': { 
      borderColor: 'rgba(0, 0, 0, 0.3) !important' 
    },
    '&.Mui-focused fieldset': { 
      borderColor: '#0085db !important', 
      borderWidth: '1.5px !important'
    },
  },
  '& .MuiOutlinedInput-input': {
    py: 1.2
  }
};

export default SupplierLogin;
