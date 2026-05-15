import React, { useState, useEffect } from 'react';
import {
    Box,
    Card,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Typography,
    Button,
    IconButton,
    Chip,
    TextField,
    InputAdornment,
    Tooltip,
    Alert,
    Snackbar
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Search as SearchIcon,
    Dns as ServerIcon,
    Visibility as VisibilityIcon,
    VisibilityOff as VisibilityOffIcon,
    CalendarToday as CalendarIcon,
    AttachMoney as MoneyIcon
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
// import moment from 'moment';

const ServerPlans = () => {
    const navigate = useNavigate();
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showPasswords, setShowPasswords] = useState({});
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    useEffect(() => {
        fetchPlans();
    }, []);

    const fetchPlans = async () => {
        try {
            setLoading(true);
            const response = await axios.get(`${process.env.REACT_APP_API_URL}/server-plans`);
            if (response.data.success) {
                setPlans(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching server plans:', error);
            setSnackbar({
                open: true,
                message: 'Failed to fetch server plans',
                severity: 'error'
            });
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this server plan?')) {
            try {
                await axios.delete(`${process.env.REACT_APP_API_URL}/server-plans/${id}`);
                setSnackbar({
                    open: true,
                    message: 'Server plan deleted successfully',
                    severity: 'success'
                });
                fetchPlans();
            } catch (error) {
                console.error('Error deleting server plan:', error);
                setSnackbar({
                    open: true,
                    message: 'Failed to delete server plan',
                    severity: 'error'
                });
            }
        }
    };

    const togglePasswordVisibility = (id) => {
        setShowPasswords(prev => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    const filteredPlans = plans.filter(plan =>
        plan.hosting_server_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        plan.server_plan.toLowerCase().includes(searchTerm.toLowerCase()) ||
        plan.hosting_username.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const getExpiryStatus = (date) => {
        const today = new Date();
        const expiry = new Date(date);

        const diffTime = expiry - today;
        const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (days < 0) return { label: 'Expired', color: 'error' };
        if (days <= 7) return { label: `Expiring soon (${days}d)`, color: 'warning' };
        return { label: 'Active', color: 'success' };
    };

    return (
        <Box sx={{ p: 4 }}>
            <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                    <Typography variant="h4" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        Server Plans
                    </Typography>
                    <Typography variant="subtitle1" color="textSecondary" sx={{ mt: 1 }}>
                        Manage your hosting and server subscriptions
                    </Typography>
                </Box>
                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => navigate('/inventory/server_plans/add')}
                    sx={{
                        bgcolor: '#5D87FF',
                        borderRadius: '8px',
                        textTransform: 'none',
                        px: 3,
                        '&:hover': { bgcolor: '#4570EA' }
                    }}
                >
                    Add Server Plan
                </Button>
            </Box>

            <Card sx={{ borderRadius: '16px', boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.05)' }}>
                <Box sx={{ p: 3, borderBottom: '1px solid #f1f1f1' }}>
                    <TextField
                        fullWidth
                        placeholder="Search server name, plan, or username..."
                        variant="outlined"
                        size="small"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon sx={{ color: '#5A6A85' }} />
                                </InputAdornment>
                            ),
                            sx: { borderRadius: '8px' }
                        }}
                    />
                </Box>

                <TableContainer component={Paper} elevation={0}>
                    <Table sx={{ minWidth: 650 }}>
                        <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 600, color: '#2A3547' }}>S.NO</TableCell>  
                                <TableCell sx={{ fontWeight: 600, color: '#2A3547' }}>SERVER DETAILS</TableCell>
                                <TableCell sx={{ fontWeight: 600, color: '#2A3547' }}>PLAN TYPE</TableCell>
                                <TableCell sx={{ fontWeight: 600, color: '#2A3547' }}>AMOUNT</TableCell>
                                <TableCell sx={{ fontWeight: 600, color: '#2A3547' }}>EXPIRE DATE</TableCell>
                                <TableCell sx={{ fontWeight: 600, color: '#2A3547' }}>CREDENTIALS</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 600, color: '#2A3547' }}>ACTIONS</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {loading ? (
                                <TableRow><TableCell colSpan={6} align="center">Loading...</TableCell></TableRow>
                            ) : filteredPlans.length === 0 ? (
                                <TableRow><TableCell colSpan={6} align="center">No server plans found</TableCell></TableRow>
                            ) : filteredPlans.map((plan, index) => {
                                const status = getExpiryStatus(plan.expire_date);
                                return (
                                    <TableRow key={plan.id} hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                                        <TableCell>
                                            <Typography variant="body1" sx={{ fontWeight: 600 }}>{index + 1}</Typography>
                                        </TableCell>
                                        <TableCell>
                                           
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                
                                                <Box sx={{ p: 1, bgcolor: '#ECF2FF', borderRadius: '8px', color: '#5D87FF' }}>
                                                    <ServerIcon />
                                                </Box>
                                                <Box>
                                                    <Typography variant="body1" sx={{ fontWeight: 600 }}>{plan.hosting_server_name}</Typography>
                                                    <Typography variant="body2" color="textSecondary">{plan.server_plan}</Typography>
                                                </Box>
                                            </Box>
                                        </TableCell>
                                        <TableCell>
                                            <Chip label={plan.plan_type} size="small" sx={{ borderRadius: '6px', fontWeight: 500 }} />
                                        </TableCell>
                                        <TableCell>
                                            <Typography sx={{ fontWeight: 600, color: '#5D87FF' }}>₹{plan.plan_amount}</Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Box>
                                                <Typography variant="body2">{new Date(plan.expire_date).toLocaleDateString('en-GB', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric'
                                                })}</Typography>
                                                <Chip
                                                    label={status.label}
                                                    color={status.color}
                                                    size="small"
                                                    variant="outlined"
                                                    sx={{ height: '20px', fontSize: '10px', mt: 0.5 }}
                                                />
                                            </Box>
                                        </TableCell>
                                        <TableCell>
                                            <Box>
                                                <Typography variant="body2" sx={{ fontWeight: 500 }}>User: {plan.hosting_username}</Typography>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <Typography variant="body2" color="textSecondary">
                                                        Pw: {showPasswords[plan.id] ? plan.hosting_password : '••••••••'}
                                                    </Typography>
                                                    <IconButton size="small" onClick={() => togglePasswordVisibility(plan.id)}>
                                                        {showPasswords[plan.id] ? <VisibilityOffIcon sx={{ fontSize: 16 }} /> : <VisibilityIcon sx={{ fontSize: 16 }} />}
                                                    </IconButton>
                                                </Box>
                                            </Box>
                                        </TableCell>
                                        <TableCell align="right">
                                            <Tooltip title="Edit">
                                                <IconButton onClick={() => navigate(`/inventory/server_plans/edit/${plan.id}`)} sx={{ color: '#5D87FF' }}>
                                                    <EditIcon sx={{ fontSize: 20 }} />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title="Delete">
                                                <IconButton onClick={() => handleDelete(plan.id)} sx={{ color: '#FA896B' }}>
                                                    <DeleteIcon sx={{ fontSize: 20 }} />
                                                </IconButton>
                                            </Tooltip>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Card>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
            >
                <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default ServerPlans;
