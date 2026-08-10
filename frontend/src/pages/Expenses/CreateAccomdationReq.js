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
    Divider,
    Grid,
    IconButton,
    InputAdornment,
    Paper,
    Snackbar,
    Stack,
    Step,
    StepLabel,
    Stepper,
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import SendIcon from '@mui/icons-material/Send';
import SaveIcon from '@mui/icons-material/Save';
import HotelIcon from '@mui/icons-material/Hotel';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { accommodationRequestAPI } from '../../services/api';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const calcDays = (checkIn, checkOut) => {
    if (!checkIn || !checkOut) return 0;
    const diff = (new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24);
    return diff > 0 ? diff : 0;
};

const defaultAccomLine = {
    hotel_name: '',
    location: '',
    checkIn: '',
    checkOut: '',
    costPerDay: '',
    specification: '',
    image: null,
};

const initialFormState = {
    priority: 'Medium',
    tripPurpose: '',
    startDate: '',
    endDate: '',
    from: '',
    to: '',
    accImageDetail: '',
    accomLines: [{ ...defaultAccomLine }],
};

const parseAccomLinesFromRequest = (request) => {
    const rawValue = request?.accomLines ?? request?.accom_lines ?? [];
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

// ─── Workflow helper ───────────────────────────────────────────────────────────

const getWorkflowSteps = (user) => {
    const role = (user?.role || '').toUpperCase();
    const dept = (user?.department || '').toLowerCase();
    const isFinanceDept = dept === 'accounts' || dept === 'finance';
    const isFinanceStaff = isFinanceDept && role === 'STAFF';
    const isFinanceManager = isFinanceDept && role === 'MANAGER';

    if (isFinanceStaff) return ['Draft', 'Finance Dept Manager', 'Confirmed'];
    if (isFinanceManager) return ['Draft', 'Finance Dept Staff', 'Finance Dept Manager', 'Confirmed'];
    if (role === 'STAFF') return ['Draft', 'Manager', 'Finance Dept Staff', 'Finance Dept Manager', 'Confirmed'];
    return ['Draft', 'Finance Dept Staff', 'Finance Dept Manager', 'Confirmed'];
};

// ─── Component ────────────────────────────────────────────────────────────────

const CreateAccomdationReq = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const { user } = useSelector((state) => state.auth);
    const navigate = useNavigate();
    const location = useLocation();
    const isEditing = Boolean(location.state?.isEditing);
    const requestId = location.state?.requestId || location.state?.request?.id;

    const workflowSteps = useMemo(() => getWorkflowSteps(user), [user]);

    const [formData, setFormData] = useState(initialFormState);
    const [errors, setErrors] = useState({});
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoadingRequest, setIsLoadingRequest] = useState(false);

    useEffect(() => {
        const fetchRequest = async () => {
            if (!isEditing || !requestId) return;

            setIsLoadingRequest(true);
            try {
                const response = await accommodationRequestAPI.getRequestById(requestId);
                if (response?.data?.success) {
                    const request = response.data.data;
                    const parsedAccomLines = parseAccomLinesFromRequest(request);
                    setFormData({
                        priority: request.priority || 'Medium',
                        tripPurpose: request.tripPurpose || '',
                        startDate: request.startDate || '',
                        endDate: request.endDate || '',
                        from: request.from || '',
                        to: request.to || '',
                        accImageDetail: request.accImageDetail || request.acc_image_detail || '',
                        accomLines: parsedAccomLines.length > 0
                            ? parsedAccomLines.map((line) => ({ ...defaultAccomLine, ...line }))
                            : [{ ...defaultAccomLine }],
                    });
                }
            } catch (error) {
                setSnackbar({
                    open: true,
                    message: error.response?.data?.message || 'Failed to fetch accommodation request details',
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
        formData.accomLines.reduce((sum, line) => {
            const days = calcDays(line.checkIn, line.checkOut);
            return sum + days * (parseFloat(line.costPerDay) || 0);
        }, 0),
        [formData.accomLines]
    );

    const locationSummary = useMemo(() => {
        const locs = formData.accomLines.map((l) => l.location).filter(Boolean);
        return [...new Set(locs)].join(', ') || '-';
    }, [formData.accomLines]);

    // ── Handlers ─────────────────────────────────────────────────────────────

    const handleFieldChange = (field, value) =>
        setFormData((prev) => ({ ...prev, [field]: value }));

    const handleLineChange = (index, field, value) => {
        setFormData((prev) => {
            const updated = [...prev.accomLines];
            updated[index] = { ...updated[index], [field]: value };
            return { ...prev, accomLines: updated };
        });
    };

    const handleLineImageChange = (index, event) => {
        const file = event.target.files?.[0] || null;
        setFormData((prev) => {
            const updated = [...prev.accomLines];
            updated[index] = { ...updated[index], image: file };
            return { ...prev, accomLines: updated };
        });
    };

    const addLine = () =>
        setFormData((prev) => ({
            ...prev,
            accomLines: [...prev.accomLines, { ...defaultAccomLine }],
        }));

    const removeLine = (index) =>
        setFormData((prev) => {
            if (prev.accomLines.length === 1) return prev;
            return { ...prev, accomLines: prev.accomLines.filter((_, i) => i !== index) };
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

        const hasValid = formData.accomLines.some(
            (l) => l.location && l.checkIn && l.checkOut && (parseFloat(l.costPerDay) || 0) > 0
        );
        if (!hasValid) next.accomLines = 'Add at least one valid accommodation entry';

        formData.accomLines.forEach((l, i) => {
            if (l.checkIn && l.checkOut && l.checkOut <= l.checkIn)
                next[`checkout_${i}`] = 'Check-out must be after check-in';
        });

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
            const payload = new FormData();
            payload.append('priority', formData.priority || 'Medium');
            payload.append('tripPurpose', formData.tripPurpose || '');
            payload.append('startDate', formData.startDate || '');
            payload.append('endDate', formData.endDate || '');
            payload.append('from', String(formData.from || '').trim());
            payload.append('to', String(formData.to || '').trim());
            payload.append('accomLines', JSON.stringify(formData.accomLines || []));
            payload.append('totalAmount', String(requestTotal || 0));

            formData.accomLines.forEach((line, index) => {
                if (line.image instanceof File) {
                    payload.append(`accomLineImage_${index}`, line.image);
                }
            });

            const response = isEditing
                ? await accommodationRequestAPI.updateRequest(requestId, payload)
                : await accommodationRequestAPI.createRequest(payload);

            if (response?.data?.success) {
                const submittedCode = response?.data?.data?.requestCode;
                setSnackbar({
                    open: true,
                    message: isEditing
                        ? 'Accommodation request updated successfully!'
                        : `Accommodation request ${submittedCode || ''} submitted successfully!`,
                    severity: 'success',
                });
                setTimeout(() => {
                    navigate('/accommodation_req_details');
                }, 1200);
            }
        } catch (error) {
            setSnackbar({
                open: true,
                message: error.response?.data?.message || 'Failed to submit accommodation request. Please try again.',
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
                                <AvatarBadge icon={<HotelIcon sx={{ fontSize: 26 }} />} />
                                <Box>
                                    <Typography sx={{ fontWeight: 900, letterSpacing: 0.4, fontSize: { xs: 21, md: 28 } }}>
                                        {isEditing ? 'Edit Accommodation Request' : 'Accommodation Request'}
                                    </Typography>
                                    <Typography sx={{ opacity: 0.88, fontWeight: 700, fontSize: 12, letterSpacing: 1.1, textTransform: 'uppercase' }}>
                                        Hotel / Stay Approval Workspace
                                    </Typography>
                                </Box>
                            </Stack>
                            <Stack direction="row" spacing={1} flexWrap="wrap">
                                <Chip label="Draft" sx={statusChipSx('#dbeafe', '#1d4ed8')} />
                                <Chip label={`Lines: ${formData.accomLines.length}`} sx={statusChipSx('#dcfce7', '#166534')} />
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
                                                helperText={errors.tripPurpose || 'Brief reason for the trip'}
                                            />
                                        </Grid>
                                    </Grid>
                                </CardContent>
                            </Card>

                            {/* ── Accommodation Lines ─────────────────────── */}
                            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0' }}>
                                <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                                    <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2.2}>
                                        <SectionHeader icon={<ReceiptLongIcon />} title="Accommodation Details" subtitle="Add hotel / stay entries" noMargin />
                                        <Button variant="contained" startIcon={<AddIcon />} onClick={addLine} sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 700 }}>
                                            Add Entry
                                        </Button>
                                    </Stack>

                                    <Stack spacing={2}>
                                        {formData.accomLines.map((line, index) => {
                                            const days = calcDays(line.checkIn, line.checkOut);
                                            const lineTotal = days * (parseFloat(line.costPerDay) || 0);

                                            return (
                                                <Paper key={index} variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2.5 }}>
                                                    <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5}>
                                                        <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#374151' }}>
                                                            Entry {index + 1}
                                                        </Typography>
                                                        <IconButton
                                                            color="error"
                                                            size="small"
                                                            onClick={() => removeLine(index)}
                                                            disabled={formData.accomLines.length === 1}
                                                        >
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Stack>

                                                    <Grid container spacing={1.8}>
                                                        {/* Location */}
                                                        <Grid item xs={12} md={6}>
                                                            <TextField
                                                                fullWidth
                                                                size="small"
                                                                label="Hotel Name"
                                                                value={line.hotel_name}
                                                                onChange={(e) => handleLineChange(index, 'hotel_name', e.target.value)}
                                                                placeholder="e.g. Hotel Taj"
                                                            />
                                                        </Grid>

                                                        <Grid item xs={12} md={6}>
                                                            <TextField
                                                                fullWidth
                                                                size="small"
                                                                label="Location"
                                                                value={line.location}
                                                                onChange={(e) => handleLineChange(index, 'location', e.target.value)}
                                                                placeholder="e.g. Coimbatore"
                                                            />
                                                        </Grid>

                                                        {/* Cost per day */}
                                                        <Grid item xs={12} md={6}>
                                                            <TextField
                                                                fullWidth
                                                                size="small"
                                                                label="Cost / Per Day"
                                                                type="number"
                                                                value={line.costPerDay}
                                                                onChange={(e) => handleLineChange(index, 'costPerDay', e.target.value)}
                                                                InputProps={{ startAdornment: <InputAdornment position="start">Rs.</InputAdornment> }}
                                                            />
                                                        </Grid>

                                                        {/* Check-in */}
                                                        <Grid item xs={12} md={4}>
                                                            <TextField
                                                                fullWidth
                                                                size="small"
                                                                type="date"
                                                                label="Check-in Date"
                                                                InputLabelProps={{ shrink: true }}
                                                                value={line.checkIn}
                                                                onChange={(e) => handleLineChange(index, 'checkIn', e.target.value)}
                                                            />
                                                        </Grid>

                                                        {/* Check-out */}
                                                        <Grid item xs={12} md={4}>
                                                            <TextField
                                                                fullWidth
                                                                size="small"
                                                                type="date"
                                                                label="Check-out Date"
                                                                InputLabelProps={{ shrink: true }}
                                                                value={line.checkOut}
                                                                onChange={(e) => handleLineChange(index, 'checkOut', e.target.value)}
                                                                error={Boolean(errors[`checkout_${index}`])}
                                                                helperText={errors[`checkout_${index}`] || ''}
                                                            />
                                                        </Grid>

                                                        {/* No. of days (read-only auto calc) */}
                                                        <Grid item xs={12} md={4}>
                                                            <TextField
                                                                fullWidth
                                                                size="small"
                                                                label="No. of Days"
                                                                value={days > 0 ? days : ''}
                                                                InputProps={{ readOnly: true, endAdornment: days > 0 ? <InputAdornment position="end">days</InputAdornment> : null }}
                                                                sx={{ '& .MuiOutlinedInput-root': { bgcolor: '#f8fafc' } }}
                                                            />
                                                        </Grid>

                                                        {/* Specification & Image Upload */}
                                                        <Grid item xs={12} md={9}>
                                                            <TextField
                                                                fullWidth
                                                                size="small"
                                                                label="Specification, if any"
                                                                value={line.specification}
                                                                onChange={(e) => handleLineChange(index, 'specification', e.target.value)}
                                                                multiline
                                                                minRows={2}
                                                                placeholder="Room type, special requirements, etc."
                                                            />
                                                        </Grid>

                                                        <Grid item xs={12} md={3}>
                                                            <Stack spacing={1}>
                                                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>
                                                                    Accom. Image
                                                                </Typography>
                                                                <Button
                                                                    variant="outlined"
                                                                    component="label"
                                                                    size="small"
                                                                    startIcon={<CloudUploadIcon />}
                                                                    sx={{ 
                                                                        borderRadius: 2, 
                                                                        textTransform: 'none', 
                                                                        fontSize: 12,
                                                                        height: 38,
                                                                        borderColor: line.image ? '#059669' : '#d1d5db',
                                                                        color: line.image ? '#059669' : '#4b5563',
                                                                        '&:hover': {
                                                                            borderColor: line.image ? '#047857' : '#9ca3af',
                                                                            bgcolor: line.image ? '#ecfdf5' : '#f9fafb',
                                                                        }
                                                                    }}
                                                                >
                                                                    {line.image ? 'Change' : 'Upload'}
                                                                    <input
                                                                        hidden
                                                                        type="file"
                                                                        accept="image/*"
                                                                        onChange={(e) => handleLineImageChange(index, e)}
                                                                    />
                                                                </Button>
                                                                {line.image && (
                                                                    <Typography noWrap sx={{ fontSize: 10, color: '#6b7280', maxWidth: '100%' }}>
                                                                        {line.image instanceof File ? line.image.name : String(line.image).split('/').pop()}
                                                                    </Typography>
                                                                )}
                                                            </Stack>
                                                        </Grid>

                                                        {/* Line total */}
                                                        {lineTotal > 0 && (
                                                            <Grid item xs={12}>
                                                                <Box sx={{ textAlign: 'right' }}>
                                                                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                                                                        Entry Total: <strong style={{ color: '#0b79ff' }}>Rs.{lineTotal.toLocaleString('en-IN')}</strong>
                                                                        {' '}({days} day{days !== 1 ? 's' : ''} × Rs.{(parseFloat(line.costPerDay) || 0).toLocaleString('en-IN')})
                                                                    </Typography>
                                                                </Box>
                                                            </Grid>
                                                        )}
                                                    </Grid>
                                                </Paper>
                                            );
                                        })}
                                    </Stack>

                                    {errors.accomLines && <ErrorText text={errors.accomLines} />}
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
                                    <SummaryRow
                                        label="Trip Dates"
                                        value={formData.startDate && formData.endDate
                                            ? `${formatDateDisplay(formData.startDate)} → ${formatDateDisplay(formData.endDate)}`
                                            : '-'}
                                    />
                                    <SummaryRow label="From" value={formData.from || '-'} />
                                    <SummaryRow label="To" value={formData.to || '-'} />
                                    <SummaryRow
                                        label="Images"
                                        value={formData.accomLines.filter(l => l.image).length > 0
                                            ? `${formData.accomLines.filter(l => l.image).length} uploaded`
                                            : 'None'}
                                    />
                                    <SummaryRow label="Location(s)" value={locationSummary} />
                                    <SummaryRow label="Entries" value={String(formData.accomLines.length)} />
                                    <SummaryRow
                                        label="Total Cost"
                                        value={`Rs.${requestTotal.toLocaleString('en-IN')}`}
                                        highlight
                                    />
                                </Stack>

                                <Divider sx={{ my: 2 }} />

                                <Stack spacing={1.2}>
                                    {/* <Button
                                        variant="outlined"
                                        startIcon={<SaveIcon />}
                                        onClick={handleSaveDraft}
                                        sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 700 }}
                                    >
                                        Save Draft
                                    </Button> */}
                                    <Button
                                        variant="contained"
                                        endIcon={<SendIcon />}
                                        onClick={handleSubmit}
                                        disabled={isSubmitting || isLoadingRequest}
                                        sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 800 }}
                                    >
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
        <Box sx={{
            width: 38, height: 38, borderRadius: 2,
            background: 'linear-gradient(135deg, rgba(11,121,255,0.15) 0%, rgba(0,95,163,0.15) 100%)',
            color: '#0b79ff', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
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
    <Box sx={{
        width: 54, height: 54, borderRadius: 3,
        background: 'rgba(255,255,255,0.16)',
        border: '1px solid rgba(255,255,255,0.36)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        backdropFilter: 'blur(6px)',
    }}>
        {icon}
    </Box>
);

export default CreateAccomdationReq;
