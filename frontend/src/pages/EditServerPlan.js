import React, { useState, useEffect } from 'react';
import {
    Box,
    Card,
    Typography,
    TextField,
    Button,
    Grid,
    InputAdornment,
    IconButton,
    Alert,
    Snackbar,
    MenuItem,
    CircularProgress
} from '@mui/material';
import { 
    ArrowBack as ArrowBackIcon, 
    Save as SaveIcon,
    Visibility as VisibilityIcon,
    VisibilityOff as VisibilityOffIcon,
    Dns as ServerIcon,
    VpnKey as KeyIcon,
    CalendarToday as CalendarIcon,
    AttachMoney as MoneyIcon,
    Class as CategoryIcon
} from '@mui/icons-material';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';

const EditServerPlan = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const [formData, setFormData] = useState({
        hosting_server_name: '',
        server_plan: '',
        expire_date: '',
        plan_type: '',
        plan_amount: '',
        hosting_username: '',
        hosting_password: ''
    });
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    useEffect(() => {
        fetchPlan();
    }, [id]);

    const fetchPlan = async () => {
        try {
            setLoading(true);
            const response = await axios.get(`${process.env.REACT_APP_API_URL}/server-plans/${id}`);
            if (response.data.success) {
                setFormData(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching server plan:', error);
            setSnackbar({
                open: true,
                message: 'Failed to fetch server plan details',
                severity: 'error'
            });
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const response = await axios.put(`${process.env.REACT_APP_API_URL}/server-plans/${id}`, formData);
            if (response.data.success) {
                setSnackbar({
                    open: true,
                    message: 'Server plan updated successfully!',
                    severity: 'success'
                });
                setTimeout(() => navigate('/inventory/server_plans'), 1500);
            }
        } catch (error) {
            console.error('Error updating server plan:', error);
            setSnackbar({
                open: true,
                message: error.response?.data?.message || 'Failed to update server plan',
                severity: 'error'
            });
        } finally {
            setSaving(false);
        }
    };

    const planTypes = ['Monthly', 'Half-Yearly', 'Annually', '2 Years', '3 Years', '5 Years'];

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
                <CircularProgress sx={{ color: '#5D87FF' }} />
            </Box>
        );
    }

    return (
        <Box sx={{ p: 4, maxWidth: 800, mx: 'auto' }}>
            <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
                <IconButton onClick={() => navigate('/inventory/server_plans')} sx={{ color: '#5D87FF' }}>
                    <ArrowBackIcon />
                </IconButton>
                <Box>
                    <Typography variant="h4" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        Edit Server Plan
                    </Typography>
                    <Typography variant="subtitle1" color="textSecondary">
                        Modify server subscription details
                    </Typography>
                </Box>
            </Box>

            <Card sx={{ p: 4, borderRadius: '16px', boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.05)' }}>
                <form onSubmit={handleSubmit}>
                    <Grid container spacing={3}>
                        {/* Server Name */}
                        <Grid item xs={12} md={6}>
                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#2A3547' }}>Hosting Server Name</Typography>
                            <TextField
                                fullWidth
                                name="hosting_server_name"
                                variant="outlined"
                                value={formData.hosting_server_name}
                                onChange={handleChange}
                                required
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <ServerIcon sx={{ color: '#5D87FF', fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                    sx: { borderRadius: '8px' }
                                }}
                            />
                        </Grid>

                        {/* Plan Name */}
                        <Grid item xs={12} md={6}>
                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#2A3547' }}>Server Plan</Typography>
                            <TextField
                                fullWidth
                                name="server_plan"
                                variant="outlined"
                                value={formData.server_plan}
                                onChange={handleChange}
                                required
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <CategoryIcon sx={{ color: '#5D87FF', fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                    sx: { borderRadius: '8px' }
                                }}
                            />
                        </Grid>

                        {/* Plan Type */}
                        <Grid item xs={12} md={6}>
                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#2A3547' }}>Plan Type</Typography>
                            <TextField
                                fullWidth
                                select
                                name="plan_type"
                                variant="outlined"
                                value={formData.plan_type}
                                onChange={handleChange}
                                required
                                InputProps={{ sx: { borderRadius: '8px' } }}
                            >
                                {planTypes.map((type) => (
                                    <MenuItem key={type} value={type}>{type}</MenuItem>
                                ))}
                            </TextField>
                        </Grid>

                        {/* Plan Amount */}
                        <Grid item xs={12} md={6}>
                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#2A3547' }}>Plan Amount (₹)</Typography>
                            <TextField
                                fullWidth
                                type="number"
                                name="plan_amount"
                                variant="outlined"
                                value={formData.plan_amount}
                                onChange={handleChange}
                                required
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <MoneyIcon sx={{ color: '#5D87FF', fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                    sx: { borderRadius: '8px' }
                                }}
                            />
                        </Grid>

                        {/* Expire Date */}
                        <Grid item xs={12} md={6}>
                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#2A3547' }}>Expired Date</Typography>
                            <TextField
                                fullWidth
                                type="date"
                                name="expire_date"
                                variant="outlined"
                                value={formData.expire_date}
                                onChange={handleChange}
                                required
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <CalendarIcon sx={{ color: '#5D87FF', fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                    sx: { borderRadius: '8px' }
                                }}
                            />
                        </Grid>

                        <Grid item xs={12}>
                            <hr style={{ border: 'none', borderTop: '1px solid #f1f1f1', margin: '10px 0' }} />
                            <Typography variant="h6" sx={{ mb: 2, fontWeight: 700, color: '#1A2027', fontSize: '16px' }}>Hosting Credentials</Typography>
                        </Grid>

                        {/* Username */}
                        <Grid item xs={12} md={6}>
                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#2A3547' }}>Hosting Username</Typography>
                            <TextField
                                fullWidth
                                name="hosting_username"
                                variant="outlined"
                                value={formData.hosting_username}
                                onChange={handleChange}
                                required
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <KeyIcon sx={{ color: '#5A6A85', fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                    sx: { borderRadius: '8px' }
                                }}
                            />
                        </Grid>

                        {/* Password */}
                        <Grid item xs={12} md={6}>
                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#2A3547' }}>Hosting Password</Typography>
                            <TextField
                                fullWidth
                                name="hosting_password"
                                type={showPassword ? 'text' : 'password'}
                                variant="outlined"
                                value={formData.hosting_password}
                                onChange={handleChange}
                                required
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton onClick={() => setShowPassword(!showPassword)} edge="end">
                                                {showPassword ? <VisibilityOffIcon sx={{ fontSize: 20 }} /> : <VisibilityIcon sx={{ fontSize: 20 }} />}
                                            </IconButton>
                                        </InputAdornment>
                                    ),
                                    sx: { borderRadius: '8px' }
                                }}
                            />
                        </Grid>

                        {/* Submit Button */}
                        <Grid item xs={12} sx={{ mt: 2 }}>
                            <Button
                                fullWidth
                                type="submit"
                                variant="contained"
                                size="large"
                                disabled={saving}
                                startIcon={<SaveIcon />}
                                sx={{
                                    bgcolor: '#5D87FF',
                                    borderRadius: '8px',
                                    height: '50px',
                                    fontSize: '16px',
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    '&:hover': { bgcolor: '#4570EA' }
                                }}
                            >
                                {saving ? 'Updating...' : 'Update Server Plan'}
                            </Button>
                        </Grid>
                    </Grid>
                </form>
            </Card>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
            >
                <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default EditServerPlan;
