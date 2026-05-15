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
    FormControl,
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
    TextField,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import SendIcon from '@mui/icons-material/Send';
import SaveIcon from '@mui/icons-material/Save';
import TravelExploreIcon from '@mui/icons-material/TravelExplore';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import { travelRequestAPI } from '../../services/api';

const priorityOptions = ['Low', 'Medium', 'High', 'Urgent'];

const categoryOptions = [
    'Air Travel',
    'Train Travel',
    'Bus Travel',
];

const defaultLineItem = {
    category: '',
    amount: '',
    from: '',
    to: '',
    notes: '',
    billRequired: true,
    ticketType: '',
    ticketTime: '',
    reqPriority: 'Medium',
    reqRequiredDate: '',
    reqSpecification: '',
    balanceAmount: '',
    ticketDetailsPath: '',
    ticketDetailsFile: null,
};

const ticketTypeOptions = ['Going', 'Return', 'Both'];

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

const initialFormState = {
    priority: 'Medium',
    tripPurpose: '',
    startDate: '',
    endDate: '',
    requiredDate: '',
    justification: '',
    specification: '',
    lineItems: [{ ...defaultLineItem }],
};

const parseLineItems = (lineItems) => {
    if (!lineItems) return [{ ...defaultLineItem }];
    if (Array.isArray(lineItems) && lineItems.length > 0) {
        return lineItems.map((item) => ({ ...defaultLineItem, ...item, ticketDetailsFile: null }));
    }
    try {
        const parsed = JSON.parse(lineItems);
        if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map((item) => ({ ...defaultLineItem, ...item, ticketDetailsFile: null }));
        }
    } catch {
        // no-op
    }
    return [{ ...defaultLineItem }];
};

const getWorkflowSteps = (user) => {
    const role = (user?.role || '').toUpperCase();
    const dept = (user?.department || '').toLowerCase();
    const isFinanceDept = dept === 'accounts' || dept === 'finance';
    const isFinanceStaff = isFinanceDept && role === 'STAFF';
    const isFinanceManager = isFinanceDept && role === 'MANAGER';

    if (isFinanceStaff) {
        // Finance Staff: Draft -> Finance Dept Manager -> Ticket Submitted
        return [
            'Draft',
            'Finance Dept Manager',
            'Ticket Submitted to User',
        ];
    }
    if (isFinanceManager) {
        // Finance Manager: Draft -> Finance Dept Staff -> Finance Dept Manager -> Ticket Submitted
        return [
            'Draft',
            'Finance Dept Staff',
            'Finance Dept Manager',
            'Ticket Submitted to User',
        ];
    }
    if (role === 'STAFF') {
        // Regular Staff: Draft -> Manager -> Finance Dept Staff -> Finance Dept Manager -> Ticket Submitted
        return [
            'Draft',
            'Manager',
            'Finance Dept Staff',
            'Finance Dept Manager',
            'Ticket Submitted to User',
        ];
    }
    // Manager, CEO, Admin: Draft -> Finance Dept Staff -> Finance Dept Manager -> Ticket Submitted
    return [
        'Draft',
        'Finance Dept Staff',
        'Payment Cleared',
        'Ticket Submitted to User',
    ];
};

