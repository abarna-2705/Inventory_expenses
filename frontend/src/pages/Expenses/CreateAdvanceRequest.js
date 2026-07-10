import React, { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Collapse,
    Divider,
    FormControl,
    FormControlLabel,
    Grid,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Snackbar,
    Stack,
    Step,
    StepLabel,
    Stepper,
    Switch,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import SendIcon from '@mui/icons-material/Send';
import SaveIcon from '@mui/icons-material/Save';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import { advanceRequestAPI } from '../../services/api';

// ─── Constants ────────────────────────────────────────────────────────────────

const PURPOSE_OPTIONS = [
    'Traveling',
    'Living expenses',
    'Local Travel',
    'Misc',
    'Others',
];

const defaultPurposeLine = {
    purpose: '',
    othersDescription: '',
    amount: '',
};

const initialFormState = {
    priority: 'Medium',
    tripPurpose: '',
    startDate: '',
    endDate: '',
    from: '',
    to: '',
    description: '',
    requiredDate: '',
    justification: '',
    purposeLines: [{ ...defaultPurposeLine }],
    totalAmount: '',
    isExtension: false,
    originalStartDate: '',
    originalEndDate: '',
    originalRequestCode: '',
    originalAmount: '',
    originalPaymentImage: '',
    paymentHistory: [],
};

const splitLocation = (locationValue) => {
    const raw = String(locationValue || '').trim();
    if (!raw) return { from: '', to: '' };
    if (raw.includes('->')) {
        const [from, to] = raw.split('->').map((v) => String(v || '').trim());
        return { from: from || '', to: to || '' };
    }
    if (raw.includes('→')) {
        const [from, to] = raw.split('→').map((v) => String(v || '').trim());
        return { from: from || '', to: to || '' };
    }
    return { from: raw, to: '' };
};

const parsePurposeLinesFromRequest = (request) => {
    const rawValue = request?.purposeLines ?? request?.purpose_lines ?? [];
    if (Array.isArray(rawValue)) return rawValue;
    if (typeof rawValue === 'string') {
        try {
            const parsed = JSON.parse(rawValue);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
};

const formatDateDisplay = (value) => {
    if (!value) return '-';
    const raw = String(value).trim();
    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) {
        return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yyyy = String(parsed.getFullYear());
    return `${dd}-${mm}-${yyyy}`;
};

// ─── Workflow helper (same logic as TravelExpensesReq) ────────────────────────

const getWorkflowSteps = (user) => {
    const role = (user?.role || '').toUpperCase();
    const dept = (user?.department || '').toLowerCase();
    const isFinanceDept = dept === 'accounts' || dept === 'finance';
    const isFinanceStaff = isFinanceDept && role === 'STAFF';
    const isFinanceManager = isFinanceDept && role === 'MANAGER';

    if (isFinanceStaff) {
        return ['Create Advance Request', 'Finance Dept Manager', 'CEO Approve','Payment Clearance'];
    }
    if (isFinanceManager) {
        return ['Create Advance Request', 'CEO Approve', 'Payment Clearance'];
    }
    if (role === 'STAFF') {
        return ['Create Advance Request', 'Manager', 'CEO Approve', 'Payment Clearance'];
    }
    return ['Create Advance Request', 'Finance Dept Manager', 'CEO Approve', 'Payment Clearance'];
};

// ─── Component ────────────────────────────────────────────────────────────────

const AdvanceRequest = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const { user } = useSelector((state) => state.auth);
    const navigate = useNavigate();
    const location = useLocation();
    const isEditing = Boolean(location.state?.isEditing);
    const requestId = location.state?.requestId || location.state?.request?.id;

    const workflowSteps = useMemo(() => getWorkflowSteps(user), [user]);

    const [formData, setFormData] = useState(initialFormState);
    const [isLumpSum, setIsLumpSum] = useState(true);
    const [errors, setErrors] = useState({});
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoadingRequest, setIsLoadingRequest] = useState(false);

    // Handle Top-Up (Request More) state
    useEffect(() => {
        if (location.state?.isTopUp && location.state?.originalRequest) {
            const req = location.state.originalRequest;
            const routePoints = splitLocation(req.location);
            setFormData(prev => ({
                ...prev,
                tripPurpose: req.tripPurpose || '',
                startDate: req.startDate || '',
                endDate: req.endDate || '',
                from: routePoints.from,
                to: routePoints.to,
                priority: req.priority || 'Medium',
                originalStartDate: req.startDate || '',
                originalEndDate: req.endDate || '',
                originalRequestCode: req.requestCode || '',
                originalAmount: req.totalAmount || '',
                originalPaymentImage: (() => {
                    if (typeof req.paymentCleared === 'string') {
                        try {
                            const parsed = JSON.parse(req.paymentCleared);
                            return parsed.screenshot || '';
                        } catch (e) { return ''; }
                    }
                    return req.paymentCleared?.screenshot || '';
                })(),
                paymentHistory: (() => {
                    // Start with the parent's history
                    let history = [];
                    try {
                        const rawHistory = typeof req.paymentHistory === 'string' ? JSON.parse(req.paymentHistory) : req.paymentHistory;
                        if (Array.isArray(rawHistory)) history = [...rawHistory];
                    } catch (e) { history = []; }

                    // Add the parent itself as the latest entry in the history
                    const parentScreenshot = (() => {
                        if (typeof req.paymentCleared === 'string') {
                            try { return JSON.parse(req.paymentCleared).screenshot; } catch (e) { return null; }
                        }
                        return req.paymentCleared?.screenshot;
                    })();

                    history.push({
                        requestCode: req.requestCode,
                        amount: req.totalAmount,
                        image: parentScreenshot,
                        date: req.updatedAt || new Date(),
                        purposeLines: req.purposeLines,
                        description: (() => {
                            if (typeof req.paymentCleared === 'string') {
                                try { return JSON.parse(req.paymentCleared).description; } catch (e) { return null; }
                            }
                            return req.paymentCleared?.description;
                        })()
                    });

                    return history;
                })(),
                isExtension: false,
                // Start with empty purpose lines for the new amount
                purposeLines: [{ ...defaultPurposeLine }]
            }));
            setSnackbar({ open: true, message: `Creating supplementary advance for ${req.requestCode}`, severity: 'info' });
        }
    }, [location.state]);

    useEffect(() => {
        const fetchRequest = async () => {
            if (!isEditing || !requestId) return;

            setIsLoadingRequest(true);
            try {
                const response = await advanceRequestAPI.getRequestById(requestId);
                if (response?.data?.success) {
                    const request = response.data.data;
                    const parsedPurposeLines = parsePurposeLinesFromRequest(request);
                    const routePoints = splitLocation(request.location);

                    const isLump = parsedPurposeLines.length === 1 && parsedPurposeLines[0].purpose === 'General Advance';
                    setIsLumpSum(isLump);

                    setFormData({
                        priority: request.priority || 'Medium',
                        tripPurpose: request.tripPurpose || '',
                        startDate: request.startDate || '',
                        endDate: request.endDate || '',
                        from: routePoints.from,
                        to: routePoints.to,
                        requiredDate: request.requiredDate || '',
                        justification: request.justification || '',
                        description: isLump ? (parsedPurposeLines[0].othersDescription || '') : '',
                        totalAmount: isLump ? (parsedPurposeLines[0].amount || '') : '',
                        purposeLines: parsedPurposeLines.length > 0
                            ? parsedPurposeLines.map((line) => ({ ...defaultPurposeLine, ...line }))
                            : [{ ...defaultPurposeLine }],
                        isExtension: request.isExtension || false,
                        originalStartDate: request.originalStartDate || '',
                        originalEndDate: request.originalEndDate || '',
                        originalRequestCode: request.originalRequestCode || '',
                        originalAmount: request.originalAmount || '',
                        originalPaymentImage: request.originalPaymentImage || '',
                        paymentHistory: request.paymentHistory || [],
                    });
                }
            } catch (error) {
                setSnackbar({
                    open: true,
                    message: error.response?.data?.message || 'Failed to fetch advance request details',
                    severity: 'error',
                });
            } finally {
                setIsLoadingRequest(false);
            }
        };

        fetchRequest();
    }, [isEditing, requestId]);

    // ── Derived ──────────────────────────────────────────────────────────────

    const requestTotal = useMemo(() =>
        formData.purposeLines.reduce((sum, line) => sum + (parseFloat(line.amount) || 0), 0),
        [formData.purposeLines]
    );

    const purposeSummary = useMemo(() => {
        if (isLumpSum) return formData.description || '-';
        const labels = formData.purposeLines
            .map((l) => (l.purpose === 'Others' && l.othersDescription ? l.othersDescription : l.purpose))
            .filter(Boolean);
        return [...new Set(labels)].join(', ') || '-';
    }, [formData.purposeLines, isLumpSum, formData.description]);

    // ── Handlers ─────────────────────────────────────────────────────────────

    const handleFieldChange = (field, value) =>
        setFormData((prev) => ({ ...prev, [field]: value }));

    const handleLineChange = (index, field, value) => {
        setFormData((prev) => {
            const updated = [...prev.purposeLines];
            updated[index] = { ...updated[index], [field]: value };
            // Clear othersDescription when switching away from Others
            if (field === 'purpose' && value !== 'Others') {
                updated[index].othersDescription = '';
            }
            return { ...prev, purposeLines: updated };
        });
    };

    const addLine = () =>
        setFormData((prev) => ({
            ...prev,
            purposeLines: [...prev.purposeLines, { ...defaultPurposeLine }],
        }));

    const removeLine = (index) =>
        setFormData((prev) => {
            if (prev.purposeLines.length === 1) return prev;
            return { ...prev, purposeLines: prev.purposeLines.filter((_, i) => i !== index) };
        });

    const validate = () => {
        const next = {};
        if (!formData.tripPurpose.trim()) next.tripPurpose = 'Trip purpose is required';
        if (!formData.startDate) next.startDate = 'Start date is required';
        if (!formData.endDate) next.endDate = 'End date is required';
        if (formData.startDate && formData.endDate && formData.endDate <= formData.startDate)
            next.endDate = 'End date must be a future date of start date';
        if (!String(formData.from || '').trim()) next.from = 'From is required';
        if (!String(formData.to || '').trim()) next.to = 'To is required';

        if (isLumpSum) {
            if (!formData.totalAmount || parseFloat(formData.totalAmount) <= 0) {
                next.totalAmount = 'Total amount is required';
            }
            if (!formData.description?.trim()) {
                next.description = 'Description is required';
            }
        } else {
            const hasValid = formData.purposeLines.some(
                (l) => l.purpose && (parseFloat(l.amount) || 0) > 0
            );
            if (!hasValid) next.purposeLines = 'Add at least one purpose with an amount';

            // Others must have description
            formData.purposeLines.forEach((l, i) => {
                if (l.purpose === 'Others' && !l.othersDescription.trim()) {
                    next[`others_${i}`] = 'Description is required for "Others"';
                }
            });
        }

        setErrors(next);
        return { isValid: Object.keys(next).length === 0, nextErrors: next };
    };

    const handleSaveDraft = () =>
        setSnackbar({ open: true, message: 'Draft saved.', severity: 'info' });

    const handleSubmit = async () => {
        const { isValid, nextErrors } = validate();
        if (!isValid) {
            console.log('Validation Errors:', nextErrors);
            const missingFields = Object.values(nextErrors).join(', ');
            setSnackbar({ open: true, message: `Please fix the following: ${missingFields}`, severity: 'error' });
            return;
        }

        setIsSubmitting(true);

        try {
            const payload = {
                priority: formData.priority || 'Medium',
                tripPurpose: formData.tripPurpose || '',
                location: `${String(formData.from || '').trim()} -> ${String(formData.to || '').trim()}`,
                startDate: formData.startDate || '',
                endDate: formData.endDate || '',
                requiredDate: formData.requiredDate || '',
                justification: formData.justification || '',
                purposeLines: isLumpSum
                    ? [{ purpose: 'General Advance', amount: formData.totalAmount, othersDescription: formData.description || 'Lump Sum Entry' }]
                    : formData.purposeLines,
                totalAmount: isLumpSum ? String(formData.totalAmount) : String(requestTotal || 0),
                isExtension: formData.isExtension,
                originalStartDate: formData.originalStartDate,
                originalEndDate: formData.originalEndDate,
                originalRequestCode: formData.originalRequestCode,
                originalAmount: formData.originalAmount,
                originalPaymentImage: formData.originalPaymentImage,
                paymentHistory: formData.paymentHistory,
            };

            const response = isEditing
                ? await advanceRequestAPI.updateRequest(requestId, payload)
                : await advanceRequestAPI.createRequest(payload);

            if (response?.data?.success) {
                const submittedCode = response?.data?.data?.requestCode;
                setSnackbar({
                    open: true,
                    message: isEditing
                        ? 'Advance request updated successfully!'
                        : `Advance request ${submittedCode || ''} submitted successfully!`,
                    severity: 'success',
                });

                setTimeout(() => {
                    navigate('/advance_req_details');
                }, 1500);
            }
        } catch (error) {
            setSnackbar({
                open: true,
                message: error.response?.data?.message || 'Failed to submit advance request. Please try again.',
                severity: 'error',
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    // ── Render ────────────────────────────────────────────────────────────────

    return (
        <Box
            sx={{
                minHeight: '100vh',
                p: { xs: 2, md: 4 },
                background:
                    'radial-gradient(circle at 8% 10%, rgba(11,121,255,0.09) 0%, transparent 35%), radial-gradient(circle at 85% 5%, rgba(56,189,248,0.13) 0%, transparent 34%), linear-gradient(180deg, #f6fbff 0%, #ffffff 100%)',
            }}
        >
            <Box sx={{ maxWidth: 1400, mx: 'auto' }}>

                {/* ── Hero Header ─────────────────────────────────────────── */}
                <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #d9e7fb', mb: 3, overflow: 'hidden' }}>
                    <Box sx={{ p: { xs: 2.5, md: 3.5 }, background: 'linear-gradient(135deg, #0b79ff 0%, #005fa3 100%)', color: '#fff' }}>
                        <Stack direction={isMobile ? 'column' : 'row'} spacing={2} justifyContent="space-between" alignItems={isMobile ? 'flex-start' : 'center'}>
                            <Stack direction="row" spacing={1.5} alignItems="center">
                                <AvatarBadge icon={<AccountBalanceWalletIcon sx={{ fontSize: 26 }} />} />
                                <Box>
                                    <Typography sx={{ fontWeight: 900, letterSpacing: 0.4, fontSize: { xs: 21, md: 28 } }}>
                                        {isEditing ? 'Edit Advance Request' : 'Advance Request'}
                                    </Typography>
                                    <Typography sx={{ opacity: 0.88, fontWeight: 700, fontSize: 12, letterSpacing: 1.1, textTransform: 'uppercase' }}>
                                        {isEditing ? 'Advance Edit Workspace' : 'Pre-Trip Advance Approval Workspace'}
                                    </Typography>
                                </Box>
                            </Stack>
                            <Stack direction="row" spacing={1} flexWrap="wrap">
                                <Chip label={isEditing ? 'Editing Draft' : 'Draft'} sx={statusChipSx('#dbeafe', '#1d4ed8')} />
                                <Chip label={`Lines: ${formData.purposeLines.length}`} sx={statusChipSx('#dcfce7', '#166534')} />
                                <Chip label={`Total: Rs.${requestTotal.toLocaleString('en-IN')}`} sx={statusChipSx('#fef3c7', '#92400e')} />
                            </Stack>
                        </Stack>
                    </Box>

                    {/* Stepper */}
                    <CardContent sx={{ p: { xs: 2.5, md: 3.5 } }}>
                        <Stepper activeStep={0} alternativeLabel={!isMobile} orientation={isMobile ? 'vertical' : 'horizontal'}>
                            {workflowSteps.map((label, idx) => {
                                const isLast = idx === workflowSteps.length - 1;
                                return (
                                    <Step key={label}>
                                        <StepLabel
                                            StepIconProps={isLast ? { sx: { '&.MuiStepIcon-root': { color: '#059669' } } } : {}}
                                            sx={isLast ? { '& .MuiStepLabel-label': { fontWeight: 900, color: '#059669', fontSize: { xs: 11, md: 13 } } } : {}}
                                        >
                                            {label}
                                        </StepLabel>
                                    </Step>
                                );
                            })}
                        </Stepper>
                    </CardContent>
                </Card>

                {/* ── Body ────────────────────────────────────────────────── */}
                <Grid container spacing={3}>
                    <Grid item xs={12} lg={8.5}>
                        <Stack spacing={3}>

                            {/* ── Trip Details ───────────────────────────── */}
                            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0' }}>
                                <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                                    <SectionHeader icon={<FlightTakeoffIcon />} title="Trip Details" subtitle="Basic information about the trip" />
                                    <Grid container spacing={2.2}>

                                        <Grid item xs={12} md={3}>
                                            <TextField
                                                fullWidth
                                                type="date"
                                                label="Start Date"
                                                InputLabelProps={{ shrink: true }}
                                                value={formData.startDate}
                                                onChange={(e) => handleFieldChange('startDate', e.target.value)}
                                                error={Boolean(errors.startDate)}
                                                helperText={errors.startDate || ''}
                                            />
                                        </Grid>
                                        <Grid item xs={12} md={3}>
                                            <TextField
                                                fullWidth
                                                type="date"
                                                label="End Date"
                                                InputLabelProps={{ shrink: true }}
                                                value={formData.endDate}
                                                onChange={(e) => handleFieldChange('endDate', e.target.value)}
                                                error={Boolean(errors.endDate)}
                                                helperText={errors.endDate || ''}
                                            />
                                        </Grid>
                                        <Grid item xs={12} md={3}>
                                            <TextField
                                                fullWidth
                                                label="From"
                                                value={formData.from}
                                                onChange={(e) => handleFieldChange('from', e.target.value)}
                                                error={Boolean(errors.from)}
                                                helperText={errors.from || ''}
                                            />
                                        </Grid>
                                        <Grid item xs={12} md={3}>
                                            <TextField
                                                fullWidth
                                                label="To"
                                                value={formData.to}
                                                onChange={(e) => handleFieldChange('to', e.target.value)}
                                                error={Boolean(errors.to)}
                                                helperText={errors.to || ''}
                                            />
                                        </Grid>
                                        <Grid item xs={12}>
                                            <TextField
                                                fullWidth
                                                label="Trip Purpose"
                                                value={formData.tripPurpose}
                                                onChange={(e) => handleFieldChange('tripPurpose', e.target.value)}
                                                error={Boolean(errors.tripPurpose)}
                                            />
                                        </Grid>
                                    </Grid>
                                </CardContent>
                            </Card>

                            {/* ── Purpose Lines ──────────────────────────── */}
                            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0' }}>
                                <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                                    {location.state?.isTopUp && (
                                        <Box sx={{ mb: 3 }}>
                                            <Box sx={{ p: 1.5, bgcolor: '#eff6ff', borderRadius: 2.5, border: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                                                <AccountBalanceWalletIcon sx={{ color: '#3b82f6' }} />
                                                <Box sx={{ flex: 1 }}>
                                                    <Typography sx={{ fontWeight: 800, fontSize: 13, color: '#1e40af' }}>Supplementary Advance Request</Typography>
                                                    <Typography sx={{ fontSize: 11, color: '#60a5fa' }}>Requesting additional funds for existing trip: {location.state.originalRequest?.requestCode}</Typography>
                                                </Box>
                                                <FormControlLabel
                                                    control={
                                                        <Switch 
                                                            size="small" 
                                                            checked={formData.isExtension} 
                                                            onChange={(e) => handleFieldChange('isExtension', e.target.checked)} 
                                                        />
                                                    }
                                                    label={<Typography sx={{ fontSize: 12, fontWeight: 700, color: '#1e40af' }}>Extend Trip?</Typography>}
                                                />
                                            </Box>
                                            
                                            <Collapse in={formData.isExtension}>
                                                <Box sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: 2.5, border: '1px solid #e2e8f0', mb: 1.5 }}>
                                                    <Grid container spacing={2} alignItems="center">
                                                        <Grid item xs={12} md={6}>
                                                            <Typography sx={{ fontSize: 12, color: '#64748b', mb: 1 }}>
                                                                Original Trip: <strong>{formatDateDisplay(formData.originalStartDate)}</strong> to <strong>{formatDateDisplay(formData.originalEndDate)}</strong>
                                                            </Typography>
                                                            <TextField
                                                                fullWidth
                                                                label="Extended End Date"
                                                                type="date"
                                                                size="small"
                                                                InputLabelProps={{ shrink: true }}
                                                                value={formData.endDate}
                                                                onChange={(e) => handleFieldChange('endDate', e.target.value)}
                                                                error={Boolean(errors.endDate)}
                                                                helperText={errors.endDate}
                                                            />
                                                        </Grid>
                                                    </Grid>
                                                </Box>
                                            </Collapse>
                                        </Box>
                                    )}

                                    <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2.2}>
                                        <SectionHeader icon={<ReceiptLongIcon />} title="Advance Purpose" subtitle="Add each expense head or just provide a total" noMargin />
                                        <Stack direction="row" spacing={1} sx={{ p: 0.5, bgcolor: '#f1f5f9', borderRadius: 2.5 }}>
                                            <Button
                                                size="small"
                                                onClick={() => setIsLumpSum(true)}
                                                sx={{
                                                    borderRadius: 2,
                                                    textTransform: 'none',
                                                    fontWeight: 700,
                                                    bgcolor: isLumpSum ? '#fff' : 'transparent',
                                                    color: isLumpSum ? '#1d4ed8' : '#64748b',
                                                    boxShadow: isLumpSum ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                                                    '&:hover': { bgcolor: isLumpSum ? '#fff' : '#e2e8f0' }
                                                }}
                                            >
                                                Lump Sum
                                            </Button>
                                            <Button
                                                size="small"
                                                onClick={() => setIsLumpSum(false)}
                                                sx={{
                                                    borderRadius: 2,
                                                    textTransform: 'none',
                                                    fontWeight: 700,
                                                    bgcolor: !isLumpSum ? '#fff' : 'transparent',
                                                    color: !isLumpSum ? '#1d4ed8' : '#64748b',
                                                    boxShadow: !isLumpSum ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                                                    '&:hover': { bgcolor: !isLumpSum ? '#fff' : '#e2e8f0' }
                                                }}
                                            >
                                                Detailed
                                            </Button>

                                        </Stack>
                                    </Stack>

                                    {isLumpSum ? (
                                        <Box sx={{ p: 3, border: '2px dashed #e2e8f0', borderRadius: 3, bgcolor: '#f8fafc' }}>
                                            <Grid container spacing={2} alignItems="center">
                                                <Grid item xs={12} md={12}>
                                                    <Typography variant="body2" sx={{ color: '#64748b', mb: 1, fontWeight: 500 }}>
                                                        Quickly enter the total advance amount needed without breaking it down by categories.
                                                    </Typography>
                                                </Grid>
                                                <Grid item xs={12} md={8}>
                                                    <TextField
                                                        fullWidth
                                                        label="Description"
                                                        type="text"
                                                        value={formData.description || ''}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                                                        error={Boolean(errors.description)}
                                                        helperText={errors.description}

                                                    />
                                                </Grid>
                                                <Grid item xs={12} md={4}>
                                                    <TextField
                                                        fullWidth
                                                        label="Total Amount"
                                                        type="number"
                                                        value={formData.totalAmount || ''}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, totalAmount: e.target.value }))}
                                                        error={Boolean(errors.totalAmount)}
                                                        helperText={errors.totalAmount}
                                                        InputProps={{
                                                            startAdornment: <InputAdornment position="start">Rs.</InputAdornment>,
                                                            sx: { borderRadius: 3, fontWeight: 800, fontSize: 18 }
                                                        }}
                                                    />
                                                </Grid>
                                            </Grid>
                                        </Box>
                                    ) : (
                                        <>
                                            <Stack spacing={1.5} sx={{ mb: 2 }}>
                                                {formData.purposeLines.map((line, index) => (
                                                    <Paper key={index} variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2.5 }}>
                                                        <Grid container spacing={1.6} alignItems="flex-start">
                                                            {/* Purpose dropdown */}
                                                            <Grid item xs={12} sm={6} md={6}>
                                                                <FormControl fullWidth size="small">
                                                                    <InputLabel>Purpose</InputLabel>
                                                                    <Select
                                                                        label="Purpose"
                                                                        value={line.purpose}
                                                                        onChange={(e) => handleLineChange(index, 'purpose', e.target.value)}
                                                                    >
                                                                        {PURPOSE_OPTIONS.map((opt) => (
                                                                            <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                                                                        ))}
                                                                    </Select>
                                                                </FormControl>
                                                            </Grid>
                                                            {/* Amount */}
                                                            <Grid item xs={12} sm={6} md={5}>
                                                                <TextField
                                                                    fullWidth
                                                                    size="small"
                                                                    label="Amount"
                                                                    type="number"
                                                                    value={line.amount}
                                                                    onChange={(e) => handleLineChange(index, 'amount', e.target.value)}
                                                                    InputProps={{ startAdornment: <InputAdornment position="start">Rs.</InputAdornment> }}
                                                                />
                                                            </Grid>
                                                            {/* Delete */}
                                                            <Grid item xs={12} sm={1} md={0.8} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                <IconButton color="error" onClick={() => removeLine(index)} disabled={formData.purposeLines.length === 1}>
                                                                    <DeleteIcon />
                                                                </IconButton>
                                                            </Grid>
                                                            {/* Others description */}
                                                            <Grid item xs={12}>
                                                                <Collapse in={line.purpose === 'Others'} unmountOnExit>
                                                                    <TextField
                                                                        fullWidth
                                                                        size="small"
                                                                        label="Description (required for Others)"
                                                                        value={line.othersDescription}
                                                                        onChange={(e) => handleLineChange(index, 'othersDescription', e.target.value)}
                                                                        error={Boolean(errors[`others_${index}`])}
                                                                        helperText={errors[`others_${index}`] || 'Describe what this advance is for'}
                                                                        multiline
                                                                        minRows={2}
                                                                    />
                                                                </Collapse>
                                                            </Grid>
                                                        </Grid>
                                                    </Paper>
                                                ))}
                                            </Stack>
                                            <Button
                                                startIcon={<AddIcon />}
                                                onClick={addLine}
                                                sx={{
                                                    borderRadius: 2,
                                                    textTransform: 'none',
                                                    fontWeight: 700,
                                                    alignSelf: 'flex-start'
                                                }}
                                            >
                                                Add Another Purpose
                                            </Button>
                                        </>
                                    )}

                                    {errors.purposeLines && <ErrorText text={errors.purposeLines} />}
                                </CardContent>
                            </Card>

                        </Stack>
                    </Grid>

                    {/* ── Summary Sidebar ─────────────────────────────────── */}
                    <Grid item xs={12} lg={3.5}>
                        <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0', position: { lg: 'sticky' }, top: { lg: 24 } }}>
                            <CardContent sx={{ p: 3 }}>
                                <Typography variant="h6" sx={{ fontWeight: 900, mb: 0.5 }}>Request Summary</Typography>
                                <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>
                                    Quick overview before submitting for approval.
                                </Typography>

                                <Divider sx={{ mb: 2 }} />

                                <Stack spacing={1.3}>
                                    <SummaryRow label="Trip Purpose" value={formData.tripPurpose || '-'} />
                                    <SummaryRow label="From" value={formData.from || '-'} />
                                    <SummaryRow label="To" value={formData.to || '-'} />
                                    <SummaryRow label="Trip Dates" value={formData.startDate && formData.endDate ? `${formatDateDisplay(formData.startDate)} → ${formatDateDisplay(formData.endDate)}` : '-'} />
                                    <SummaryRow label="Purpose Heads" value={purposeSummary} />
                                    <SummaryRow label="No.of Purpose" value={String(formData.purposeLines.length)} />
                                    <SummaryRow label="Estimated Advance" value={`Rs.${(isLumpSum ? (parseFloat(formData.totalAmount) || 0) : requestTotal).toLocaleString('en-IN')}`} highlight />
                                </Stack>

                                <Divider sx={{ my: 2 }} />

                                <Stack spacing={1.2}>
                                    {/* <Button variant="outlined" startIcon={<SaveIcon />} onClick={handleSaveDraft} sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 700 }}>
                                        Save Draft
                                    </Button> */}
                                    <Button variant="contained" endIcon={<SendIcon />} onClick={handleSubmit} disabled={isSubmitting || isLoadingRequest} sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 800 }}>
                                        {isLoadingRequest ? 'Loading...' : isSubmitting ? (isEditing ? 'Updating...' : 'Submitting...') : (isEditing ? 'Update Request' : 'Submit Request')}
                                    </Button>
                                </Stack>
                            </CardContent>
                        </Card>
                    </Grid>
                </Grid>
            </Box>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={3500}
                onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert severity={snackbar.severity} onClose={() => setSnackbar((p) => ({ ...p, open: false }))} variant="filled">
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

