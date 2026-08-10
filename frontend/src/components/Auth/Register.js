import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  Container,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Snackbar,
  IconButton,
  InputAdornment,
  FormHelperText,
  useMediaQuery
} from '@mui/material';
import {
  Visibility,
  VisibilityOff,
  PersonAdd,
  Business,
  Email,
  Phone,
  Lock
} from '@mui/icons-material';
import { register } from '../../store/slices/authSlice';
import loginIllustration from '../../assets/images/spike_auth_illustration.png';

const Register = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const isMobile = useMediaQuery('(max-width:600px)');

  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    department: '',
    phone: '',
    location: '',
    role: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const handleSnackbarClose = (event, reason) => {
    if (reason === 'clickaway') return;
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  useEffect(() => {
    if (error) {
      setSnackbar({ open: true, message: error, severity: 'error' });
    }
  }, [error]);

  const departments = [
    'IT',
    'Finance',
    'Human Resources',
    'Technical Operation',
    'Marketing',
    'Sales',
    'Procurement',
    'Warehouse',
    'Quality Assurance',
    'Administration'
  ];

  const roles = [
    { label: 'Staff', value: 'STAFF' },
    { label: 'Manager', value: 'MANAGER' },
    { label: 'Admin', value: 'ADMIN' }
  ];

  const validateForm = () => {
    const errors = {};

    // Name-only regex (letters and spaces only, no digits/special chars)
    const nameRegex = /^[A-Za-z\s]+$/;

    // First name validation
    if (!formData.firstName.trim()) {
      errors.firstName = 'First name is required';
    } else if (!nameRegex.test(formData.firstName.trim())) {
      errors.firstName = 'First name must not contain numbers or special characters';
    }

    // Last name validation
    if (!formData.lastName.trim()) {
      errors.lastName = 'Last name is required';
    } else if (!nameRegex.test(formData.lastName.trim())) {
      errors.lastName = 'Last name must not contain numbers or special characters';
    }

    // Username validation
    if (!formData.username.trim()) {
      errors.username = 'Username is required';
    } else if (formData.username.length < 3) {
      errors.username = 'Username must be at least 3 characters';
    }

    // Email validation - must contain @ and end in .com or .in
    const emailRegex = /^[^\s@]+@[^\s@]+\.(com|in)$/i;
    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!emailRegex.test(formData.email.trim())) {
      errors.email = 'Email must be valid and end with .com or .in';
    }

    // Password validation - min 8 chars, 1 uppercase, 1 number, 1 special char
    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_\-+=[\]{};:'",.<>/?\\|`~]).{8,}$/;
    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (!passwordRegex.test(formData.password)) {
      errors.password = 'Password must be at least 8 characters and include one uppercase letter, one number, and one special character';
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    // Department validation
    if (!formData.department) {
      errors.department = 'Department is required';
    }

    // Role validation
    if (!formData.role) {
      errors.role = 'Role is required';
    }

    // Location validation - text only, required
    const locationRegex = /^[A-Za-z\s]+$/;
    if (!formData.location.trim()) {
      errors.location = 'Location is required';
    } else if (!locationRegex.test(formData.location.trim())) {
      errors.location = 'Location must contain letters only';
    }

    // Phone validation - exactly 10 digits, numbers only
    if (!formData.phone.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!/^\d{10}$/.test(formData.phone.trim())) {
      errors.phone = 'Phone number must contain exactly 10 digits';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear specific field error when user starts typing
    if (formErrors[name]) {
      setFormErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      setSnackbar({ open: true, message: 'Please fix the errors highlighted below', severity: 'error' });
      return;
    }

    try {
      const resultAction = await dispatch(register({
        username: formData.username,
        email: formData.email,
        password: formData.password,
        first_name: formData.firstName,
        last_name: formData.lastName,
        department: formData.department,
        phone: formData.phone,
        location: formData.location,
        role: formData.role
      }));

      if (register.fulfilled.match(resultAction)) {
        setRegistrationSuccess(true);
        setSnackbar({ open: true, message: 'Registration Successful! Please wait for admin approval.', severity: 'success' });
        // Reset form
        setFormData({
          username: '',
          email: '',
          password: '',
          confirmPassword: '',
          firstName: '',
          lastName: '',
          department: '',
          phone: '',
          location: '',
          role: ''
        });
      }
    } catch (error) {
      // Error already displayed via state
    }
  };

  if (registrationSuccess) {
    return (
      <Container component="main" maxWidth="sm">
        <Box
          sx={{
            marginTop: 8,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Paper elevation={3} sx={{ padding: 4, width: '100%' }}>
            <Box sx={{ textAlign: 'center' }}>
              <PersonAdd sx={{ fontSize: 48, color: 'success.main', mb: 2 }} />
              <Typography component="h1" variant="h4" gutterBottom>
                Registration Successful!
              </Typography>
              <Typography variant="body1" color="text.secondary" paragraph>
                What happens next:
              </Typography>
              <Box sx={{ textAlign: 'left', mb: 3 }}>
                <Typography variant="body2" color="text.secondary">
                  • Your registration request has been sent to the system administrator
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  • The admin will review your application and approve your access
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  • Once approved, you can login with your credentials
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  • You may receive an email notification upon approval
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
                <Button
                  variant="contained"
                  onClick={() => navigate('/login')}
                  sx={{ minWidth: 120 }}
                >
                  Go to Login
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => {
                    setRegistrationSuccess(false);
                    navigate('/register');
                  }}
                  sx={{ minWidth: 120 }}
                >
                  Register Another
                </Button>
              </Box>
            </Box>
          </Paper>
        </Box>
      </Container>
    );
  }

  return (
    <Container
      component="main"
      maxWidth={isMobile ? false : 'md'}
      disableGutters={isMobile}
      sx={isMobile ? {
        minHeight: '100dvh',
        background: 'linear-gradient(180deg, #4a49c6 0%, #5958cf 100%)',
        px: 0,
      } : {}}
    >
      <Box
        sx={{
          marginTop: isMobile ? 0 : 4,
          marginBottom: isMobile ? 0 : 4,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          minHeight: isMobile ? '100dvh' : 'auto',
          justifyContent: isMobile ? 'center' : 'flex-start',
        }}
      >
        <Paper
          elevation={isMobile ? 0 : 3}
          sx={{
            position: 'relative',
            padding: isMobile ? 4 : 4,
            width: '100%',
            minHeight: isMobile ? '100dvh' : 'auto',
            bgcolor: isMobile ? '#f6f7fb' : '#fff',
            borderRadius: isMobile ? 0 : 1,
            overflow: isMobile ? 'hidden' : 'visible',
          }}
        >
          {isMobile && (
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
          )}

          <Box sx={{ textAlign: 'center', mb: 3 }}>
            {isMobile ? (
              <>
                <Box
                  component="img"
                  src={loginIllustration}
                  alt="Register"
                  sx={{
                    width: '100%',
                    maxWidth: 250,
                    display: 'block',
                    mx: 'auto',
                    mt: 1,
                    mb: 3,
                    filter: 'grayscale(8%)',
                  }}
                />
                <Typography
                  component="h1"
                  sx={{
                    fontSize: '2.4rem',
                    fontWeight: 800,
                    color: '#262733',
                    letterSpacing: '-0.02em',
                  }}
                >
                  Register
                </Typography>
              </>
            ) : (
              <>
                <PersonAdd sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
                <Typography component="h1" variant="h4">
                  Create Account
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Register for Ninja Media Inventory Management System access
                </Typography>
              </>
            )}
          </Box>

          <Box component="form" onSubmit={handleSubmit} noValidate>
            <Grid container spacing={2}>
              {/* Personal Information */}
              <Grid item xs={12}>
                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                  <PersonAdd sx={{ mr: 1 }} />
                  Personal Information
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  name="firstName"
                  label="First Name"
                  value={formData.firstName}
                  onChange={handleChange}
                  error={!!formErrors.firstName}
                  helperText={formErrors.firstName}
                  disabled={loading}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  name="lastName"
                  label="Last Name"
                  value={formData.lastName}
                  onChange={handleChange}
                  error={!!formErrors.lastName}
                  helperText={formErrors.lastName}
                  disabled={loading}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  name="username"
                  label="Username"
                  value={formData.username}
                  onChange={handleChange}
                  error={!!formErrors.username}
                  helperText={formErrors.username}
                  disabled={loading}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  name="phone"
                  label="Phone Number"
                  value={formData.phone}
                  onChange={handleChange}
                  error={!!formErrors.phone}
                  helperText={formErrors.phone}
                  disabled={loading}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Phone />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  required
                  fullWidth
                  name="location"
                  label="Location"
                  value={formData.location}
                  onChange={handleChange}
                  error={!!formErrors.location}
                  helperText={formErrors.location}
                  disabled={loading}
                />
              </Grid>

              {/* Account Information */}
              <Grid item xs={12} sx={{ mt: 2 }}>
                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                  <Email sx={{ mr: 1 }} />
                  Account Information
                </Typography>
              </Grid>

              <Grid item xs={12}>
                <TextField
                  required
                  fullWidth
                  name="email"
                  label="Email Address"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  error={!!formErrors.email}
                  helperText={formErrors.email}
                  disabled={loading}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Email />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  name="password"
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={handleChange}
                  error={!!formErrors.password}
                  helperText={formErrors.password}
                  disabled={loading}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Lock />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={() => setShowPassword(!showPassword)}
                          edge="end"
                        >
                          {showPassword ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  name="confirmPassword"
                  label="Confirm Password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  error={!!formErrors.confirmPassword}
                  helperText={formErrors.confirmPassword}
                  disabled={loading}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Lock />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          edge="end"
                        >
                          {showConfirmPassword ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>

              {/* Work Information */}
              <Grid item xs={12} sx={{ mt: 2 }}>
                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                  <Business sx={{ mr: 1 }} />
                  Work Information
                </Typography>
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required error={!!formErrors.department}>
                  <InputLabel>Department</InputLabel>
                  <Select
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                    label="Department"
                    disabled={loading}
                  >
                    {departments.map((dept) => (
                      <MenuItem key={dept} value={dept}>
                        {dept}
                      </MenuItem>
                    ))}
                  </Select>
                  {formErrors.department && (
                    <FormHelperText>{formErrors.department}</FormHelperText>
                  )}
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required error={!!formErrors.role}>
                  <InputLabel>Role</InputLabel>
                  <Select
                    name="role"
                    value={formData.role}
                    onChange={handleChange}
                    label="Role"
                    disabled={loading}
                  >
                    {roles.map((r) => (
                      <MenuItem key={r.value} value={r.value}>
                        {r.label}
                      </MenuItem>
                    ))}
                  </Select>
                  {formErrors.role && (
                    <FormHelperText>{formErrors.role}</FormHelperText>
                  )}
                </FormControl>
              </Grid>

              {/* Submit Button */}
              <Grid item xs={12} sx={{ mt: 3 }}>
                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  size="large"
                  disabled={loading}
                  sx={{ mb: 2 }}
                >
                  {loading ? 'Creating Account...' : 'Create Account'}
                </Button>

                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="body2">
                    Already have an account?{' '}
                    <Link to="/login" style={{ textDecoration: 'none' }}>
                      <Button variant="text" size="small">
                        Sign In
                      </Button>
                    </Link>
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Paper>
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
    </Container>
  );
};

export default Register;