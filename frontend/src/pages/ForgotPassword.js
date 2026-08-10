import React, { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Link,
  Snackbar,
  TextField,
  Typography,
} from '@mui/material';
import AuthLayout from '../components/Auth/AuthLayout';
import { authAPI } from '../services/api';

const ForgotPassword = ({ accountType = 'user' }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    severity: 'success',
    message: '',
  });

  const isSupplier = accountType === 'supplier';
  const title = isSupplier ? 'Supplier Forgot Password' : 'Forgot Password';
  const backTo = isSupplier ? '/supplier-login' : '/login';

  const handleClose = () => setSnackbar((prev) => ({ ...prev, open: false }));

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!email.trim()) {
      setSnackbar({
        open: true,
        severity: 'error',
        message: 'Please enter your email',
      });
      return;
    }

    try {
      setLoading(true);
      if (isSupplier) {
        await authAPI.supplierForgotPassword({ email: email.trim() });
      } else {
        await authAPI.forgotPassword({ email: email.trim() });
      }

      setSnackbar({
        open: true,
        severity: 'success',
        message: 'If your account exists, a reset link has been sent to your email.',
      });

      setTimeout(() => {
        navigate(backTo, { replace: true });
      }, 1500);
    } catch (error) {
      setSnackbar({
        open: true,
        severity: 'error',
        message: error?.response?.data?.message || 'Failed to send reset email',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={title}
      subtitle="Enter your email address and we will send you a link to create a new password."
    >
      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>
          Email
        </Typography>
        <TextField
          fullWidth
          size="small"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="name@example.com"
          disabled={loading}
          sx={{
            mb: 3,
            '& .MuiOutlinedInput-root': {
              borderRadius: '8px',
              bgcolor: '#fff',
            },
          }}
        />

        <Button
          type="submit"
          fullWidth
          variant="contained"
          disabled={loading}
          sx={{
            py: 1.4,
            borderRadius: '10px',
            textTransform: 'none',
            fontWeight: 700,
            mb: 2,
          }}
        >
          {loading ? <CircularProgress size={22} sx={{ color: '#fff' }} /> : 'Send Reset Link'}
        </Button>

        <Link component={RouterLink} to={backTo} sx={{ fontWeight: 600, textDecoration: 'none' }}>
          Back to login
        </Link>
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4500}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={handleClose} severity={snackbar.severity} variant="filled" sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </AuthLayout>
  );
};

export default ForgotPassword;
