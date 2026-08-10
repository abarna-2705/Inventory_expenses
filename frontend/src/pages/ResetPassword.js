import React, { useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Link,
  Snackbar,
  TextField,
  Typography,
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import AuthLayout from '../components/Auth/AuthLayout';
import { authAPI } from '../services/api';

const ResetPassword = ({ accountType = 'user' }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    severity: 'success',
    message: '',
  });

  const isSupplier = accountType === 'supplier';
  const backTo = isSupplier ? '/supplier-login' : '/login';
  const invalidToken = useMemo(() => !token, [token]);

  const handleClose = () => setSnackbar((prev) => ({ ...prev, open: false }));

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!token) {
      setSnackbar({ open: true, severity: 'error', message: 'Invalid reset link' });
      return;
    }

    if (newPassword.trim().length < 6) {
      setSnackbar({
        open: true,
        severity: 'error',
        message: 'Password must be at least 6 characters long',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setSnackbar({
        open: true,
        severity: 'error',
        message: 'Passwords do not match',
      });
      return;
    }

    try {
      setLoading(true);
      if (isSupplier) {
        await authAPI.supplierResetPassword({ token, newPassword });
      } else {
        await authAPI.resetForgotPassword({ token, newPassword });
      }

      setSnackbar({
        open: true,
        severity: 'success',
        message: 'Password reset successful. Redirecting to login...',
      });

      setTimeout(() => {
        navigate(backTo, { replace: true });
      }, 1500);
    } catch (error) {
      setSnackbar({
        open: true,
        severity: 'error',
        message: error?.response?.data?.message || 'Failed to reset password',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={isSupplier ? 'Set New Supplier Password' : 'Set New Password'}
      subtitle="Create a new password for your account."
    >
      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
        {invalidToken && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Invalid reset link. Please request a new password reset email.
          </Alert>
        )}

        <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>
          New Password
        </Typography>
        <TextField
          fullWidth
          size="small"
          type={showPassword ? 'text' : 'password'}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          disabled={loading || invalidToken}
          sx={{
            mb: 2,
            '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff' },
          }}
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <IconButton onClick={() => setShowPassword((prev) => !prev)} edge="end">
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            ),
          }}
        />

        <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>
          Confirm Password
        </Typography>
        <TextField
          fullWidth
          size="small"
          type={showConfirmPassword ? 'text' : 'password'}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          disabled={loading || invalidToken}
          sx={{
            mb: 3,
            '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff' },
          }}
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <IconButton onClick={() => setShowConfirmPassword((prev) => !prev)} edge="end">
                  {showConfirmPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            ),
          }}
        />

        <Button
          type="submit"
          fullWidth
          variant="contained"
          disabled={loading || invalidToken}
          sx={{ py: 1.4, borderRadius: '10px', textTransform: 'none', fontWeight: 700, mb: 2 }}
        >
          {loading ? <CircularProgress size={22} sx={{ color: '#fff' }} /> : 'Update Password'}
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

export default ResetPassword;