const TravelExpensesReq = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useSelector((state) => state.auth);
    const isEditing = Boolean(location.state?.isEditing);
    const requestId = location.state?.requestId || location.state?.request?.id;

    const workflowSteps = useMemo(() => getWorkflowSteps(user), [user]);
    const activeStep = 0;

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
                const response = await travelRequestAPI.getRequestById(requestId);
                if (response?.data?.success) {
                    const request = response.data.data;
                    const parsedLineItems = parseLineItems(request.lineItems).map((item) => ({
                        ...item,
                        reqPriority: item.reqPriority || request.priority || 'Medium',
                        reqRequiredDate: item.reqRequiredDate || request.requiredDate || '',
                        reqSpecification: item.reqSpecification || request.specification || '',
                        balanceAmount: item.balanceAmount || '',
                    }));

                    setFormData({
                        priority: request.priority || 'Medium',
                        tripPurpose: request.tripPurpose || '',
                        startDate: request.startDate || '',
                        endDate: request.endDate || '',
                        requiredDate: request.requiredDate || '',
                        justification: request.justification || '',
                        specification: request.specification || '',
                        lineItems: parsedLineItems,
                    });
                }
            } catch (error) {
                setSnackbar({
                    open: true,
                    message: error.response?.data?.message || 'Failed to fetch travel request details',
                    severity: 'error',
                });
            } finally {
                setIsLoadingRequest(false);
            }
        };

        fetchRequest();
    }, [isEditing, requestId]);

    const requestTotal = useMemo(() => {
        return formData.lineItems.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
    }, [formData.lineItems]);

    const lineCategories = useMemo(() => {
        const cats = formData.lineItems.map((item) => item.category).filter(Boolean);
        return [...new Set(cats)].join(', ') || '-';
    }, [formData.lineItems]);

    const primaryRequestDetails = useMemo(() => {
        const firstLine = formData.lineItems[0] || {};
        return {
            priority: formData.priority || 'Medium',
            requiredDate: firstLine.reqRequiredDate || formData.requiredDate || '',
            tripPurpose: formData.tripPurpose || '',
            startDate: formData.startDate || '',
            endDate: formData.endDate || '',
        };
    }, [formData]);

    const handleFieldChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    const handleLineItemChange = (index, field, value) => {
        setFormData((prev) => {
            const updated = [...prev.lineItems];
            updated[index] = { ...updated[index], [field]: value };
            return { ...prev, lineItems: updated };
        });
    };

    const addLineItem = () => {
        const firstLine = formData.lineItems[0] || {};
        setFormData((prev) => ({
            ...prev,
            lineItems: [
                ...prev.lineItems,
                {
                    ...defaultLineItem,
                    reqPriority: firstLine.reqPriority || prev.priority || 'Medium',
                    reqRequiredDate: firstLine.reqRequiredDate || prev.requiredDate || '',
                    reqSpecification: firstLine.reqSpecification || prev.specification || '',
                    balanceAmount: firstLine.balanceAmount || '',
                },
            ],
        }));
    };

    const removeLineItem = (index) => {
        setFormData((prev) => {
            if (prev.lineItems.length === 1) return prev;
            return {
                ...prev,
                lineItems: prev.lineItems.filter((_, idx) => idx !== index),
            };
        });
    };

    const validateForm = () => {
        const nextErrors = {};
        const { tripPurpose, startDate, endDate, lineItems } = formData;

        if (!String(tripPurpose || '').trim()) nextErrors.tripPurpose = 'Trip purpose is required';
        if (!startDate) nextErrors.startDate = 'Trip start date is required';
        if (!endDate) nextErrors.endDate = 'Trip end date is required';
        if (startDate && endDate && endDate <= startDate) {
            nextErrors.endDate = 'Trip end date must be a future date of trip start date';
        }

        const hasValidLine = lineItems.some(
            (item) => item.category && (parseFloat(item.amount) || 0) > 0
        );
        if (!hasValidLine) {
            nextErrors.lineItems = 'Add at least one valid expense line with amount';
        }

        // Validate each line item if it has a category or any other field filled
        lineItems.forEach((item, index) => {
            const hasAnyField = item.category || item.amount || item.from || item.to || item.ticketType || item.ticketTime || item.reqRequiredDate;
            
            if (hasAnyField) {
                if (!item.category) nextErrors[`category_${index}`] = `Line ${index + 1}: Category is required`;
                if (!item.amount || parseFloat(item.amount) <= 0) nextErrors[`amount_${index}`] = `Line ${index + 1}: Valid amount is required`;
                if (!item.from) nextErrors[`from_${index}`] = `Line ${index + 1}: From is required`;
                if (!item.to) nextErrors[`to_${index}`] = `Line ${index + 1}: To is required`;
                if (!item.ticketType) nextErrors[`type_${index}`] = `Line ${index + 1}: Ticket Type is required`;
                if (!item.ticketTime) nextErrors[`time_${index}`] = `Line ${index + 1}: Departure Time is required`;
                if (!item.reqRequiredDate) nextErrors[`reqDate_${index}`] = `Line ${index + 1}: Required Date is required`;
            }
        });

        setErrors(nextErrors);
        return { isValid: Object.keys(nextErrors).length === 0, nextErrors };
    };

    const handleSaveDraft = () => {
        setSnackbar({
            open: true,
            message: 'Draft UI state saved. API integration can be connected next.',
            severity: 'info',
        });
    };

    const handleSubmit = async () => {
        const { isValid, nextErrors } = validateForm();
        if (!isValid) {
            console.log('Validation Errors:', nextErrors);
            const missingFields = Object.values(nextErrors).join(', ');
            setSnackbar({ 
                open: true, 
                message: `Please fix the following: ${missingFields}`, 
                severity: 'error' 
            });
            return;
        }
        
        setIsSubmitting(true);

        try {
            const payload = new FormData();
            const payloadLineItems = (formData.lineItems || []).map((item) => {
                const { ticketDetailsFile, ...rest } = item;
                return rest;
            });

            payload.append('priority', formData.priority || 'Medium');
            payload.append('tripPurpose', formData.tripPurpose || '');
            payload.append('startDate', formData.startDate || '');
            payload.append('endDate', formData.endDate || '');
            payload.append('requiredDate', (formData.lineItems[0]?.reqRequiredDate || formData.requiredDate || ''));
            payload.append('justification', formData.justification || '');
            payload.append('specification', formData.specification || '');
            payload.append('lineItems', JSON.stringify(payloadLineItems));
            payload.append('totalAmount', String(requestTotal || 0));
            (formData.lineItems || []).forEach((item, index) => {
                if (item?.ticketDetailsFile instanceof File) {
                    payload.append(`ticketDetails_${index}`, item.ticketDetailsFile);
                }
            });

            const response = isEditing
                ? await travelRequestAPI.updateRequest(requestId, payload)
                : await travelRequestAPI.createRequest(payload);

            if (response.data.success) {
                setSnackbar({
                    open: true,
                    message: isEditing
                        ? 'Travel request updated successfully!'
                        : `Travel request ${response.data.data.TRnumber} submitted successfully!`,
                    severity: 'success',
                });

                // Redirect to travel requests page after 2 seconds
                setTimeout(() => {
                    navigate('/travel_req_details');
                }, 2000);
            }
        } catch (error) {
            console.error('❌ Error submitting travel request:', error);
            setSnackbar({
                open: true,
                message: error.response?.data?.message || 'Failed to submit travel request. Please try again.',
                severity: 'error',
            });
        } finally {
            setIsSubmitting(false);
        }
    };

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
                <Card
                    elevation={0}
                    sx={{
                        borderRadius: 4,
                        border: '1px solid #d9e7fb',
                        mb: 3,
                        overflow: 'hidden',
                    }}
                >
                    <Box
                        sx={{
                            p: { xs: 2.5, md: 3.5 },
                            background: 'linear-gradient(135deg, #0b79ff 0%, #005fa3 100%)',
                            color: '#fff',
                        }}
                    >
                        <Stack direction={isMobile ? 'column' : 'row'} spacing={2} justifyContent="space-between" alignItems={isMobile ? 'flex-start' : 'center'}>
                            <Stack direction="row" spacing={1.5} alignItems="center">
                                <AvatarBadge icon={<TravelExploreIcon sx={{ fontSize: 26 }} />} />
                                <Box>
                                    <Typography sx={{ fontWeight: 900, letterSpacing: 0.4, fontSize: { xs: 21, md: 28 } }}>
                                        {isEditing ? 'Edit Travel Expense Request' : 'Travel Expense Request'}
                                    </Typography>
                                    <Typography sx={{ opacity: 0.88, fontWeight: 700, fontSize: 12, letterSpacing: 1.1, textTransform: 'uppercase' }}>
                                        {isEditing ? 'PR-Style Edit Workspace' : 'PR-Style Creation Workspace'}
                                    </Typography>
                                </Box>
                            </Stack>

                            <Stack direction="row" spacing={1}>
                                <Chip label={isEditing ? 'Editing Draft' : 'Draft'} sx={statusChipSx('#dbeafe', '#1d4ed8')} />
                                <Chip label={`Lines: ${formData.lineItems.length}`} sx={statusChipSx('#dcfce7', '#166534')} />
                                <Chip label={`Total: Rs.${requestTotal.toLocaleString('en-IN')}`} sx={statusChipSx('#fef3c7', '#92400e')} />
                            </Stack>
                        </Stack>
                    </Box>

                    <CardContent sx={{ p: { xs: 2.5, md: 3.5 } }}>
                        <Stepper activeStep={activeStep} alternativeLabel={!isMobile} orientation={isMobile ? 'vertical' : 'horizontal'}>
                            {workflowSteps.map((label, idx) => {
                                const isLast = idx === workflowSteps.length - 1;
                                return (
                                    <Step key={label}>
                                        <StepLabel
                                            StepIconProps={isLast ? {
                                                sx: {
                                                    '&.MuiStepIcon-root': {
                                                        color: '#059669',
                                                    },
                                                },
                                            } : {}}
                                            sx={isLast ? {
                                                '& .MuiStepLabel-label': {
                                                    fontWeight: 900,
                                                    color: '#059669',
                                                    fontSize: { xs: 11, md: 13 },
                                                },
                                            } : {}}
                                        >
                                            {label}
                                        </StepLabel>
                                    </Step>
                                );
                            })}
                        </Stepper>
                    </CardContent>
                </Card>

                <Grid container spacing={3}>
                    <Grid item xs={12} lg={8.5}>
                        <Stack spacing={3}>
                            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0' }}>
                                <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                                    <SectionHeader icon={<FlightTakeoffIcon />} title="Trip Details" subtitle="Common trip information for all sets" />
                                    <Grid container spacing={2.2}>
                                        <Grid item xs={12} md={6}>
                                            <TextField
                                                fullWidth
                                                label="Trip Purpose"
                                                value={formData.tripPurpose}
                                                onChange={(e) => handleFieldChange('tripPurpose', e.target.value)}
                                                error={Boolean(errors.tripPurpose)}
                                                helperText={errors.tripPurpose || 'Explain why this travel is required.'}
                                            />
                                        </Grid>

                                        <Grid item xs={12} md={3}>
                                            <TextField
                                                fullWidth
                                                type="date"
                                                label="Trip Start Date"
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
                                                label="Trip End Date"
                                                InputLabelProps={{ shrink: true }}
                                                value={formData.endDate}
                                                onChange={(e) => handleFieldChange('endDate', e.target.value)}
                                                error={Boolean(errors.endDate)}
                                                helperText={errors.endDate || ''}
                                            />
                                        </Grid>
                                    </Grid>
                                </CardContent>
                            </Card>

                            <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0' }}>
                                <CardContent sx={{ p: { xs: 2.5, md: 3 } }}>
                                    <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2.2}>
                                        <SectionHeader icon={<ReceiptLongIcon />} title="Expense Request Sets" subtitle="Each set has one Expense Line and one Expense Request Details" noMargin />
                                        <Button variant="contained" startIcon={<AddIcon />} onClick={addLineItem} sx={{ borderRadius: 2.5, textTransform: 'none', fontWeight: 700 }}>
                                            Add Line
                                        </Button>
                                    </Stack>

                                    <Stack spacing={2}>
                                        {formData.lineItems.map((item, index) => (
                                            <Paper key={`${index}`} variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2.5 }}>
                                                <SectionHeader
                                                    icon={<ReceiptLongIcon />}
                                                    title={`${index + 1} - Expense Line`}
                                                    subtitle="Line item details"
                                                    noMargin
                                                />

                                                <Grid container spacing={1.6} alignItems="center" mt={0.3}>
                                                    <Grid item xs={12} md={3}>
                                                        <FormControl fullWidth size="small">
                                                            <InputLabel>Type</InputLabel>
                                                            <Select
                                                                label="Category"
                                                                value={item.category}
                                                                onChange={(e) => handleLineItemChange(index, 'category', e.target.value)}
                                                                error={Boolean(errors[`category_${index}`])}
                                                            >
                                                                {categoryOptions.map((cat) => (
                                                                    <MenuItem key={cat} value={cat}>{cat}</MenuItem>
                                                                ))}
                                                            </Select>
                                                            {errors[`category_${index}`] && (
                                                                <Typography variant="caption" color="error" sx={{ ml: 1.5 }}>
                                                                    {errors[`category_${index}`]}
                                                                </Typography>
                                                            )}
                                                        </FormControl>
                                                    </Grid>

                                                    <Grid item xs={12} md={3}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="Amount"
                                                            type="number"
                                                            value={item.amount}
                                                            onChange={(e) => handleLineItemChange(index, 'amount', e.target.value)}
                                                            error={Boolean(errors[`amount_${index}`])}
                                                            helperText={errors[`amount_${index}`] || ''}
                                                            InputProps={{ startAdornment: <InputAdornment position="start">Rs.</InputAdornment> }}
                                                        />
                                                    </Grid>

                                                    <Grid item xs={12} md={3}>
                                                        <FormControl fullWidth size="small">
                                                            <InputLabel>Ticket Type</InputLabel>
                                                            <Select
                                                                label="Ticket Type"
                                                                value={item.ticketType}
                                                                onChange={(e) => handleLineItemChange(index, 'ticketType', e.target.value)}
                                                                error={Boolean(errors[`type_${index}`])}
                                                            >
                                                                {ticketTypeOptions.map((type) => (
                                                                    <MenuItem key={type} value={type}>{type}</MenuItem>
                                                                ))}
                                                            </Select>
                                                            {errors[`type_${index}`] && (
                                                                <Typography variant="caption" color="error" sx={{ ml: 1.5 }}>
                                                                    {errors[`type_${index}`]}
                                                                </Typography>
                                                            )}
                                                        </FormControl>
                                                    </Grid>

                                                    <Grid item xs={12} md={3}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            type="time"
                                                            label="Departure Time"
                                                            InputLabelProps={{ shrink: true }}
                                                            value={item.ticketTime}
                                                            onChange={(e) => handleLineItemChange(index, 'ticketTime', e.target.value)}
                                                            error={Boolean(errors[`time_${index}`])}
                                                            helperText={errors[`time_${index}`] || ''}
                                                        />
                                                    </Grid>

                                                    <Grid item xs={12} md={3}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="From"
                                                            value={item.from}
                                                            onChange={(e) => handleLineItemChange(index, 'from', e.target.value)}
                                                            error={Boolean(errors[`from_${index}`])}
                                                            helperText={errors[`from_${index}`] || ''}
                                                        />
                                                    </Grid>

                                                    <Grid item xs={12} md={3}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="To"
                                                            value={item.to}
                                                            onChange={(e) => handleLineItemChange(index, 'to', e.target.value)}
                                                            error={Boolean(errors[`to_${index}`])}
                                                            helperText={errors[`to_${index}`] || ''}
                                                        />
                                                    </Grid>

                                                    <Grid item xs={12} md={6}>
                                                        <Box display="flex" justifyContent="flex-end">
                                                            <IconButton
                                                                color="error"
                                                                onClick={() => removeLineItem(index)}
                                                                disabled={formData.lineItems.length === 1}
                                                            >
                                                                <DeleteIcon />
                                                            </IconButton>
                                                        </Box>
                                                    </Grid>
                                                </Grid>

                                                <Divider sx={{ my: 2 }} />

                                                

                                                <Grid container spacing={2.2} mt={0.3}>
                                                    <Grid item xs={12} md={6}>
                                                        <FormControl fullWidth>
                                                            <InputLabel>Priority</InputLabel>
                                                            <Select
                                                                label="Priority"
                                                                value={item.reqPriority || 'Medium'}
                                                                onChange={(e) => handleLineItemChange(index, 'reqPriority', e.target.value)}
                                                            >
                                                                {priorityOptions.map((priority) => (
                                                                    <MenuItem key={priority} value={priority}>{priority}</MenuItem>
                                                                ))}
                                                            </Select>
                                                        </FormControl>
                                                    </Grid>

                                                    <Grid item xs={12} md={6}>
                                                        <TextField
                                                            fullWidth
                                                            type="date"
                                                            label="Required By"
                                                            InputLabelProps={{ shrink: true }}
                                                            value={item.reqRequiredDate || ''}
                                                            onChange={(e) => handleLineItemChange(index, 'reqRequiredDate', e.target.value)}
                                                            error={Boolean(errors[`reqDate_${index}`])}
                                                            helperText={errors[`reqDate_${index}`] || ''}
                                                        />
                                                    </Grid>

                                                    <Grid item xs={6} md={6}>
                                                        {(() => {
                                                            const existingFileName = item.ticketDetailsPath
                                                                ? String(item.ticketDetailsPath).split('/').pop()
                                                                : '';
                                                            const selectedFileName = item.ticketDetailsFile?.name || '';
                                                            const ticketHelperText = selectedFileName
                                                                ? `Selected: ${selectedFileName}`
                                                                : (existingFileName ? `Current: ${existingFileName}` : '');

                                                            return (
                                                        <TextField
                                                            fullWidth
                                                            type="file"
                                                            label="Upload Ticket Details (Optional)"
                                                            onChange={(e) => handleLineItemChange(index, 'ticketDetailsFile', e.target.files?.[0] || null)}
                                                            helperText={ticketHelperText}
                                                            InputLabelProps={{ shrink: true }}
                                                            inputProps={{ accept: '*' }}
                                                        />
                                                            );
                                                        })()}
                                                    </Grid>



                                                    <Grid item xs={12}>
                                                        <TextField
                                                            fullWidth
                                                            multiline
                                                            minRows={3}
                                                            label="Specification, If Any"
                                                            value={item.reqSpecification || ''}
                                                            onChange={(e) => handleLineItemChange(index, 'reqSpecification', e.target.value)}
                                                            placeholder="Mention agenda, expected outcome, client/plant details, or urgency rationale."
                                                        />
                                                    </Grid>
                                                </Grid>
                                            </Paper>
                                        ))}
                                    </Stack>

                                    {errors.lineItems && <ErrorText text={errors.lineItems} />}
                                </CardContent>
                            </Card>
                        </Stack>
                    </Grid>

                    <Grid item xs={12} lg={3.5}>
                        <Card elevation={0} sx={{ borderRadius: 4, border: '1px solid #e2e8f0', position: { lg: 'sticky' }, top: { lg: 24 } }}>
                            <CardContent sx={{ p: 3 }}>
                                <Typography variant="h6" sx={{ fontWeight: 900, mb: 0.5 }}>
                                    Request Summary
                                </Typography>
                                <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>
                                    Quick PR-style overview before submit.
                                </Typography>

                                <Divider sx={{ mb: 2 }} />

                                <Stack spacing={1.3}>
                                    <SummaryRow label="Category" value={lineCategories} />
                                    <SummaryRow label="Priority" value={primaryRequestDetails.priority || '-'} />
                                    <SummaryRow label="Required Date" value={formatDateDisplay(primaryRequestDetails.requiredDate)} />
                                    <SummaryRow label="Trip Purpose" value={primaryRequestDetails.tripPurpose || '-'} />
                                    <SummaryRow label="Trip Days" value={primaryRequestDetails.startDate && primaryRequestDetails.endDate ? `${formatDateDisplay(primaryRequestDetails.startDate)} to ${formatDateDisplay(primaryRequestDetails.endDate)}` : '-'} />
                                    <SummaryRow label="Estimated Total" value={`Rs.${requestTotal.toLocaleString('en-IN')}`} highlight />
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
                autoHideDuration={3000}
                onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    severity={snackbar.severity}
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    variant="filled"
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

