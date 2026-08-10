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
  Container,
  InputAdornment,
  IconButton,
  Grid,
  Link,
  MenuItem,
  CircularProgress,
  GlobalStyles,
  useMediaQuery
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { register, clearError } from '../store/slices/supplierAuthSlice';
import AuthLayout from '../components/Auth/AuthLayout';
import supplierIllustration from '../assets/images/supplier_auth_illustration.png';
import { Link as RouterLink } from 'react-router-dom';
import api from '../services/api';

// Validation Regex Patterns
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PHONE_REGEX = /^[+]?[0-9][\d\s\-]{6,19}$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

const SupplierRegistration = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // FIX: register/clearError live in supplierAuthSlice, so their loading/error
  // state is under state.supplierAuth, not state.suppliers. Reading the wrong
  // slice meant the error/loading effects below never fired.
  const { loading, error } = useSelector((state) => state.supplierAuth);
  const isMobile = useMediaQuery('(max-width:600px)');
  const [formData, setFormData] = useState({
    name: '',
    ownerName: '',
    category: [],
    contactPerson: '',
    phone: '',
    temporaryPhone: '', // FIX: was "alternatePhone" — didn't match the Supplier model's field name
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
    gstNumber: '',
    panNumber: '',
    paymentTerms: '30 days',
    creditLimit: '',
    password: '',
    confirm_password: ''
  });

  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState(null);
  const [categories, setCategories] = useState([]);
  const [departmentList, setDepartmentList] = useState([]);
  const [openDropdown, setOpenDropdown] = useState(null); // 'category'
  const [searchTerms, setSearchTerms] = useState({ category: '' });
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

  useEffect(() => {
    if (formError) {
      setSnackbar({ open: true, message: formError, severity: 'error' });
    }
  }, [formError]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await api.get('/supplierAuth/categories');
        if (res.data?.success) setCategories(res.data.data.supplierCategories || []);
      } catch (err) { console.error("Failed to fetch categories:", err); }
    };
    fetchCategories();
  }, []);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await api.get('/supplierAuth/supplier_department');
        if (res.data?.success) setDepartmentList(res.data.data.supplierDepartment || []);
      } catch (err) { console.error("Failed to fetch departments:", err); }
    };
    fetchDepartments();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.custom-dropdown')) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    return () => { dispatch(clearError()); };
  }, [dispatch]);

  const validateField = (name, value) => {
    let error = '';
    const trimmedValue = value?.toString().trim();

    switch (name) {
      case 'name':
        if (!trimmedValue) error = 'Company name is required';
        else if (trimmedValue.length < 3) error = 'Minimum 3 characters required';
        break;
      case 'ownerName':
        if (!trimmedValue) error = 'Owner name is required';
        break;
      case 'category':
        if (!value || (Array.isArray(value) && value.length === 0)) error = 'Please select at least one category';
        break;

      case 'email':
        if (trimmedValue && !EMAIL_REGEX.test(trimmedValue)) error = 'Invalid email address';
        break;
      case 'phone':
        if (!trimmedValue) error = 'Phone number is required';
        else if (!PHONE_REGEX.test(trimmedValue)) error = 'Invalid 10-digit mobile number';
        break;
      case 'temporaryPhone':
        // Optional field, but if provided it must match what the DB will accept
        // (Supplier model only allows digits, optionally prefixed with +, no spaces/dashes)
        if (trimmedValue && !PHONE_REGEX.test(trimmedValue)) error = 'Invalid phone number';
        break;
      case 'gstNumber':
        if (trimmedValue && !GSTIN_REGEX.test(trimmedValue)) error = 'Invalid GSTIN format';
        break;
      case 'panNumber':
        if (trimmedValue && !PAN_REGEX.test(trimmedValue)) error = 'Invalid PAN format';
        break;
      case 'password':
        if (!value) error = 'Password is required';
        else if (value.length < 6) error = 'Password must be at least 6 characters';
        break;
      case 'confirm_password':
        if (!value) error = 'Please confirm your password';
        else if (value !== formData.password) error = 'Passwords do not match';
        break;
      default:
        break;
    }
    return error;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    const error = validateField(name, value);
    setErrors(prev => ({ ...prev, [name]: error }));
    if (formError) setFormError(null);
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    const error = validateField(name, value);
    setErrors(prev => ({ ...prev, [name]: error }));
  };

  const validateForm = () => {
    const newErrors = {};
    Object.keys(formData).forEach(key => {
      const error = validateField(key, formData[key]);
      if (error) newErrors[key] = error;
    });
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      setSnackbar({ open: true, message: 'Please correct the highlighted errors before submitting.', severity: 'error' });
      return;
    }
    try {
      // Strip spaces/dashes from phone numbers before sending — the Supplier
      // model's temporaryPhone validator only accepts digits (optionally with a
      // leading +), so "+91 98765 43210" would otherwise fail a DB validation.
      const payload = {
        ...formData,
        phone: formData.phone?.replace(/[\s-]/g, ''),
        temporaryPhone: formData.temporaryPhone?.replace(/[\s-]/g, '') || undefined,
      };
      await dispatch(register(payload)).unwrap();
      setSnackbar({ open: true, message: 'Supplier registration successful! Redirecting to login...', severity: 'success' });
      // FIX: 500ms was too short — the component (and its Snackbar) unmounts on
      // navigate(), so the success message barely had time to render. Give it
      // enough time to actually be seen.
      setTimeout(() => navigate('/supplier-login'), 1800);
    } catch (err) {
      setSnackbar({ open: true, message: typeof err === 'string' ? err : (err?.message || 'Registration failed. Please try again.'), severity: 'error' });
    }
  };

  const formContent = (
    <>
      <Box component="form" onSubmit={handleSubmit}>
        <Grid container spacing={3}>
          {/* Basic Details */}
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>Company Name *</Typography>
            <TextField fullWidth size="small" name="name" error={!!errors.name} helperText={errors.name} placeholder="Ninja Enterprise" value={formData.name} onChange={handleChange} onBlur={handleBlur} sx={inputStyles} />
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>Owner Name *</Typography>
            <TextField fullWidth size="small" name="ownerName" error={!!errors.ownerName} helperText={errors.ownerName} placeholder="John Doe" value={formData.ownerName} onChange={handleChange} onBlur={handleBlur} sx={inputStyles} />
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>Category *</Typography>
            <div className="relative w-full custom-dropdown">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'category' ? null : 'category')}
                className={dropdownTriggerStyle}
              >
                <span className={formData.category.length > 0 ? 'text-gray-900 font-medium truncate' : 'text-gray-400'}>
                  {formData.category.length > 0
                    ? formData.category.map(id => categories.find(c => c.id === id)?.name).filter(Boolean).join(', ')
                    : 'Select Category'}
                </span>
                <svg className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform ${openDropdown === 'category' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {openDropdown === 'category' && (
                <div className={dropdownPanelStyle}>
                  <div className="p-2 border-b border-gray-100 bg-white">
                    <input
                      autoFocus
                      type="text"
                      placeholder="Search category..."
                      value={searchTerms.category}
                      onChange={(e) => setSearchTerms({ ...searchTerms, category: e.target.value })}
                      className={dropdownSearchInputStyle}
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto bg-white">
                    {categories.filter(c => c.name.toLowerCase().includes(searchTerms.category.toLowerCase())).map((cat) => {
                      const isSelected = formData.category.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          className={`w-full text-left px-4 py-2.5 text-sm flex items-center gap-3 transition-all duration-75 ${isSelected ? 'bg-gray-50 text-gray-700 font-semibold' : 'text-gray-700 hover:bg-gray-600 hover:text-white'
                            }`}
                          onClick={() => {
                            const newVal = isSelected
                              ? formData.category.filter(id => id !== cat.id)
                              : [...formData.category, cat.id];
                            handleChange({ target: { name: 'category', value: newVal } });
                          }}
                        >
                          <span className={`w-4 h-4 border-2 rounded flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-gray-600 border-gray-600' : 'border-gray-300'
                            }`}>
                            {isSelected && (
                              <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </span>
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                  {formData.category.length > 0 && (
                    <div className="px-3 py-2 border-t border-gray-100 bg-gray-50">
                      <button
                        type="button"
                        onClick={() => handleChange({ target: { name: 'category', value: [] } })}
                        className="text-xs text-red-500 hover:text-red-700 font-semibold"
                      >
                        Clear all
                      </button>
                    </div>
                  )}
                </div>
              )}
              {errors.category && <Typography variant="caption" sx={{ color: '#d32f2f', mt: 0.5, display: 'block' }}>{errors.category}</Typography>}
            </div>
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>Email Address</Typography>
            <TextField fullWidth size="small" name="email" error={!!errors.email} helperText={errors.email} placeholder="contact@company.com" value={formData.email} onChange={handleChange} onBlur={handleBlur} sx={inputStyles} />
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>Phone Number *</Typography>
            <TextField fullWidth type="number" size="small" name="phone" error={!!errors.phone} helperText={errors.phone} placeholder="+91 98765 43210" value={formData.phone} onChange={handleChange} onBlur={handleBlur} sx={inputStyles} />
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>Alternate Phone Number</Typography>
            <TextField fullWidth size="small" type='number' name="temporaryPhone" error={!!errors.temporaryPhone} helperText={errors.temporaryPhone} placeholder="+91 98765 43210" value={formData.temporaryPhone} onChange={handleChange} onBlur={handleBlur} sx={inputStyles} />
          </Grid>
          {/* Location & Business */}
          <Grid item xs={12} md={8}>
            <Typography variant="subtitle2" sx={labelStyle}>Full Address</Typography>
            <TextField fullWidth size="small" name="address" placeholder="Office Address" value={formData.address} onChange={handleChange} sx={inputStyles} />
          </Grid>
          <Grid item xs={12} md={4}>
            <Typography variant="subtitle2" sx={labelStyle}>City</Typography>
            <TextField fullWidth size="small" name="city" placeholder="City" value={formData.city} onChange={handleChange} sx={inputStyles} />
          </Grid>
          <Grid item xs={12} md={4}>
            <Typography variant="subtitle2" sx={labelStyle}>Pincode</Typography>
            <TextField fullWidth size="small" type='number' name="pincode" placeholder="Pincode" value={formData.pincode} onChange={handleChange} sx={inputStyles} />
          </Grid>
          <Grid item xs={12} md={4}>
            <Typography variant="subtitle2" sx={labelStyle}>State</Typography>
            <TextField fullWidth size="small" type='text' name="state" placeholder="State" value={formData.state} onChange={handleChange} sx={inputStyles} />
          </Grid>
          <Grid item xs={12} md={4}>
            <Typography variant="subtitle2" sx={labelStyle}>Country</Typography>
            <TextField fullWidth size="small" name="country" placeholder="Country" value={formData.country} onChange={handleChange} sx={inputStyles} />
          </Grid>
          <Grid item xs={6} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>GSTIN</Typography>
            <TextField fullWidth size="small" name="gstNumber" error={!!errors.gstNumber} helperText={errors.gstNumber} placeholder="GST Number" value={formData.gstNumber} onChange={handleChange} onBlur={handleBlur} sx={inputStyles} />
          </Grid>
          <Grid item xs={6} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>PAN</Typography>
            <TextField fullWidth size="small" name="panNumber" error={!!errors.panNumber} helperText={errors.panNumber} placeholder="PAN Number" value={formData.panNumber} onChange={handleChange} onBlur={handleBlur} sx={inputStyles} />
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>Password *</Typography>
            <TextField fullWidth size="small" name="password" error={!!errors.password} helperText={errors.password} type={showPassword ? 'text' : 'password'} value={formData.password} onChange={handleChange} onBlur={handleBlur} sx={inputStyles}
              InputProps={{ endAdornment: <InputAdornment position="end"><IconButton size="small" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <VisibilityOff sx={{ fontSize: '1.2rem' }} /> : <Visibility sx={{ fontSize: '1.2rem' }} />}</IconButton></InputAdornment> }} />
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" sx={labelStyle}>Confirm *</Typography>
            <TextField fullWidth size="small" name="confirm_password" error={!!errors.confirm_password} helperText={errors.confirm_password} type={showPassword ? 'text' : 'password'} value={formData.confirm_password} onChange={handleChange} onBlur={handleBlur} sx={inputStyles} />
          </Grid>

          {/* Submit */}
          <Grid item xs={12} sx={{ mt: 2 }}>
            <Button type="submit" fullWidth variant="contained" disabled={loading} sx={{ py: 1.8, backgroundColor: '#1E96FF', borderRadius: '10px', fontSize: '1rem', fontWeight: 700, textTransform: 'none', '&:hover': { backgroundColor: '#007FFF', boxShadow: '0 8px 25px rgba(30,150,255,0.25)' } }}>
              {loading ? <CircularProgress size={20} color="inherit" /> : 'Create Account'}
            </Button>
          </Grid>
        </Grid>

        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ color: '#9CA3AF', fontWeight: 500 }}>Already have an Account?</Typography>
          <Link component={RouterLink} to="/supplier-login" sx={{ color: '#1E96FF', fontWeight: 800, fontSize: '0.875rem', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>Sign in</Link>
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
          alt="Supplier Register"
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
            fontSize: '2.4rem',
            fontWeight: 800,
            color: '#262733',
            textAlign: 'center',
            letterSpacing: '-0.02em',
            mb: 4,
          }}
        >
          Register
        </Typography>

        {formContent}
      </Box>
    </Box>
  ) : (
    <AuthLayout
      title="Sign up"
      subtitle="Start your journey as a Ninja Media Supplier. Join our network today."
      illustration={supplierIllustration}
    >
      {formContent}
    </AuthLayout>
  );
};

const labelStyle = {
  fontWeight: 700,
  color: '#2A3547', // Darker gray for labels
  mb: 0.8,
  display: 'block',
  fontSize: '0.85rem'
};

const dropdownPanelStyle = "absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-[8px] shadow-2xl z-[100] overflow-hidden";
const dropdownTriggerStyle = "w-full flex items-center justify-between px-4 py-2.5 border border-black/10 rounded-[10px] bg-[#F5F9FF] text-gray-900 hover:border-black/30 focus:outline-none focus:border-[#0085db] focus:ring-2 focus:ring-[#0085db]/10 transition-all duration-100 h-[40px] text-sm";
const dropdownItemStyle = "w-full text-left px-4 py-2.5 text-sm font-semibold transition-all duration-75 hover:bg-gray-600 hover:text-white text-gray-700 flex items-center gap-2";
const dropdownSearchInputStyle = "w-full px-4 py-1.5 text-sm border-b border-gray-100 focus:outline-none focus:bg-gray-50 placeholder:text-gray-400 font-medium bg-white rounded-t-[8px]";

const inputStyles = {
  '& .MuiOutlinedInput-root': {
    backgroundColor: '#F5F9FF', // Matching employee-assets background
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
  },
  '& .MuiFormHelperText-root': {
    mx: 0,
    mt: 0.5,
    fontSize: '0.75rem',
    fontWeight: 500
  }
};

export default SupplierRegistration;
