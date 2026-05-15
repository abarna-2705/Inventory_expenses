import React, { useState, useEffect } from 'react';
import {
    Box, Typography, TextField, Button, MenuItem,
    Grid, Paper, Breadcrumbs, Link as MuiLink,
    CircularProgress, Alert, Snackbar
} from '@mui/material';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ChevronRight, Save, X } from 'lucide-react';
import api from '../services/api';

const EditRenewalPlan = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [eligibleAssets, setEligibleAssets] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState(''); // 'wifi_router' or 'SIM'
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(false);

    const [formData, setFormData] = useState({
        asset_id: '',
        asset_source: '',
        device_type: '',
        category: '',
        plan_name: '',
        plan_type: '',
        plan_amount: '',
        plan_duration: '',
        plan_description: '',
        custom_field: '',
        custom_field_label: 'Custom Field',
        expire_date: '',
        sim_name: '',
        phone_no: '',
        router_name: '',
        router_id: '',
        networking_company: ''
    });

    useEffect(() => {
        const init = async () => {
            await fetchEligibleAssets();
            await fetchPlanDetails();
        };
        init();
    }, [id]);

    const fetchEligibleAssets = async () => {
        try {
            const response = await api.get('/renewal-plans/eligible-assets');
            setEligibleAssets(response.data.data || []);
        } catch (err) {
            console.error('Error fetching eligible assets:', err);
        }
    };

    const fetchPlanDetails = async () => {
        try {
            const response = await api.get(`/renewal-plans/${id}`);
            const plan = response.data.data;
            setFormData({
                asset_id: plan.asset_id || '',
                asset_source: plan.asset_source || '',
                device_type: plan.device_type || '',
                category: plan.category || '',
                plan_name: plan.plan_name || '',
                plan_type: plan.plan_type || '',
                plan_amount: plan.plan_amount || '',
                plan_duration: plan.plan_duration || '',
                plan_description: plan.plan_description || '',
                custom_field: plan.custom_field || '',
                custom_field_label: plan.custom_field_label || 'Custom Field',
                expire_date: plan.expire_date || '',
                sim_name: plan.sim_name || '',
                phone_no: plan.phone_no || '',
                router_name: plan.router_name || '',
                router_id: plan.router_id || '',
                networking_company: plan.networking_company || ''
            });
            setSelectedCategory(plan.category);
        } catch (err) {
            setError('Error fetching plan details');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleAssetChange = (e) => {
        const [source, assetId] = e.target.value.split('-');
        const selected = eligibleAssets.find(a => a.id === parseInt(assetId) && a.source === source);
        
        if (selected) {
            const isWifi = selected.category_name?.toLowerCase().includes('wifi');
            const category = isWifi ? 'wifi_router' : 'SIM';
            setSelectedCategory(category);
            
            setFormData(prev => ({
                ...prev,
                asset_id: selected.id,
                asset_source: selected.source,
                device_type: selected.assets_type,
                category: category,
                phone_no: selected.mobile_number || '',
                sim_name: selected.sim_name || '',
                router_name: isWifi ? selected.model : '',
                plan_type: selected.plan_type || '',
                plan_amount: selected.plan_amount || ''
            }));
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
        setError(null);

        try {
            await api.put(`/renewal-plans/${id}`, formData);
            setSuccess(true);
            setTimeout(() => {
                navigate('/inventory/renewal_plans');
            }, 1500);
        } catch (err) {
            setError(err.response?.data?.message || 'Error updating renewal plan');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: '#f8fafc' }}>
            <Breadcrumbs separator={<ChevronRight size={16} />} sx={{ mb: 3 }}>
                <MuiLink component={Link} to="/dashboard" color="inherit" underline="hover">Dashboard</MuiLink>
                <MuiLink component={Link} to="/inventory/renewal_plans" color="inherit" underline="hover">Renewal Plans</MuiLink>
                <Typography color="text.primary">Edit Plan</Typography>
            </Breadcrumbs>

            <Paper sx={{ p: 4, borderRadius: '16px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}>
                <Typography variant="h5" sx={{ fontWeight: 700, mb: 4, color: '#1e293b' }}>
                    EDIT RENEWAL PLAN
                </Typography>

                <form onSubmit={handleSubmit}>
                    <Grid container spacing={3}>
                        <Grid item xs={12} md={6}>
                            <TextField
                                select
                                fullWidth
                                label="Select Asset"
                                value={formData.asset_id ? `${formData.asset_source}-${formData.asset_id}` : ''}
                                onChange={handleAssetChange}
                                required
                            >
                                {eligibleAssets.map((asset) => (
                                    <MenuItem key={`${asset.source}-${asset.id}`} value={`${asset.source}-${asset.id}`}>
                                        {asset.assets_type} - {asset.category_name?.toLowerCase().includes('sim') ? asset.mobile_number : asset.assets_code} ({asset.source})
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="Plan Name"
                                name="plan_name"
                                value={formData.plan_name}
                                onChange={handleChange}
                                required
                            />
                        </Grid>

                        {selectedCategory === 'SIM' && (
                            <>
                                <Grid item xs={12} md={6}>
                                    <TextField
                                        fullWidth
                                        label="Phone Number"
                                        name="phone_no"
                                        value={formData.phone_no}
                                        InputProps={{ readOnly: true }}
                                    />
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <TextField
                                        fullWidth
                                        label="SIM Name"
                                        name="sim_name"
                                        value={formData.sim_name}
                                        onChange={handleChange}
                                    />
                                </Grid>
                            </>
                        )}

                        {selectedCategory === 'wifi_router' && (
                            <>
                                <Grid item xs={12} md={6}>
                                    <TextField
                                        fullWidth
                                        label="Router Name"
                                        name="router_name"
                                        value={formData.router_name}
                                        onChange={handleChange}
                                    />
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <TextField
                                        fullWidth
                                        label="Router ID"
                                        name="router_id"
                                        value={formData.router_id}
                                        onChange={handleChange}
                                        required
                                    />
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <TextField
                                        fullWidth
                                        label="Networking Company"
                                        name="networking_company"
                                        value={formData.networking_company}
                                        onChange={handleChange}
                                        required
                                    />
                                </Grid>
                            </>
                        )}

                        <Grid item xs={12} md={6}>
                            <TextField
                                select
                                fullWidth
                                label="Plan Type"
                                name="plan_type"
                                value={formData.plan_type}
                                onChange={handleChange}
                                required
                            >
                                <MenuItem value="monthly">Monthly</MenuItem>
                                <MenuItem value="yearly">Yearly</MenuItem>
                                <MenuItem value="day_packs">Day Packs</MenuItem>
                                <MenuItem value="custom">Custom</MenuItem>
                            </TextField>
                        </Grid>

                        {formData.plan_type === 'custom' && (
                            <Grid item xs={12} md={6}>
                                <TextField
                                    fullWidth
                                    label="Custom Field Label"
                                    name="custom_field_label"
                                    value={formData.custom_field_label}
                                    onChange={handleChange}
                                    placeholder="e.g. Validity Days, Data Limit, etc."
                                    helperText="You can rename this label to anything"
                                />
                            </Grid>
                        )}
                        {formData.plan_type === 'custom' && (
                            <Grid item xs={12} md={6}>
                                <TextField
                                    fullWidth
                                    label={formData.custom_field_label || 'Custom Field'}
                                    name="custom_field"
                                    value={formData.custom_field}
                                    onChange={handleChange}
                                    required
                                />
                            </Grid>
                        )}

                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="Plan Duration"
                                name="plan_duration"
                                value={formData.plan_duration}
                                onChange={handleChange}
                                required
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                type="number"
                                label="Plan Amount"
                                name="plan_amount"
                                value={formData.plan_amount}
                                onChange={handleChange}
                                required
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                type="date"
                                label="Expire Date"
                                name="expire_date"
                                value={formData.expire_date}
                                onChange={handleChange}
                                required
                                InputLabelProps={{ shrink: true }}
                            />
                        </Grid>

                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                multiline
                                rows={3}
                                label="Plan Description"
                                name="plan_description"
                                value={formData.plan_description}
                                onChange={handleChange}
                            />
                        </Grid>
                    </Grid>

                    <Box sx={{ mt: 5, display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                        <Button
                            variant="outlined"
                            startIcon={<X size={18} />}
                            onClick={() => navigate('/inventory/renewal_plans')}
                            sx={{ borderRadius: '12px', px: 4 }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="contained"
                            disabled={saving}
                            startIcon={saving ? <CircularProgress size={20} color="inherit" /> : <Save size={18} />}
                            sx={{ borderRadius: '12px', px: 4, backgroundColor: '#0085db' }}
                        >
                            {saving ? 'Updating...' : 'Update Plan'}
                        </Button>
                    </Box>
                </form>
            </Paper>

            <Snackbar open={success} autoHideDuration={3000} onClose={() => setSuccess(false)}>
                <Alert severity="success">Renewal plan updated successfully!</Alert>
            </Snackbar>

            {error && (
                <Snackbar open={!!error} autoHideDuration={6000} onClose={() => setError(null)}>
                    <Alert severity="error">{error}</Alert>
                </Snackbar>
            )}
        </Box>
    );
};

export default EditRenewalPlan;
