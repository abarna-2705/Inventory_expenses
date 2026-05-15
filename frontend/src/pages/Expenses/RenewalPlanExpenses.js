import React, { useState, useEffect } from 'react';
import {
    Box,
    Card,
    Typography,
    Grid,
    TextField,
    Button,
    MenuItem,
    Autocomplete,
    CircularProgress,
    InputAdornment,
    IconButton
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { Upload, FileText, ChevronLeft, Calendar, User, Phone, Tag, CreditCard, Clock, MapPin, IndianRupee } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { format, addDays, addMonths, addYears } from 'date-fns';

const RenewalPlanExpenses = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [assetsLoading, setAssetsLoading] = useState(false);
    const [eligibleAssets, setEligibleAssets] = useState([]);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [billFile, setBillFile] = useState(null);

    const [formData, setFormData] = useState({
        renewal_plan: '', // 'Mobile SIM' or 'Wifi Router'
        phone_no: '',
        date: new Date(), // Used for Recharge Date (SIM) or Billing Date (Wifi)
        assigned_to: '',
        sim_name: '',
        internet_provider: '',
        validity_days: '',
        validity_unit: 'Months',
        plan_type: 'Monthly', // Used for Wifi (Monthly/Quarterly/Yearly)
        custom_suffix: '',
        plan_amount: '',
        payment_status: '',
        platform_fee: '0',
        total_amount: '',
        location: '',
        expire_date: null, // Next Due Date
        plan_description: ''
    });

    useEffect(() => {
        if (formData.renewal_plan) {
            fetchEligibleAssets();
        }
    }, [formData.renewal_plan]);

    const fetchEligibleAssets = async () => {
        try {
            const response = await api.get(`/renewal-plans/eligible-assets?planType=${formData.renewal_plan}`);
            setEligibleAssets(response.data.data || []);
        } catch (err) {
            console.error('Error fetching eligible assets:', err);
        }
    };

    // Calculate expiry date whenever date, validity or plan type changes
    useEffect(() => {
        if (!formData.date) return;

        const date = new Date(formData.date);
        let expiry = null;

        if (formData.renewal_plan === 'Mobile SIM') {
            if (formData.validity_days && !isNaN(formData.validity_days)) {
                const value = parseInt(formData.validity_days);
                switch (formData.validity_unit) {
                    case 'Months': expiry = addMonths(date, value); break;
                    case 'Years': expiry = addYears(date, value); break;
                    case 'Days': expiry = addDays(date, value); break;
                    default: expiry = addDays(date, value);
                }
            }
        } else if (formData.renewal_plan === 'Wifi Router') {
            if (formData.validity_days && !isNaN(formData.validity_days)) {
                expiry = addDays(date, parseInt(formData.validity_days));
            } else {
                switch (formData.plan_type) {
                    case 'Monthly': expiry = addMonths(date, 1); break;
                    case 'Quarterly': expiry = addMonths(date, 3); break;
                    case 'Yearly': expiry = addYears(date, 1); break;
                    default: expiry = addMonths(date, 1);
                }
            }
        }

        setFormData(prev => ({ ...prev, expire_date: expiry }));
    }, [formData.date, formData.validity_days, formData.validity_unit, formData.plan_type, formData.renewal_plan]);

    useEffect(() => {
        const planAmt = parseFloat(formData.plan_amount) || 0;
        const platformFee = parseFloat(formData.platform_fee) || 0;
        setFormData(prev => ({ ...prev, total_amount: (planAmt + platformFee).toString() }));
    }, [formData.plan_amount, formData.platform_fee]);

    const handleAssetChange = (e) => {
        const value = e.target.value;
        if (!value) {
            setSelectedAsset(null);
            setFormData(prev => ({
                ...prev,
                phone_no: '',
                sim_name: '',
                assigned_to: '',
                plan_amount: '',
                validity_days: '',
                location: ''
            }));
            return;
        }

        const [source, id] = value.split('-');
        const selected = eligibleAssets.find(a => a.id === parseInt(id) && a.source === source);

        if (selected) {
            setSelectedAsset(selected);
            setFormData(prev => ({
                ...prev,
                phone_no: selected.mobile_number || '',
                sim_name: selected.sim_name || '',
                assigned_to: selected.assigned_to || '',
                plan_amount: selected.plan_amount || '',
                validity_days: selected.validity_days || '',
                location: selected.location || ''
            }));
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e) => {
        if (e.target.files[0]) {
            setBillFile(e.target.files[0]);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const isWifi = formData.renewal_plan === 'Wifi Router';

        // Validation based on user requirements
        const commonFields = [
            { field: 'renewal_plan', label: 'Plan Category' },
            { field: 'assigned_to', label: 'Assigned To' },
            { field: 'date', label: isWifi ? 'Billing Date' : 'Recharge Date' },
            { field: 'plan_amount', label: 'Plan Amount' },
            { field: 'total_amount', label: 'Total Amount' },
            { field: 'expire_date', label: isWifi ? 'Next Billing Date' : 'Expire Date' }
        ];

        const mobileFields = [
            { field: 'phone_no', label: 'Mobile Number' },
            { field: 'sim_name', label: 'SIM Name' },
            { field: 'validity_days', label: 'Validity Days' }
        ];

        const wifiFields = [
            { field: 'internet_provider', label: 'Internet Provider' },
            { field: 'location', label: 'Location' },
            { field: 'plan_type', label: 'Plan Type' },
            { field: 'validity_days', label: 'Validity Days' }
        ];

        const mandatoryFields = [...commonFields, ...(isWifi ? wifiFields : mobileFields)];

        const missing = mandatoryFields.filter(f => !formData[f.field]);
        if (missing.length > 0) {
            toast.warning(`Please provide: ${missing.map(f => f.label).join(', ')}`);
            return;
        }

        if (!billFile) {
            toast.warning(`Please upload the ${isWifi ? 'Router' : 'Recharge'} bill`);
            return;
        }

        setLoading(true);
        try {
            const data = new FormData();

            data.append('category', isWifi ? 'Wifi Router' : 'Mobile SIM');
            data.append('date', format(formData.date, 'yyyy-MM-dd'));
            data.append('total_amount', formData.total_amount);

            const commonMetadata = {
                asset_id: selectedAsset?.id,
                asset_source: selectedAsset?.source,
                assigned_to_name: formData.assigned_to,
                plan_amount: formData.plan_amount,
                platform_fee: formData.platform_fee,
                total_amount: formData.total_amount,
                payment_status: formData.payment_status,
                expire_date: formData.expire_date ? format(formData.expire_date, 'yyyy-MM-dd') : null,
                plan_description: formData.plan_description,
                renewal_plan_type: formData.renewal_plan
            };

            if (isWifi) {
                const wifiPlanData = {
                    ...commonMetadata,
                    internet_provider: formData.internet_provider,
                    location: formData.location,
                    billing_date: format(formData.date, 'yyyy-MM-dd'),
                    plan_type: formData.plan_type
                };
                data.append('wifi_plan', JSON.stringify(wifiPlanData));
            } else {
                const renewalData = {
                    ...commonMetadata,
                    phone_no: formData.phone_no,
                    sim_name: formData.sim_name,
                    device_type: selectedAsset?.assets_type || 'Mobile',
                    plan_duration: `${formData.validity_days} ${formData.validity_unit}`,
                    recharge_date: format(formData.date, 'yyyy-MM-dd')
                };
                data.append('renewal_data', JSON.stringify(renewalData));
            }

            // Correct tripPurpose based on renewal_plan
            data.append('tripPurpose', isWifi ? 'Wifi Router Plan' : 'Mobile Recharge');
            data.append('bill_document', billFile);

            const response = await api.post('/renewal-plans', data, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (response.data.success) {
                toast.success('Renewal plan submitted successfully');
                navigate('/view_expenses');
            }
        } catch (error) {
            console.error('Error submitting renewal:', error);
            toast.error(error.response?.data?.message || 'Error submitting renewal plan');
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
                        Renewal Plan Expenses
                    </Typography>
                </Box>

                <Card sx={{ p: { xs: 3, md: 5 }, borderRadius: '20px', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
                    <form onSubmit={handleSubmit}>
                        <Grid container spacing={4}>
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Renewal Plan
                                </Typography>
                                <TextField
                                    select
                                    fullWidth
                                    name="renewal_plan"
                                    value={formData.renewal_plan}
                                    onChange={handleInputChange}
                                >
                                    <MenuItem value="">Select Plan</MenuItem>
                                    <MenuItem value="Mobile SIM">Mobile SIM</MenuItem>
                                    <MenuItem value="Wifi Router">Wifi Router</MenuItem>
                                </TextField>
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Search {formData.renewal_plan === 'Wifi Router' ? 'Router' : 'Mobile Number'}
                                </Typography>
                                <TextField
                                    select
                                    fullWidth
                                    label={formData.renewal_plan === 'Wifi Router' ? 'Select Router' : 'Select Asset'}
                                    value={selectedAsset ? `${selectedAsset.source}-${selectedAsset.id}` : ''}
                                    onChange={handleAssetChange}
                                    required
                                    disabled={!formData.renewal_plan}
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <Phone size={18} color="#5D87FF" />
                                            </InputAdornment>
                                        ),
                                    }}
                                >
                                    {eligibleAssets
                                        .filter(asset => {
                                            if (formData.renewal_plan === 'Mobile SIM') return asset.category_name?.toUpperCase().includes('SIM');
                                            if (formData.renewal_plan === 'Wifi Router') return asset.category_name?.toUpperCase().includes('WIFI');
                                            return false;
                                        })
                                        .map((asset) => (
                                            <MenuItem key={`${asset.source}-${asset.id}`} value={`${asset.source}-${asset.id}`}>
                                                {asset.assets_type} - {asset.category_name?.toLowerCase().includes('sim') ? asset.mobile_number : asset.assets_code}
                                            </MenuItem>
                                        ))}
                                </TextField>
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    {formData.renewal_plan === 'Wifi Router' ? 'Incharge To' : 'Assigned To'}
                                </Typography>
                                <TextField
                                    fullWidth
                                    value={formData.assigned_to}
                                    readOnly
                                    disabled
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><User size={18} /></InputAdornment>
                                    }}
                                />
                            </Grid>

                            {formData.renewal_plan === 'Mobile SIM' && (
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                        SIM Name
                                    </Typography>
                                    <TextField
                                        fullWidth
                                        value={formData.sim_name}
                                        readOnly
                                        disabled
                                        InputProps={{
                                            startAdornment: <InputAdornment position="start"><Tag size={18} /></InputAdornment>
                                        }}
                                    />
                                </Grid>
                            )}

                            {formData.renewal_plan === 'Wifi Router' && (
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                        Location
                                    </Typography>
                                    <TextField
                                        fullWidth
                                        value={formData.location}
                                        readOnly
                                        disabled
                                        InputProps={{
                                            startAdornment: <InputAdornment position="start"><MapPin size={18} /></InputAdornment>
                                        }}
                                    />
                                </Grid>
                            )}

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    {formData.renewal_plan === 'Wifi Router' ? 'Billing Date' : 'Recharge Date'}
                                </Typography>
                                <DatePicker
                                    value={formData.date}
                                    onChange={(val) => setFormData(prev => ({ ...prev, date: val }))}
                                    format="dd/MM/yyyy"
                                    slots={{ textField: TextField }}
                                    slotProps={{ textField: { fullWidth: true } }}
                                />
                            </Grid>


                            {formData.renewal_plan === 'Mobile SIM' && (
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                        Validity (Enter number & unit)
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 1 }}>
                                        <TextField
                                            fullWidth
                                            type="number"
                                            name="validity_days"
                                            value={formData.validity_days}
                                            onChange={handleInputChange}
                                            placeholder="Number"
                                        />
                                        <TextField
                                            select
                                            name="validity_unit"
                                            value={formData.validity_unit}
                                            onChange={handleInputChange}
                                            sx={{ width: '150px' }}
                                        >
                                            <MenuItem value="Days">Days</MenuItem>
                                            <MenuItem value="Months">Months</MenuItem>
                                            <MenuItem value="Years">Years</MenuItem>
                                        </TextField>
                                    </Box>
                                </Grid>
                            )}

                            {formData.renewal_plan === 'Wifi Router' && (
                                <>
                                    <Grid item xs={12} md={6}>
                                        <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                            Internet Provider
                                        </Typography>
                                        <TextField
                                            fullWidth
                                            name="internet_provider"
                                            value={formData.internet_provider}
                                            onChange={handleInputChange}
                                            placeholder="Airte, JioFiber, ACT"
                                        />
                                    </Grid>
                                    <Grid item xs={12} md={6}>
                                        <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                            Plan Type
                                        </Typography>
                                        <TextField
                                            select
                                            fullWidth
                                            name="plan_type"
                                            value={formData.plan_type}
                                            onChange={handleInputChange}
                                        >
                                            <MenuItem value="Monthly">Monthly</MenuItem>
                                            <MenuItem value="Quarterly">Quarterly</MenuItem>
                                            <MenuItem value="Yearly">Yearly</MenuItem>
                                        </TextField>
                                    </Grid>
                                    <Grid item xs={12} md={6}>
                                        <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                            Validity Days
                                        </Typography>
                                        <TextField
                                            fullWidth
                                            type="number"
                                            name="validity_days"
                                            value={formData.validity_days}
                                            onChange={handleInputChange}
                                            placeholder="Validity in Days"
                                        />
                                    </Grid>
                                </>
                            )}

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
                                    {formData.renewal_plan === 'Wifi Router' ? 'Next Billing Date' : 'Expire Date'} (Auto-calculated)
                                </Typography>
                                <TextField
                                    fullWidth
                                    value={formData.expire_date ? format(formData.expire_date, 'dd/MM/yyyy') : ''}
                                    readOnly
                                    disabled
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><Clock size={18} /></InputAdornment>
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Platform fee
                                </Typography>
                                <TextField
                                    fullWidth
                                    name="platform_fee"
                                    value={formData.platform_fee}
                                    onChange={handleInputChange}
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><IndianRupee size={18} /></InputAdornment>
                                    }}
                                />
                            </Grid>
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Total Amount
                                </Typography>
                                <TextField
                                    fullWidth
                                    name="total_amount"
                                    value={formData.total_amount}
                                    readOnly
                                    disabled
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><IndianRupee size={18} /></InputAdornment>
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Payment Status
                                </Typography>
                                <TextField
                                    select
                                    fullWidth
                                    name="payment_status"
                                    value={formData.payment_status}
                                    onChange={handleInputChange}
                                >
                                    <MenuItem value="">Select Status</MenuItem>
                                    <MenuItem value="Completed">Completed</MenuItem>
                                    <MenuItem value="Pending">Pending</MenuItem>
                                </TextField>
                            </Grid>

                            <Grid item xs={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#5A6A85' }}>
                                    Plan Description
                                </Typography>
                                <TextField
                                    fullWidth
                                    multiline
                                    rows={3}
                                    name="plan_description"
                                    value={formData.plan_description}
                                    onChange={handleInputChange}
                                    placeholder="Enter details about the recharge plan..."
                                />
                            </Grid>

                            <Grid item xs={6}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600, color: '#FA896B' }}>
                                    Upload {formData.renewal_plan === 'Wifi Router' ? 'Router Bill' : 'Recharge Bill'} (Mandatory)
                                </Typography>
                                <Box
                                    sx={{
                                        border: '2px dashed #EAEFF4',
                                        borderRadius: '12px',
                                        p: 3,
                                        textAlign: 'center',
                                        cursor: 'pointer',
                                        '&:hover': { bgcolor: '#F9FAFB', borderColor: '#5D87FF' }
                                    }}
                                    onClick={() => document.getElementById('bill-upload').click()}
                                >
                                    <input
                                        type="file"
                                        id="bill-upload"
                                        hidden
                                        onChange={handleFileChange}
                                        accept="image/*,.pdf"
                                    />
                                    <Upload size={32} color="#5D87FF" style={{ margin: '0 auto 8px' }} />
                                    <Typography variant="body2" color="#5A6A85">
                                        {billFile ? `Selected: ${billFile.name}` : 'Click to upload or drag and drop bill'}
                                    </Typography>
                                </Box>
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
                                    {loading ? <CircularProgress size={24} color="inherit" /> : 'Submit Renewal Request'}
                                </Button>
                            </Grid>
                        </Grid>
                    </form>
                </Card>
            </Box>
        </LocalizationProvider>
    );
};

export default RenewalPlanExpenses;