// ─── Shared micro-components ──────────────────────────────────────────────────

const statusChipSx = (bg, color) => ({
    backgroundColor: bg,
    color,
    fontWeight: 800,
    letterSpacing: 0.4,
    borderRadius: '10px',
    '& .MuiChip-label': { px: 1.2, py: 0.2 },
});

const SectionHeader = ({ icon, title, subtitle, noMargin = false }) => (
    <Stack direction="row" spacing={1.2} alignItems="center" mb={noMargin ? 0 : 2.2}>
        <Box sx={{ width: 38, height: 38, borderRadius: 2, background: 'linear-gradient(135deg, rgba(11,121,255,0.15) 0%, rgba(0,95,163,0.15) 100%)', color: '#0b79ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {icon}
        </Box>
        <Box>
            <Typography sx={{ fontWeight: 900, fontSize: 18 }}>{title}</Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{subtitle}</Typography>
        </Box>
    </Stack>
);

const SummaryRow = ({ label, value, highlight = false }) => (
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Typography sx={{ color: 'text.secondary', fontSize: 12.5, fontWeight: 600, flexShrink: 0 }}>{label}</Typography>
        <Typography sx={{ fontWeight: highlight ? 900 : 700, color: highlight ? '#0b79ff' : 'text.primary', fontSize: 13.5, textAlign: 'right' }}>
            {value}
        </Typography>
    </Stack>
);

const ErrorText = ({ text }) => (
    <Typography sx={{ color: '#d32f2f', fontSize: 12, mt: 0.7, ml: 0.2 }}>{text}</Typography>
);

const AvatarBadge = ({ icon }) => (
    <Box sx={{ width: 54, height: 54, borderRadius: 3, background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.36)', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(6px)' }}>
        {icon}
    </Box>
);

export default AdvanceRequest;
