import React, { useState, useEffect, useMemo } from "react";
import {
    Box, Typography, Stack, Button, Dialog,
    Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, Paper, IconButton,
    DialogTitle, DialogContent, DialogActions,
    Chip, Tooltip, CircularProgress, Alert, Snackbar, ToggleButton, ToggleButtonGroup
} from "@mui/material";
import { Plus, Eye, Edit, Trash2, Calendar, Router, CreditCard, User, MapPin, Building2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import Grid from '@mui/material/Grid';

const RenewalPlan = () => {
    const navigate = useNavigate();
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedPlan, setSelectedPlan] = useState(null);
    const [openViewDialog, setOpenViewDialog] = useState(false);
    const [deleteSuccess, setDeleteSuccess] = useState(false);
    const [assetView, setAssetView] = useState('station'); // 'station' | 'employee'
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const [deletePlanDialogOpen, setDeletePlanDialogOpen] = useState(false);
    const [planToDelete, setPlanToDelete] = useState(null);

    useEffect(() => {
        fetchPlans();
    }, []);

    const fetchPlans = async () => {
        setLoading(true);
        try {
            const response = await api.get('/renewal-plans');
            setPlans(response.data.data || []);
        } catch (err) {
            setError("Failed to fetch renewal plans");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    // Filter plans based on the toggle
    const filteredPlans = useMemo(() => {
        if (assetView === 'station') {
            return plans.filter(p => p.asset_source === 'Asset');
        }
        return plans.filter(p => p.asset_source === 'HOAssets');
    }, [plans, assetView]);

    // Group station plans by State > Division > Station Name
    const groupedStationPlans = useMemo(() => {
        if (assetView !== 'station') return null;
        const groups = {};
        filteredPlans.forEach(plan => {
            const state = plan.state || 'Unknown State';
            const division = plan.division || 'Unknown Division';
            const station = plan.station_name || 'Unknown Station';
            if (!groups[state]) groups[state] = {};
            if (!groups[state][division]) groups[state][division] = {};
            if (!groups[state][division][station]) groups[state][division][station] = [];
            groups[state][division][station].push(plan);
        });
        return groups;
    }, [filteredPlans, assetView]);

    const handleViewDetails = (plan) => {
        setSelectedPlan(plan);
        setOpenViewDialog(true);
    };

    const handleCloseViewDialog = () => {
        setOpenViewDialog(false);
        setSelectedPlan(null);
    };

    const handleDeletePlan = (id) => {
        const plan = plans.find(p => p.id === id);
        setPlanToDelete(plan || { id });
        setDeletePlanDialogOpen(true);
    };

    const handleConfirmDeletePlan = async () => {
        if (!planToDelete) return;
        try {
            await api.delete(`/renewal-plans/${planToDelete.id}`);
            setDeleteSuccess(true);
            fetchPlans();
        } catch (err) {
            setSnackbar({ open: true, message: 'Error deleting plan', severity: 'error' });
        } finally {
            setDeletePlanDialogOpen(false);
            setPlanToDelete(null);
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return "N/A";
        return new Date(dateString).toLocaleDateString();
    };

    const actionButtons = (plan) => (
        <>
            <Tooltip title="View Details">
                <IconButton onClick={() => handleViewDetails(plan)} size="small" sx={{ color: '#0085db' }}>
                    <Eye size={18} />
                </IconButton>
            </Tooltip>
            <Tooltip title="Edit Plan">
                <IconButton onClick={() => navigate(`/inventory/renewal_plans/edit/${plan.id}`)} size="small" sx={{ color: '#5A6A85' }}>
                    <Edit size={18} />
                </IconButton>
            </Tooltip>
            <Tooltip title="Delete Plan">
                <IconButton onClick={() => handleDeletePlan(plan.id)} size="small" sx={{ color: '#ef4444' }}>
                    <Trash2 size={18} />
                </IconButton>
            </Tooltip>
        </>
    );

    const renderStationTable = () => {
        if (!groupedStationPlans || Object.keys(groupedStationPlans).length === 0) {
            return (
                <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 6, color: '#64748b' }}>
                        No station asset renewal plans found.
                    </TableCell>
                </TableRow>
            );
        }

        const rows = [];
        Object.entries(groupedStationPlans).forEach(([state, divisions]) => {
            // State header row
            rows.push(
                <TableRow key={`state-${state}`} sx={{ backgroundColor: '#e0f2fe' }}>
                    <TableCell colSpan={8} sx={{ fontWeight: 700, color: '#0369a1', fontSize: '0.85rem', py: 0.8, pl: 2 }}>
                        <Stack direction="row" alignItems="center" gap={1}>
                            <MapPin size={14} />
                            State: {state}
                        </Stack>
                    </TableCell>
                </TableRow>
            );

            Object.entries(divisions).forEach(([division, stations]) => {
                // Division sub-header row
                rows.push(
                    <TableRow key={`div-${state}-${division}`} sx={{ backgroundColor: '#f0f9ff' }}>
                        <TableCell colSpan={8} sx={{ fontWeight: 600, color: '#0284c7', fontSize: '0.82rem', py: 0.6, pl: 4 }}>
                            Division: {division}
                        </TableCell>
                    </TableRow>
                );

                Object.entries(stations).forEach(([stationName, stationPlans]) => {
                    // Station sub-header row
                    rows.push(
                        <TableRow key={`station-${state}-${division}-${stationName}`} sx={{ backgroundColor: '#f8fafc' }}>
                            <TableCell colSpan={8} sx={{ fontWeight: 600, color: '#334155', fontSize: '0.80rem', py: 0.5, pl: 6 }}>
                                📍 Station: {stationName}
                            </TableCell>
                        </TableRow>
                    );

                    stationPlans.forEach((plan, idx) => {
                        rows.push(
                            <TableRow key={plan.id} sx={{ '&:hover': { backgroundColor: '#f8fafc' }, pl: 8 }}>
                                <TableCell sx={{ pl: 8 }}>{idx + 1}</TableCell>
                                <TableCell>
                                    <Chip
                                        label={plan.category === 'wifi_router' ? 'WiFi Router' : 'SIM Card'}
                                        icon={plan.category === 'wifi_router' ? <Router size={14} /> : <CreditCard size={14} />}
                                        size="small"
                                        sx={{
                                            backgroundColor: plan.category === 'wifi_router' ? '#e0f2fe' : '#f0fdf4',
                                            color: plan.category === 'wifi_router' ? '#0369a1' : '#15803d',
                                            fontWeight: 600
                                        }}
                                    />
                                </TableCell>
                                <TableCell>
                                    <Stack direction="row" alignItems="center" gap={1}>
                                        <User size={14} color="#64748b" />
                                        <Typography variant="body2">{plan.assigned_to_name || '—'}</Typography>
                                    </Stack>
                                </TableCell>
                                <TableCell>{plan.plan_type}</TableCell>
                                <TableCell>
                                    <Typography sx={{ fontWeight: 600, color: '#0085db' }}>₹{plan.plan_amount}</Typography>
                                </TableCell>
                                <TableCell>
                                    <Stack direction="row" alignItems="center" gap={1}>
                                        <Calendar size={14} color="#64748b" />
                                        <Typography variant="body2" color="text.secondary">{formatDate(plan.expire_date)}</Typography>
                                    </Stack>
                                </TableCell>
                                <TableCell align="right">{actionButtons(plan)}</TableCell>
                            </TableRow>
                        );
                    });
                });
            });
        });

        return rows;
    };

    const renderEmployeeTable = () => {
        if (filteredPlans.length === 0) {
            return (
                <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 6, color: '#64748b' }}>
                        No employee asset renewal plans found.
                    </TableCell>
                </TableRow>
            );
        }
        return filteredPlans.map((plan, index) => (
            <TableRow key={plan.id} sx={{ '&:hover': { backgroundColor: '#f8fafc' } }}>
                <TableCell>{index + 1}</TableCell>
                <TableCell>
                    <Chip
                        label={plan.category === 'wifi_router' ? 'WiFi Router' : 'SIM Card'}
                        icon={plan.category === 'wifi_router' ? <Router size={14} /> : <CreditCard size={14} />}
                        size="small"
                        sx={{
                            backgroundColor: plan.category === 'wifi_router' ? '#e0f2fe' : '#f0fdf4',
                            color: plan.category === 'wifi_router' ? '#0369a1' : '#15803d',
                            fontWeight: 600
                        }}
                    />
                </TableCell>
                <TableCell>
                    <Stack direction="row" alignItems="center" gap={1}>
                        <User size={14} color="#64748b" />
                        <Typography variant="body2">{plan.assigned_to_name || '—'}</Typography>
                    </Stack>
                </TableCell>
                <TableCell>{plan.plan_type}</TableCell>
                <TableCell>
                    <Typography sx={{ fontWeight: 600, color: '#0085db' }}>₹{plan.plan_amount}</Typography>
                </TableCell>
                <TableCell>
                    <Stack direction="row" alignItems="center" gap={1}>
                        <Calendar size={14} color="#64748b" />
                        <Typography variant="body2" color="text.secondary">{formatDate(plan.expire_date)}</Typography>
                    </Stack>
                </TableCell>
                <TableCell align="right">{actionButtons(plan)}</TableCell>
            </TableRow>
        ));
    };

    return (
        <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: '#f8fafc' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 6 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
                    <Box sx={{ width: 120, height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                        <img src="/assets/Asset_types.svg" alt="Asset Types" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    </Box>
                    <Box>
                        <Typography variant="h4" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.2, textTransform: 'uppercase' }}>
                            RENEWAL PLANS
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#5A6A85', fontWeight: 400, mt: 0.5 }}>
                            Manage and track organizational renewal plans
                        </Typography>
                    </Box>
                </Box>
                <Stack direction="row" spacing={2.5}>
                    <Button
                        variant="contained"
                        startIcon={<Plus size={20} />}
                        onClick={() => navigate('/inventory/renewal_plans/add')}
                        sx={{
                            borderRadius: '12px', px: 3.5, py: 1.5,
                            backgroundColor: '#0085db', boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
                            '&:hover': { backgroundColor: '#006bbd', transform: 'translateY(-2px)' },
                            textTransform: 'none', fontWeight: 600, fontSize: '15px'
                        }}
                    >
                        Add New Plan
                    </Button>
                </Stack>
            </Box>

            {/* Toggle Button */}
            <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
                <ToggleButtonGroup
                    value={assetView}
                    exclusive
                    onChange={(e, val) => { if (val) setAssetView(val); }}
                    sx={{
                        backgroundColor: 'white',
                        borderRadius: '12px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                        overflow: 'hidden',
                        border: '1px solid rgba(0,133,219,0.2)',
                    }}
                >
                    <ToggleButton
                        value="station"
                        sx={{
                            px: 3, py: 1.2,
                            textTransform: 'none', fontWeight: 600, fontSize: '14px',
                            '&.Mui-selected': { backgroundColor: '#0085db', color: 'white', '&:hover': { backgroundColor: '#006bbd' } },
                            gap: 1
                        }}
                    >
                        <MapPin size={16} />
                        Station Assets
                    </ToggleButton>
                    <ToggleButton
                        value="employee"
                        sx={{
                            px: 3, py: 1.2,
                            textTransform: 'none', fontWeight: 600, fontSize: '14px',
                            '&.Mui-selected': { backgroundColor: '#0085db', color: 'white', '&:hover': { backgroundColor: '#006bbd' } },
                            gap: 1
                        }}
                    >
                        <Building2 size={16} />
                        Employee Assets
                    </ToggleButton>
                </ToggleButtonGroup>
                <Chip
                    label={`${filteredPlans.length} plan${filteredPlans.length !== 1 ? 's' : ''}`}
                    size="small"
                    sx={{ backgroundColor: '#e0f2fe', color: '#0369a1', fontWeight: 600 }}
                />
            </Box>

            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
                    <CircularProgress size={40} />
                </Box>
            ) : error ? (
                <Alert severity="error" sx={{ borderRadius: '12px' }}>{error}</Alert>
            ) : (
                <TableContainer component={Paper} sx={{ borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                    <Table>
                        <TableHead sx={{ '& .MuiTableCell-head': { backgroundColor: '#0085db', color: 'white', fontWeight: 700 } }}>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>S.No</TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Category</TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Assigned To</TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Plan Type</TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Amount</TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>Expiry Date</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {assetView === 'station' ? renderStationTable() : renderEmployeeTable()}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            <Dialog open={openViewDialog} onClose={handleCloseViewDialog} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}>
                <DialogTitle sx={{ fontWeight: 700, px: 3, pt: 3 }}>PLAN DETAILS</DialogTitle>
                <DialogContent sx={{ px: 3 }}>
                    {selectedPlan && (
                        <Grid container spacing={3} sx={{ mt: 0.5 }}>
                            <Grid item xs={12} sm={6}>
                                <Stack spacing={0.5}>
                                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Plan Name</Typography>
                                    <Typography sx={{ fontWeight: 600 }}>{selectedPlan.plan_name || '—'}</Typography>
                                </Stack>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <Stack spacing={0.5}>
                                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Category</Typography>
                                    <Typography sx={{ fontWeight: 600 }}>{selectedPlan.category === 'wifi_router' ? 'WiFi Router' : 'SIM Card'}</Typography>
                                </Stack>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <Stack spacing={0.5}>
                                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Assigned To</Typography>
                                    <Typography sx={{ fontWeight: 600 }}>{selectedPlan.assigned_to_name}</Typography>
                                </Stack>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <Stack spacing={0.5}>
                                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Source</Typography>
                                    <Chip
                                        label={selectedPlan.asset_source === 'Asset' ? 'Station Asset' : 'Employee Asset'}
                                        size="small"
                                        icon={selectedPlan.asset_source === 'Asset' ? <MapPin size={12} /> : <Building2 size={12} />}
                                        sx={{
                                            width: 'fit-content',
                                            backgroundColor: selectedPlan.asset_source === 'Asset' ? '#e0f2fe' : '#fdf4ff',
                                            color: selectedPlan.asset_source === 'Asset' ? '#0369a1' : '#7c3aed',
                                            fontWeight: 600
                                        }}
                                    />
                                </Stack>
                            </Grid>

                            {/* Station info for Asset source */}
                            {selectedPlan.asset_source === 'Asset' && (
                                <>
                                    {selectedPlan.state && (
                                        <Grid item xs={12} sm={6}>
                                            <Stack spacing={0.5}>
                                                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>State</Typography>
                                                <Typography sx={{ fontWeight: 600 }}>{selectedPlan.state}</Typography>
                                            </Stack>
                                        </Grid>
                                    )}
                                    {selectedPlan.division && (
                                        <Grid item xs={12} sm={6}>
                                            <Stack spacing={0.5}>
                                                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Division</Typography>
                                                <Typography sx={{ fontWeight: 600 }}>{selectedPlan.division}</Typography>
                                            </Stack>
                                        </Grid>
                                    )}
                                    {selectedPlan.station_name && (
                                        <Grid item xs={12} sm={6}>
                                            <Stack spacing={0.5}>
                                                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Station Name</Typography>
                                                <Typography sx={{ fontWeight: 600 }}>{selectedPlan.station_name}</Typography>
                                            </Stack>
                                        </Grid>
                                    )}
                                </>
                            )}

                            {selectedPlan.category === 'SIM' ? (
                                <>
                                    <Grid item xs={12} sm={6}>
                                        <Stack spacing={0.5}>
                                            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>SIM Name</Typography>
                                            <Typography sx={{ fontWeight: 600 }}>{selectedPlan.sim_name || 'N/A'}</Typography>
                                        </Stack>
                                    </Grid>
                                    <Grid item xs={12} sm={6}>
                                        <Stack spacing={0.5}>
                                            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Phone Number</Typography>
                                            <Typography sx={{ fontWeight: 600 }}>{selectedPlan.phone_no || 'N/A'}</Typography>
                                        </Stack>
                                    </Grid>
                                </>
                            ) : (
                                <>
                                    <Grid item xs={12} sm={6}>
                                        <Stack spacing={0.5}>
                                            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Router Name</Typography>
                                            <Typography sx={{ fontWeight: 600 }}>{selectedPlan.router_name || 'N/A'}</Typography>
                                        </Stack>
                                    </Grid>
                                </>
                            )}

                            <Grid item xs={12} sm={6}>
                                <Stack spacing={0.5}>
                                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Plan Type</Typography>
                                    <Typography sx={{ fontWeight: 600 }}>{selectedPlan.plan_type}</Typography>
                                </Stack>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <Stack spacing={0.5}>
                                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Amount</Typography>
                                    <Typography sx={{ fontWeight: 700, color: '#0085db' }}>₹{selectedPlan.plan_amount}</Typography>
                                </Stack>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <Stack spacing={0.5}>
                                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Expiry Date</Typography>
                                    <Typography sx={{ fontWeight: 600 }}>{formatDate(selectedPlan.expire_date)}</Typography>
                                </Stack>
                            </Grid>
                            {selectedPlan.plan_type === 'custom' && selectedPlan.custom_field && (
                                <Grid item xs={12} sm={6}>
                                    <Stack spacing={0.5}>
                                        <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>{selectedPlan.custom_field_label || 'Custom Field'}</Typography>
                                        <Typography sx={{ fontWeight: 600 }}>{selectedPlan.custom_field}</Typography>
                                    </Stack>
                                </Grid>
                            )}
                            <Grid item xs={12}>
                                <Stack spacing={0.5}>
                                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>Description</Typography>
                                    <Typography variant="body2">{selectedPlan.plan_description || 'No description provided.'}</Typography>
                                </Stack>
                            </Grid>
                        </Grid>
                    )}
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    <Button onClick={handleCloseViewDialog} variant="soft" sx={{ borderRadius: '12px', px: 4, backgroundColor: '#f1f5f9' }}>Close</Button>
                </DialogActions>
            </Dialog>

            <Dialog open={deletePlanDialogOpen} onClose={() => setDeletePlanDialogOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}>
                <DialogTitle sx={{ fontWeight: 700 }}>Delete Renewal Plan</DialogTitle>
                <DialogContent>
                    <Typography>
                        Are you sure you want to delete <strong>{planToDelete?.plan_name || 'this renewal plan'}</strong>?
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setDeletePlanDialogOpen(false)}>Cancel</Button>
                    <Button variant="contained" color="error" onClick={handleConfirmDeletePlan}>Delete</Button>
                </DialogActions>
            </Dialog>

            <Snackbar open={deleteSuccess} autoHideDuration={3000} onClose={() => setDeleteSuccess(false)}>
                <Alert severity="success">Plan deleted successfully!</Alert>
            </Snackbar>
        </Box>
    );
};

export default RenewalPlan;
