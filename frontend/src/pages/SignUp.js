import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box,
  TextField,
  Button,
  Typography,
  Alert,
  CircularProgress,
  InputAdornment,
  IconButton,
  Link,
  MenuItem,
  Snackbar,
  Grid,
  useMediaQuery
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { clearError, register } from '../store/slices/authSlice';
import api from '../services/api';
import AuthLayout from '../components/Auth/AuthLayout';
import loginIllustration from '../assets/images/spike_auth_illustration.png';

const SignUp = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error, isAuthenticated } = useSelector((state) => state.auth);
  const isMobile = useMediaQuery('(max-width:600px)');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    role: '',
    department: '',
    location: '',
    username: '',
    password: '',
    confirm_password: '',
    managerType: '',
    managerId: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [managerOptions, setManagerOptions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const ROLE_OPTIONS = [
    { value: 'CEO', label: 'CEO' },
    { value: 'ADMIN', label: 'Administrator' },
    { value: 'MANAGER', label: 'Manager' },
    { value: 'STAFF', label: 'Staff' }
  ];

  const MANAGER_TYPE_OPTIONS = [
    { value: 'REPORTING_MANAGER', label: 'Reporting Manager' },
    { value: 'MANAGER', label: 'Manager' }
  ];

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

  useEffect(() => {
    if (formData.role === 'STAFF' && formData.managerType) {
      fetchManagers(formData.managerType);
    }
  }, [formData.managerType, formData.role]);

  const fetchManagers = async (type) => {
    try {
      const res = await api.get(`/auth/managers?type=${type}`);
      setManagerOptions(res.data);
    } catch (error) {
      setManagerOptions([]);
    }
  };

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await api.get('/auth/departments');
        setDepartments(res.data.data);
      } catch (error) {
        console.error('Error fetching departments:', error);
        setDepartments([]);
      }
    };
    fetchDepartments();
  }, []);

  const validateForm = () => {
    const errors = {};
    const nameRegex = /^[A-Za-z\s]+$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.(com|in)$/i;
    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_\-+=[\]{};:'",.<>/?\\|`~]).{8,}$/;

    if (!formData.firstName.trim()) errors.firstName = 'First name is required';
    else if (!nameRegex.test(formData.firstName.trim())) errors.firstName = 'No numbers or special characters allowed';

    if (!formData.lastName.trim()) errors.lastName = 'Last name is required';
    else if (!nameRegex.test(formData.lastName.trim())) errors.lastName = 'No numbers or special characters allowed';

    if (!formData.email.trim()) errors.email = 'Email is required';
    else if (!emailRegex.test(formData.email.trim())) errors.email = 'Email must be valid and end with .com or .in';

    if (!formData.phone.trim()) errors.phone = 'Phone number is required';
    else if (!/^\d{10}$/.test(formData.phone.trim())) errors.phone = 'Phone number must be exactly 10 digits';

    if (!formData.role) errors.role = 'Role is required';

    if (formData.role !== 'CEO' && !formData.department) errors.department = 'Department is required';

    if (!formData.location.trim()) errors.location = 'Location is required';
    else if (!nameRegex.test(formData.location.trim())) errors.location = 'Location must contain letters only';

    if (!formData.username.trim()) errors.username = 'Username is required';

    if (!formData.password) errors.password = 'Password is required';
    else if (!passwordRegex.test(formData.password)) errors.password = 'Min 8 chars with 1 uppercase, 1 number, 1 special character';

    if (!formData.confirm_password) errors.confirm_password = 'Please confirm your password';
    else if (formData.password !== formData.confirm_password) errors.confirm_password = 'Passwords do not match';

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    const cleanedData = {
      ...formData,
      department: formData.role === 'CEO' ? null : formData.department,
      managerType: formData.managerType || null,
      managerId: formData.managerId || null
    };

    try {
      await dispatch(register(cleanedData)).unwrap();
      setShowSuccess(true);
      navigate('/login');
    } catch (err) {
      setShowError(true);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (error) {
      dispatch(clearError());
    }

    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }

    if (name === "role" && value === "ADMIN") {
      setFormData({
        ...formData,
        role: value,
        department: "Administration"
      });
      return;
    }

    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleTogglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const formContent = (
    <>
      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
        <Grid container spacing={3}>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>First Name</Typography>
            <TextField
              fullWidth
              name="firstName"
              value={formData.firstName}
              onChange={handleChange}
              required
              error={!!formErrors.firstName}
              helperText={formErrors.firstName}
              variant="outlined"
              size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Last Name</Typography>
            <TextField
              fullWidth
              name="lastName"
              value={formData.lastName}
              onChange={handleChange}
              required
              error={!!formErrors.lastName}
              helperText={formErrors.lastName}
              variant="outlined"
              size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Email Address</Typography>
            <TextField
              fullWidth
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              required
              error={!!formErrors.email}
              helperText={formErrors.email}
              variant="outlined"
              size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Phone Number</Typography>
            <TextField
              fullWidth
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              error={!!formErrors.phone}
              helperText={formErrors.phone}
              variant="outlined"
              size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Role</Typography>
            <TextField
              select
              fullWidth
              name="role"
              value={formData.role}
              onChange={handleChange}
              error={!!formErrors.role}
              helperText={formErrors.role}
              required
              variant="outlined"
              size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
            >
              {ROLE_OPTIONS.map((role) => (
                <MenuItem key={role.value} value={role.value}>
                  {role.label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          {formData.role !== 'CEO' && (
            <Grid item xs={12} sm={6}>
              <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Department</Typography>
              <TextField
                select
                fullWidth
                name="department"
                value={formData.department}
                onChange={handleChange}
                required
                error={!!formErrors.department}
                helperText={formErrors.department}
                disabled={formData.role === "ADMIN"}
                variant="outlined"
                size="small"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
              >
                {departments.map((dept) => (
                  <MenuItem key={dept.id} value={dept.name}>
                    {dept.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          )}

          {(formData.role === 'MANAGER' || formData.role === 'STAFF') && (
            <Grid item xs={12} sm={6}>
              <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Manager Type</Typography>
              <TextField
                select
                fullWidth
                name="managerType"
                value={formData.managerType}
                onChange={handleChange}
                required
                error={!!formErrors.managerType}
                helperText={formErrors.managerType}
                variant="outlined"
                size="small"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
              >
                {MANAGER_TYPE_OPTIONS.map((type) => (
                  <MenuItem key={type.value} value={type.value}>
                    {type.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          )}

          {formData.role === 'STAFF' && formData.managerType && (
            <Grid item xs={12} sm={6}>
              <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Select Manager</Typography>
              <TextField
                select
                fullWidth
                name="managerId"
                value={formData.managerId}
                onChange={handleChange}
                error={!!formErrors.managerId}
                helperText={formErrors.managerId}
                required
                variant="outlined"
                size="small"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
              >
                {managerOptions.map((m) => (
                  <MenuItem key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          )}

          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Location</Typography>
            <TextField
              fullWidth
              name="location"
              value={formData.location}
              onChange={handleChange}
              variant="outlined"
              error={!!formErrors.location}
              helperText={formErrors.location}
              size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Username</Typography>
            <TextField
              fullWidth
              name="username"
              value={formData.username}
              onChange={handleChange}
              error={!!formErrors.username}
              helperText={formErrors.username}
              required
              variant="outlined"
              size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Password</Typography>
            <TextField
              fullWidth
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={handleChange}
              required
              error={!!formErrors.password}
              helperText={formErrors.password}
              variant="outlined"
              size="small"
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={handleTogglePasswordVisibility} edge="end">
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                )
              }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: '#1B2559', mb: 1 }}>Confirm Password</Typography>
            <TextField
              fullWidth
              name="confirm_password"
              type={showPassword ? 'text' : 'password'}
              value={formData.confirm_password}
              onChange={handleChange}
              required
              error={!!formErrors.confirm_password}
              helperText={formErrors.confirm_password}
              variant="outlined"
              size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', bgcolor: '#fff', '& fieldset': { borderColor: '#E0E5F2' }, '&:hover fieldset': { borderColor: '#4fc3f7' } } }}
            />
          </Grid>
        </Grid>

        <Button
          type="submit"
          fullWidth
          variant="contained"
          disabled={loading}
          sx={{
            py: 1.5,
            mt: 6,
            borderRadius: '10px',
            backgroundColor: '#0085db',
            color: '#fff',
            fontSize: '1rem',
            fontWeight: 700,
            textTransform: 'none',
            '&:hover': { backgroundColor: '#006bbd' },
            mb: 4,
            boxShadow: 'none'
          }}
        >
          {loading ? <CircularProgress size={24} sx={{ color: '#fff' }} /> : 'Sign Up'}
        </Button>

        <Box sx={{ textAlign: 'center' }}>
          <Typography
            sx={{
              fontSize: '0.875rem',
              color: '#667085',
              fontWeight: 500,
            }}
          >
            Already have an account?{' '}
            <Link
              component={RouterLink}
              to="/login"
              sx={{
                fontWeight: 600,
                color: '#0085db',
                textDecoration: 'none',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              Sign in now
            </Link>
          </Typography>
        </Box>
      </Box>
      <Snackbar
        open={showSuccess}
        autoHideDuration={6000}
        onClose={() => setShowSuccess(false)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert onClose={() => setShowSuccess(false)} severity="success" sx={{ width: '100%' }}>
          User registered successfully!
        </Alert>
      </Snackbar>

      <Snackbar
        open={showError}
        autoHideDuration={6000}
        onClose={() => setShowError(false)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert onClose={() => setShowError(false)} severity="error" sx={{ width: '100%' }}>
          Registration failed. Please try again.
        </Alert>
      </Snackbar>
    </>
  );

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
          src={loginIllustration}
          alt="Sign Up"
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
          sx={{
            fontSize: '2.4rem',
            fontWeight: 800,
            color: '#262733',
            textAlign: 'center',
            letterSpacing: '-0.02em',
            mb: 3,
          }}
        >
          Sign Up
        </Typography>

        {formContent}
      </Box>
    </Box>
  ) : (
    <AuthLayout
      title="Join Ninja Media"
      subtitle="Ninja Media Inventory and Expense Management"
    >
      {formContent}
    </AuthLayout>
  );
};

export default SignUp;
