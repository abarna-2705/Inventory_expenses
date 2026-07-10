import React, { useState } from 'react';
import {
    Box,
    Card,
    Typography,
    Grid,
    TextField,
    Button,
    InputAdornment,
    IconButton,
    Chip,
    CircularProgress
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { ChevronLeft, Server, Globe, Key, User, CreditCard, Calendar, Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { format } from 'date-fns';

const ServerPlanExpenses = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const [formData, setFormData] = useState({
        hosting_server_name: '',
        server_plan: '',
        expire_date: null,
        plan_type: '',
        plan_amount: '',
        hosting_username: '',
        hosting_password: ''
    });

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validation
        const requiredFields = ['hosting_server_name', 'server_plan', 'expire_date', 'plan_type', 'plan_amount', 'hosting_username', 'hosting_password'];
        for (let field of requiredFields) {
            if (!formData[field]) {
                toast.warning(`Please fill in the ${field.replace(/_/g, ' ')}`);
                return;
            }
        }

        setLoading(true);
        try {
            const submitData = {
                ...formData,
                expire_date: format(formData.expire_date, 'yyyy-MM-dd')
            };

            const response = await axios.post(`${process.env.REACT_APP_API_URL}/server-plans`, submitData);

            if (response.data.success) {
                toast.success('Server plan added successfully');
                navigate('/view_expenses');
            }
        } catch (error) {
            console.error('Error submitting server plan:', error);
            toast.error(error.response?.data?.message || 'Error submitting server plan');
        } finally {
            setLoading(false);
        }
    };

    return (
        <LocalizationProvider dateAdapter={AdapterDateFns}>
            <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1000, margin: '0 auto' }}>
                <Box sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
                    <IconButton onClick={() => navigate(-1)} sx={{ bgcolor: 'white', shadow: 1 }}>
                        <ChevronLeft size={20} />
                    </IconButton>
                    <Typography variant="h4" fontWeight="800" color="#2A3547">
                        Server Plan Expenses
                    </Typography>
                </Box>

                <Card sx={{ p: { xs: 3, md: 5 }, borderRadius: '20px', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
                    <form onSubmit={handleSubmit}>
                        <Grid container spacing={4}>
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Hosting/Server Name
                                </Typography>
                                <TextField
                                    fullWidth
                                    name="hosting_server_name"
                                    value={formData.hosting_server_name}
                                    onChange={handleInputChange}
                                    placeholder="e.g. AWS, DigitalOcean, Hostinger"
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><Server size={18} color="#5D87FF" /></InputAdornment>
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Server Plan/Package
                                </Typography>
                                <TextField
                                    fullWidth
                                    name="server_plan"
                                    value={formData.server_plan}
                                    onChange={handleInputChange}
                                    placeholder="e.g. Premium Shared, VPS-1"
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><Globe size={18} /></InputAdornment>
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Plan Type
                                </Typography>
                                <TextField
                                    fullWidth
                                    name="plan_type"
                                    value={formData.plan_type}
                                    onChange={handleInputChange}
                                    placeholder="e.g. Annual, Monthly"
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><Chip size={18} /></InputAdornment>
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Plan Amount
                                </Typography>
                                <TextField
                                    fullWidth
                                    type="number"
                                    name="plan_amount"
                                    value={formData.plan_amount}
                                    onChange={handleInputChange}
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><CreditCard size={18} /></InputAdornment>
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Expire Date
                                </Typography>
                                <DatePicker
                                    value={formData.expire_date}
                                    onChange={(val) => setFormData(prev => ({ ...prev, expire_date: val }))}
                                    slots={{ textField: TextField }}
                                    slotProps={{ textField: { fullWidth: true } }}
                                />
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Hosting Username
                                </Typography>
                                <TextField
                                    fullWidth
                                    name="hosting_username"
                                    value={formData.hosting_username}
                                    onChange={handleInputChange}
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><User size={18} /></InputAdornment>
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Hosting Password
                                </Typography>
                                <TextField
                                    fullWidth
                                    type={showPassword ? 'text' : 'password'}
                                    name="hosting_password"
                                    value={formData.hosting_password}
                                    onChange={handleInputChange}
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><Key size={18} /></InputAdornment>,
                                        endAdornment: (
                                            <InputAdornment position="end">
                                                <IconButton onClick={() => setShowPassword(!showPassword)} edge="end">
                                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                                </IconButton>
                                            </InputAdornment>
                                        )
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12} sx={{ mt: 2 }}>
                                <Button
                                    fullWidth
                                    variant="contained"
                                    size="large"
                                    type="submit"
                                    disabled={loading}
                                    sx={{
                                        bgcolor: '#5D87FF',
                                        py: 2,
                                        borderRadius: '12px',
                                        fontWeight: 700,
                                        fontSize: '16px',
                                        textTransform: 'none',
                                        boxShadow: '0 4px 14px rgba(93, 135, 255, 0.4)',
                                        '&:hover': { bgcolor: '#4570E6' }
                                    }}
                                >
                                    {loading ? <CircularProgress size={24} color="inherit" /> : 'Save Server Plan Details'}
                                </Button>
                            </Grid>
                        </Grid>
                    </form>
                </Card>
            </Box>
        </LocalizationProvider>
    );
};

export default ServerPlanExpenses;