const statusChipSx = (bg, color) => ({
    backgroundColor: bg,
    color,
    fontWeight: 800,
    letterSpacing: 0.4,
    borderRadius: '10px',
    '& .MuiChip-label': {
        px: 1.2,
        py: 0.2,
    },
});

const SectionHeader = ({ icon, title, subtitle, noMargin = false }) => (
    <Stack direction="row" spacing={1.2} alignItems="center" mb={noMargin ? 0 : 2.2}>
        <Box
            sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                background: 'linear-gradient(135deg, rgba(11,121,255,0.15) 0%, rgba(0,95,163,0.15) 100%)',
                color: '#0b79ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            {icon}
        </Box>
        <Box>
            <Typography sx={{ fontWeight: 900, fontSize: 18 }}>{title}</Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{subtitle}</Typography>
        </Box>
    </Stack>
);

const SummaryRow = ({ label, value, highlight = false }) => (
    <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography sx={{ color: 'text.secondary', fontSize: 12.5, fontWeight: 600 }}>{label}</Typography>
        <Typography sx={{ fontWeight: highlight ? 900 : 700, color: highlight ? '#0b79ff' : 'text.primary', fontSize: 13.5 }}>
            {value}
        </Typography>
    </Stack>
);

const ErrorText = ({ text }) => (
    <Typography sx={{ color: '#d32f2f', fontSize: 12, mt: 0.7, ml: 0.2 }}>{text}</Typography>
);

const AvatarBadge = ({ icon }) => (
    <Box
        sx={{
            width: 54,
            height: 54,
            borderRadius: 3,
            background: 'rgba(255,255,255,0.16)',
            border: '1px solid rgba(255,255,255,0.36)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backdropFilter: 'blur(6px)',
        }}
    >
        {icon}
    </Box>
);

export default TravelExpensesReq;