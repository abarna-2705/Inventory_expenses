import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, PointElement, LineElement, Tooltip as ChartTooltip, Legend } from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
	Alert,
	Avatar,
	Box,
	Button,
	Card,
	CardContent,
	Chip,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	FormControl,
	Grid,
	IconButton,
	InputAdornment,
	InputLabel,
	LinearProgress,
	List,
	ListItem,
	ListItemAvatar,
	ListItemText,
	MenuItem,
	Paper,
	Select,
	Stack,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TablePagination,
	TableRow,
	TextField,
	Tooltip,
	Typography,
} from '@mui/material';
import {
	Add as AddIcon,
	Delete as DeleteIcon,
	Edit as EditIcon,
	Inventory as InventoryIcon,
	LocationOn as LocationOnIcon,
	Search as SearchIcon,
	TrendingUp as TrendingUpIcon,
	Warning as WarningIcon,
} from '@mui/icons-material';
import {
	addItem,
	clearError,
	deleteItem,
	fetchCategories,
	fetchInventory,
	fetchInventoryAnalytics,
	fetchUnits,
	updateItem,
} from '../store/slices/inventorySlice';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, PointElement, LineElement, ChartTooltip, Legend);

const chartPalette = [
	'#2563eb',
	'#9333ea',
	'#f97316',
	'#10b981',
	'#dc2626',
	'#0ea5e9',
	'#6366f1',
	'#14b8a6',
	'#d946ef',
	'#f59e0b',
];

const initialFormState = {
	name: '',
	itemCode: '',
	categoryId: '',
	description: '',
	unitId: '',
	unitPrice: '',
	reorderLevel: '',
	currentStock: '',
	minimumStock: '',
	location: '',
};

const parseNumericField = (value) => {
	if (value === '' || value === null || value === undefined) {
		return 0;
	}
	const parsed = parseFloat(value);
	return Number.isNaN(parsed) ? 0 : parsed;
};

const getStockStatus = (currentStock, reorderLevel) => {
	const current = parseFloat(currentStock) || 0;
	const reorder = parseFloat(reorderLevel) || 0;

	if (current === 0) {
		return { label: 'Out of Stock', color: 'error' };
	}

	if (current <= reorder) {
		return { label: 'Low Stock', color: 'warning' };
	}

	return { label: 'In Stock', color: 'success' };
};

const formatCurrency = (value) =>
	new Intl.NumberFormat('en-IN', {
		style: 'currency',
		currency: 'INR',
		maximumFractionDigits: 0,
	}).format(Number(value || 0));

const formatNumber = (value) =>
	new Intl.NumberFormat('en-IN', {
		maximumFractionDigits: 0,
	}).format(Number(value || 0));

const formatPercent = (value) => {
	const numeric = Number(value);
	if (Number.isNaN(numeric)) {
		return '—';
	}
	return `${(numeric * 100).toFixed(1)}%`;
};

const InventoryManagement = () => {
	const dispatch = useDispatch();
	const {
		items,
		loading,
		pagination,
		categories: categoryOptions,
		units: unitOptions,
		error,
		analytics,
		analyticsLoading,
		analyticsError,
	} = useSelector((state) => state.inventory);

	const [page, setPage] = useState(0);
	const [rowsPerPage, setRowsPerPage] = useState(10);
	const [searchTerm, setSearchTerm] = useState('');
	const [categoryFilter, setCategoryFilter] = useState('');
	const [statusFilter, setStatusFilter] = useState('');
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingItem, setEditingItem] = useState(null);
	const [formData, setFormData] = useState(initialFormState);
	const [formError, setFormError] = useState(null);
	const [deleteItemDialogOpen, setDeleteItemDialogOpen] = useState(false);
	const [itemToDelete, setItemToDelete] = useState(null);

	useEffect(() => {
		dispatch(fetchCategories());
		dispatch(fetchUnits());
		dispatch(fetchInventoryAnalytics());
	}, [dispatch]);

	useEffect(() => () => dispatch(clearError()), [dispatch]);

	useEffect(() => {
		const query = {
			page: page + 1,
			limit: rowsPerPage,
		};

		const trimmedSearch = searchTerm.trim();
		if (trimmedSearch) {
			query.search = trimmedSearch;
		}

		if (categoryFilter) {
			query.categoryId = Number(categoryFilter);
		}

		if (statusFilter === 'low-stock') {
			query.lowStock = true;
		}

		dispatch(fetchInventory(query));
	}, [dispatch, page, rowsPerPage, searchTerm, categoryFilter, statusFilter]);

	const inventoryItems = useMemo(() => (Array.isArray(items) ? items : []), [items]);
	const categories = useMemo(
		() => (Array.isArray(categoryOptions) ? categoryOptions : []),
		[categoryOptions],
	);
	const units = useMemo(
		() => (Array.isArray(unitOptions) ? unitOptions : []),
		[unitOptions],
	);

	const requiresReferenceData = categories.length === 0 || units.length === 0;

	const overview = analytics?.overview || null;
	const highlightCards = analytics?.highlights || [];
	const categoryBreakdownRaw = analytics?.categoryBreakdown;
	const locationBreakdownRaw = analytics?.locationBreakdown;
	const movementTrendsRaw = analytics?.movement?.trends;
	const categoryBreakdown = useMemo(
		() => (Array.isArray(categoryBreakdownRaw) ? categoryBreakdownRaw : []),
		[categoryBreakdownRaw],
	);
	const locationBreakdown = useMemo(
		() => (Array.isArray(locationBreakdownRaw) ? locationBreakdownRaw : []),
		[locationBreakdownRaw],
	);
	const movementTrends = useMemo(
		() => (Array.isArray(movementTrendsRaw) ? movementTrendsRaw : []),
		[movementTrendsRaw],
	);
	const velocity = analytics?.movement?.velocity || null;
	const topItemsByValue = analytics?.financials?.topItemsByValue || [];
	const criticalStock = analytics?.financials?.criticalStock || [];

	const categoryChartData = useMemo(() => {
		if (!categoryBreakdown.length) {
			return null;
		}

		const labels = categoryBreakdown.map((category) => category.name || 'Uncategorized');
		const values = categoryBreakdown.map((category) => Number(category.inventoryValue || 0));

		return {
			data: {
				labels,
				datasets: [
					{
						label: 'Inventory value (₹)',
						data: values,
						backgroundColor: labels.map((_, index) => chartPalette[index % chartPalette.length]),
						borderWidth: 1,
					}
				],
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				plugins: {
					legend: { position: 'bottom' },
					tooltip: {
						callbacks: {
							label: (context) => `${context.label}: ${formatCurrency(context.raw)}`,
						},
					},
				},
			},
		};
	}, [categoryBreakdown]);

	const locationChartData = useMemo(() => {
		if (!locationBreakdown.length) {
			return null;
		}

		const labels = locationBreakdown.map((location) => location.location || 'Unassigned');
		const values = locationBreakdown.map((location) => Number(location.inventoryValue || 0));

		return {
			data: {
				labels,
				datasets: [
					{
						label: 'Inventory value (₹)',
						data: values,
						backgroundColor: labels.map((_, index) => chartPalette[index % chartPalette.length]),
						borderRadius: 0,
					}
				],
			},
			options: {
				indexAxis: 'y',
				responsive: true,
				maintainAspectRatio: false,
				plugins: {
					legend: { display: false },
					tooltip: {
						callbacks: {
							label: (context) => `${context.label}: ${formatCurrency(context.parsed.x || 0)}`,
						},
					},
				},
				scales: {
					x: {
						ticks: {
							callback: (value) => formatCurrency(value),
						},
						grid: { display: false },
					},
					y: {
						grid: { display: false },
					},
				},
			},
		};
	}, [locationBreakdown]);

	const movementChartData = useMemo(() => {
		if (!movementTrends.length) {
			return null;
		}

		const labels = movementTrends.map((row) => row.month);
		return {
			data: {
				labels,
				datasets: [
					{
						label: 'Inbound',
						data: movementTrends.map((row) => Number(row.inbound || 0)),
						borderColor: '#2563eb',
						backgroundColor: 'rgba(37,99,235,0.15)',
						tension: 0.35,
						fill: true,
					},
					{
						label: 'Outbound',
						data: movementTrends.map((row) => Number(row.outbound || 0)),
						borderColor: '#dc2626',
						backgroundColor: 'rgba(220,38,38,0.15)',
						tension: 0.35,
						fill: true,
					},
				],
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				interaction: {
					mode: 'index',
					intersect: false,
				},
				scales: {
					y: {
						beginAtZero: true,
						ticks: {
							callback: (value) => formatNumber(value),
						},
						grid: { color: 'rgba(148, 163, 184, 0.2)' },
					},
					x: {
						grid: { display: false },
					},
				},
				plugins: {
					legend: { position: 'bottom' },
				},
			},
		};
	}, [movementTrends]);

	const metricCards = useMemo(() => {
		if (!overview) {
			return [];
		}

		return [
			{
				label: 'Inventory Value',
				value: formatCurrency(overview.totalValue),
				caption: 'On-hand valuation',
				icon: <TrendingUpIcon fontSize="small" />,
			},
			{
				label: 'Units Available',
				value: formatNumber(overview.totalUnits),
				caption: 'All active SKUs',
				icon: <InventoryIcon fontSize="small" />,
			},
			{
				label: 'Active SKUs',
				value: formatNumber(overview.totalSkus),
				caption: 'Tracked products',
				icon: <InventoryIcon fontSize="small" />,
			},
			{
				label: 'Turnover (30d)',
				value: formatPercent(overview.turnoverRate),
				caption: 'Outbound vs stock',
				icon: <TrendingUpIcon fontSize="small" />,
			},
		];
	}, [overview]);

	const handleChangePage = useCallback((event, newPage) => {
		setPage(newPage);
	}, []);

	const handleChangeRowsPerPage = useCallback((event) => {
		setRowsPerPage(parseInt(event.target.value, 10));
		setPage(0);
	}, []);

	const handleSearchChange = useCallback((event) => {
		setSearchTerm(event.target.value);
		setPage(0);
	}, []);

	const handleOpenDialog = useCallback((item = null) => {
		if (item) {
			setEditingItem(item);
			setFormData({
				name: item.name || '',
				itemCode: item.itemCode || '',
				categoryId: item.categoryId
					? String(item.categoryId)
					: item.category?.id
						? String(item.category.id)
						: '',
				description: item.description || '',
				unitId: item.unitId
					? String(item.unitId)
					: item.unit?.id
						? String(item.unit.id)
						: '',
				unitPrice:
					item.unitPrice !== undefined && item.unitPrice !== null
						? String(item.unitPrice)
						: '',
				reorderLevel:
					item.reorderLevel !== undefined && item.reorderLevel !== null
						? String(item.reorderLevel)
						: '',
				currentStock:
					item.currentStock !== undefined && item.currentStock !== null
						? String(item.currentStock)
						: '',
				minimumStock:
					item.minimumStock !== undefined && item.minimumStock !== null
						? String(item.minimumStock)
						: '',
				location: item.location || '',
			});
		} else {
			setEditingItem(null);
			setFormData(initialFormState);
		}
		setFormError(null);
		setDialogOpen(true);
	}, []);

	const handleCloseDialog = useCallback(() => {
		setDialogOpen(false);
		setEditingItem(null);
		setFormError(null);
		setFormData(initialFormState);
	}, []);

	const handleSubmit = useCallback(async () => {
		setFormError(null);

		if (!formData.name.trim() || !formData.itemCode.trim() || !formData.categoryId || !formData.unitId) {
			setFormError('Name, Item Code, Category, and Unit are required.');
			return;
		}

		const payload = {
			name: formData.name.trim(),
			itemCode: formData.itemCode.trim(),
			categoryId: Number(formData.categoryId),
			unitId: Number(formData.unitId),
			description: formData.description.trim(),
			unitPrice: parseNumericField(formData.unitPrice),
			reorderLevel: parseNumericField(formData.reorderLevel),
			currentStock: parseNumericField(formData.currentStock),
			minimumStock: parseNumericField(formData.minimumStock),
			location: formData.location.trim(),
		};

		try {
			if (editingItem) {
				await dispatch(updateItem({ id: editingItem.id, data: payload })).unwrap();
			} else {
				await dispatch(addItem(payload)).unwrap();
			}
			handleCloseDialog();
		} catch (submissionError) {
			setFormError(
				typeof submissionError === 'string'
					? submissionError
					: 'Failed to save item. Please try again.',
			);
		}
	}, [dispatch, editingItem, formData, handleCloseDialog]);

	const handleDelete = useCallback(
		(id) => {
			const item = inventoryItems.find((i) => i.id === id);
			setItemToDelete(item || { id });
			setDeleteItemDialogOpen(true);
		},
		[inventoryItems],
	);

	const handleConfirmDeleteItem = useCallback(() => {
		if (itemToDelete) {
			dispatch(deleteItem(itemToDelete.id));
		}
		setDeleteItemDialogOpen(false);
		setItemToDelete(null);
	}, [dispatch, itemToDelete]);

	const handleCancelDeleteItem = useCallback(() => {
		setDeleteItemDialogOpen(false);
		setItemToDelete(null);
	}, []);

	const highlightValue = useCallback((highlight) => {
		const lowerLabel = (highlight.label || '').toLowerCase();
		if (lowerLabel.includes('coverage')) {
			const numeric = Number(highlight.value);
			if (Number.isNaN(numeric) || numeric <= 0) {
				return '—';
			}
			return `${formatNumber(Math.round(numeric))} days`;
		}

		if (typeof highlight.value === 'number') {
			return formatNumber(highlight.value);
		}

		return highlight.value || '—';
	}, []);

	const avgOutbound = velocity ? Math.round(Number(velocity.avgDailyOutbound || 0)) : 0;

	return (
		<Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pb: 4, backgroundColor: 'transparent' }}>
			<Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2, justifyContent: 'space-between', alignItems: { md: 'center' } }}>
				<Box sx={{ maxWidth: 640 }}>
					<Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
						Inventory Performance
					</Typography>
					<Typography variant="body2" sx={{ color: 'text.secondary' }}>
						Track stock health, surface at-risk items, and monitor movement velocity across the network.
					</Typography>
					{overview ? (
						<Stack direction="row" spacing={1.5} sx={{ mt: 1.5, flexWrap: 'wrap' }}>
							<Chip
								icon={<WarningIcon />}
								label={`${formatNumber(overview.lowStock)} low-stock alerts`}
								variant="outlined"
							/>
							<Chip
								icon={<LocationOnIcon />}
								label={`${formatNumber(overview.overstock)} overstocked bins`}
								variant="outlined"
							/>
						</Stack>
					) : null}
				</Box>
				<Stack spacing={1.5} sx={{ minWidth: { md: 260 } }}>
					{analyticsLoading && !overview ? <LinearProgress /> : null}
					{highlightCards.map((highlight) => (
						<Paper
							elevation={0}
							key={highlight.label}
							className="mesh-surface"
							sx={{
								p: 1.5,
								borderRadius: '4px',
								border: '1px solid rgba(255, 255, 255, 0.4)',
								backgroundColor: 'transparent',
							}}
						>
							<Typography variant="caption" sx={{ color: 'text.secondary' }}>
								{highlight.label}
							</Typography>
							<Typography variant="h6">{highlightValue(highlight)}</Typography>
							{typeof highlight.extra === 'number' ? (
								<Typography variant="body2" sx={{ color: 'text.secondary' }}>
									{formatCurrency(highlight.extra)}
								</Typography>
							) : null}
						</Paper>
					))}
				</Stack>
			</Box>

			{(error || analyticsError) && (
				<Stack spacing={1}>
					{error ? (
						<Alert severity="error" onClose={() => dispatch(clearError())}>
							{error}
						</Alert>
					) : null}
					{analyticsError ? <Alert severity="warning">{analyticsError}</Alert> : null}
				</Stack>
			)}

			<Grid container spacing={3}>
				{metricCards.map((card) => (
					<Grid item xs={12} sm={6} lg={3} key={card.label}>
						<Card
							className="mesh-surface"
							sx={{
								borderRadius: '24px',
								border: '1px solid rgba(255, 255, 255, 0.4)',
								boxShadow: 'none',
								backgroundColor: 'transparent',
							}}
						>
							<CardContent>
								<Stack direction="row" spacing={2} alignItems="center">
									<Avatar sx={{ bgcolor: 'action.hover', color: 'primary.main', width: 36, height: 36 }}>
										{card.icon}
									</Avatar>
									<Box>
										<Typography variant="body2" sx={{ color: 'text.secondary', letterSpacing: 0.6 }}>
											{card.label}
										</Typography>
										<Typography variant="h5">{card.value}</Typography>
										<Typography variant="caption" sx={{ color: 'text.secondary' }}>
											{card.caption}
										</Typography>
									</Box>
								</Stack>
							</CardContent>
						</Card>
					</Grid>
				))}
			</Grid>

			<Grid container spacing={3}>
				<Grid item xs={12} lg={6}>
					<Paper
						elevation={0}
						sx={{
							p: { xs: 2, md: 2.5 },
							borderRadius: '4px',
							backgroundColor: 'background.paper',
							border: '1px solid',
							borderColor: 'divider',
							boxShadow: 'none',
						}}
					>
						<Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
							<Typography variant="h6">Category Distribution</Typography>
							<Chip label={`${categoryBreakdown.length} categories`} size="small" />
						</Stack>
						{analyticsLoading ? <LinearProgress sx={{ mb: 2 }} /> : null}
						{categoryChartData ? (
							<Box sx={{ height: 260, mb: 2 }}>
								<Doughnut data={categoryChartData.data} options={categoryChartData.options} />
							</Box>
						) : null}
						<Table size="small">
							<TableHead sx={{
								background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
								'& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
							}}>
								<TableRow>
									<TableCell>Category</TableCell>
									<TableCell align="right">SKUs</TableCell>
									<TableCell align="right">Units</TableCell>
									<TableCell align="right">Value</TableCell>
									<TableCell align="right">Share</TableCell>
								</TableRow>
							</TableHead>
							<TableBody>
								{categoryBreakdown.map((category) => (
									<TableRow key={category.id ?? category.name ?? 'uncategorized'}>
										<TableCell>{category.name || 'Uncategorized'}</TableCell>
										<TableCell align="right">{formatNumber(category.itemCount)}</TableCell>
										<TableCell align="right">{formatNumber(category.totalUnits)}</TableCell>
										<TableCell align="right">{formatCurrency(category.inventoryValue)}</TableCell>
										<TableCell align="right">{formatPercent(category.valueShare)}</TableCell>
									</TableRow>
								))}
								{categoryBreakdown.length === 0 ? (
									<TableRow>
										<TableCell colSpan={5} align="center">
											No category analytics yet.
										</TableCell>
									</TableRow>
								) : null}
							</TableBody>
						</Table>
					</Paper>
				</Grid>

				<Grid item xs={12} lg={6}>
					<Paper
						elevation={0}
						sx={{
							p: { xs: 2, md: 2.5 },
							borderRadius: '4px',
							backgroundColor: 'background.paper',
							border: '1px solid',
							borderColor: 'divider',
							boxShadow: 'none',
						}}
					>
						<Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
							<Typography variant="h6">Location Footprint</Typography>
							<Chip label={`${locationBreakdown.length} locations`} size="small" />
						</Stack>
						{analyticsLoading ? <LinearProgress sx={{ mb: 2 }} /> : null}
						{locationChartData ? (
							<Box sx={{ height: 280, mb: 2 }}>
								<Bar data={locationChartData.data} options={locationChartData.options} />
							</Box>
						) : null}
						<List dense>
							{locationBreakdown.map((location) => (
								<ListItem key={location.location || 'unassigned'} sx={{ px: 0 }}>
									<ListItemAvatar>
										<Avatar sx={{ bgcolor: 'rgba(31,111,235,0.08)', color: 'primary.main' }}>
											<LocationOnIcon fontSize="small" />
										</Avatar>
									</ListItemAvatar>
									<ListItemText
										primary={location.location || 'Unassigned'}
										secondary={`${formatNumber(location.itemCount)} SKUs | ${formatCurrency(location.inventoryValue)}`}
									/>
									<Typography variant="body2" sx={{ color: 'text.secondary' }}>
										{formatPercent(location.valueShare)}
									</Typography>
								</ListItem>
							))}
							{locationBreakdown.length === 0 ? (
								<Typography variant="body2" sx={{ color: 'text.secondary' }}>
									No location level analytics yet.
								</Typography>
							) : null}
						</List>
					</Paper>
				</Grid>
			</Grid>

			<Grid container spacing={3}>
				<Grid item xs={12} lg={6}>
					<Paper
						elevation={0}
						sx={{
							p: { xs: 2, md: 2.5 },
							borderRadius: '4px',
							backgroundColor: 'background.paper',
							border: '1px solid',
							borderColor: 'divider',
							boxShadow: 'none',
							height: '100%',
						}}
					>
						<Typography variant="h6" sx={{ mb: 2 }}>
							Top Valued Items
						</Typography>
						<List dense>
							{topItemsByValue.map((item) => (
								<ListItem key={item.id} sx={{ px: 0 }}>
									<ListItemAvatar>
										<Avatar sx={{ bgcolor: 'rgba(79,70,229,0.12)', color: 'secondary.main' }}>
											<InventoryIcon fontSize="small" />
										</Avatar>
									</ListItemAvatar>
									<ListItemText
										primary={item.name}
										secondary={`${item.category?.name || 'Uncategorized'} | ${item.location || 'Unassigned'}`}
									/>
									<Box textAlign="right">
										<Typography variant="body2" sx={{ fontWeight: 600 }}>
											{formatCurrency(item.inventoryValue)}
										</Typography>
										<Typography variant="caption" sx={{ color: 'text.secondary' }}>
											{`${formatNumber(item.currentStock)} units @ ${formatCurrency(item.unitPrice)}`}
										</Typography>
									</Box>
								</ListItem>
							))}
							{topItemsByValue.length === 0 ? (
								<Typography variant="body2" sx={{ color: 'text.secondary' }}>
									No inventory value insights yet.
								</Typography>
							) : null}
						</List>
					</Paper>
				</Grid>

				<Grid item xs={12} lg={6}>
					<Paper
						elevation={0}
						sx={{
							p: { xs: 2, md: 2.5 },
							borderRadius: '4px',
							backgroundColor: 'background.paper',
							border: '1px solid',
							borderColor: 'divider',
							boxShadow: 'none',
							height: '100%',
						}}
					>
						<Typography variant="h6" sx={{ mb: 2 }}>
							Critical Stock Watchlist
						</Typography>
						<List dense>
							{criticalStock.map((item) => (
								<ListItem key={item.id} sx={{ px: 0 }}>
									<ListItemAvatar>
										<Avatar sx={{ bgcolor: 'rgba(251,191,36,0.22)', color: 'warning.main' }}>
											<WarningIcon fontSize="small" />
										</Avatar>
									</ListItemAvatar>
									<ListItemText
										primary={item.name}
										secondary={`${item.category?.name || 'Uncategorized'} - Reorder at ${formatNumber(
											item.reorderLevel,
										)} ${item.unit?.abbreviation || ''}`}
									/>
									<Chip label={`${formatNumber(item.currentStock)} in stock`} size="small" color="warning" />
								</ListItem>
							))}
							{criticalStock.length === 0 ? (
								<Typography variant="body2" sx={{ color: 'text.secondary' }}>
									Stock levels look healthy right now.
								</Typography>
							) : null}
						</List>
					</Paper>
				</Grid>
			</Grid>

			<Paper
				elevation={0}
				sx={{
					p: { xs: 2, md: 2.5 },
					borderRadius: '4px',
					backgroundColor: 'background.paper',
					border: '1px solid',
					borderColor: 'divider',
					boxShadow: 'none',
				}}
			>
				<Stack
					direction={{ xs: 'column', md: 'row' }}
					spacing={2}
					justifyContent="space-between"
					alignItems={{ md: 'center' }}
					sx={{ mb: 2 }}
				>
					<Typography variant="h6">Movement Trends (6 months)</Typography>
					{velocity ? (
						<Stack direction="row" spacing={2} alignItems="center">
							<Chip label={`Avg daily outbound: ${formatNumber(avgOutbound)}`} size="small" />
							<Chip label={`Window: ${velocity.windowDays} days`} size="small" variant="outlined" />
						</Stack>
					) : null}
				</Stack>
				<Table size="small">
					<TableHead sx={{
						background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
						'& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
					}}>
						<TableRow>
							<TableCell>Month</TableCell>
							<TableCell align="right">Inbound</TableCell>
							<TableCell align="right">Outbound</TableCell>
							<TableCell align="right">Net</TableCell>
						</TableRow>
					</TableHead>
					<TableBody>
						{movementTrends.map((row) => (
							<TableRow key={row.month}>
								<TableCell>{row.month}</TableCell>
								<TableCell align="right">{formatNumber(row.inbound)}</TableCell>
								<TableCell align="right">{formatNumber(row.outbound)}</TableCell>
								<TableCell align="right" sx={{ color: row.net >= 0 ? 'success.main' : 'error.main' }}>
									{formatNumber(row.net)}
								</TableCell>
							</TableRow>
						))}
						{movementTrends.length === 0 ? (
							<TableRow>
								<TableCell colSpan={4} align="center">
									{movementChartData ? (
										<Box sx={{ height: 320, mb: 3 }}>
											<Line data={movementChartData.data} options={movementChartData.options} />
										</Box>
									) : null}
									No movement history captured yet.
								</TableCell>
							</TableRow>
						) : null}
					</TableBody>
				</Table>
			</Paper>

			<Paper
				elevation={0}
				sx={{
					p: { xs: 2, md: 2.5 },
					borderRadius: '4px',
					backgroundColor: 'background.paper',
					border: '1px solid',
					borderColor: 'divider',
					boxShadow: 'none',
				}}
			>
				<Grid container spacing={2.5} alignItems="center">
					<Grid item xs={12} md={4}>
						<TextField
							fullWidth
							placeholder="Search inventory..."
							value={searchTerm}
							onChange={handleSearchChange}
							sx={{ backgroundColor: '#F5F9FF', '& .MuiOutlinedInput-root': { borderRadius: '4px' } }}
							InputProps={{
								startAdornment: (
									<InputAdornment position="start">
										<SearchIcon />
									</InputAdornment>
								),
							}}
						/>
					</Grid>
					<Grid item xs={12} md={3}>
						<FormControl fullWidth sx={{ '& .MuiOutlinedInput-root': { borderRadius: '4px' } }}>
							<InputLabel>Category</InputLabel>
							<Select
								value={categoryFilter}
								label="Category"
								onChange={(event) => {
									setCategoryFilter(event.target.value);
									setPage(0);
								}}
							>
								<MenuItem value="">All Categories</MenuItem>
								{categories.map((category) => (
									<MenuItem key={category.id} value={String(category.id)}>
										{category.name}
									</MenuItem>
								))}
							</Select>
						</FormControl>
					</Grid>
					<Grid item xs={12} md={3}>
						<FormControl fullWidth sx={{ '& .MuiOutlinedInput-root': { borderRadius: '4px' } }}>
							<InputLabel>Stock Status</InputLabel>
							<Select
								value={statusFilter}
								label="Stock Status"
								onChange={(event) => {
									setStatusFilter(event.target.value);
									setPage(0);
								}}
							>
								<MenuItem value="">All Status</MenuItem>
								<MenuItem value="low-stock">Low Stock</MenuItem>
							</Select>
						</FormControl>
					</Grid>
					<Grid item xs={12} md={2}>
						<Button
							fullWidth
							variant="contained"
							startIcon={<AddIcon />}
							onClick={() => handleOpenDialog()}
							disabled={requiresReferenceData}
						>
							Add Item
						</Button>
					</Grid>
				</Grid>
			</Paper>

			{requiresReferenceData ? (
				<Alert severity="info">
					Add at least one category and unit before creating new inventory items.
				</Alert>
			) : null}

			<TableContainer
				component={Paper}
				elevation={0}
				sx={{
					borderRadius: '4px',
					overflow: 'hidden',
					border: '1px solid',
					borderColor: 'divider',
					boxShadow: 'none',
				}}
			>
				<Table>
					<TableHead sx={{
						background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
						'& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
					}}>
						<TableRow>
							<TableCell>Item Code</TableCell>
							<TableCell>Name</TableCell>
							<TableCell>Category</TableCell>
							<TableCell>Current Stock</TableCell>
							<TableCell>Unit Price</TableCell>
							<TableCell>Status</TableCell>
							<TableCell>Location</TableCell>
							<TableCell align="right">Actions</TableCell>
						</TableRow>
					</TableHead>
					<TableBody>
						{inventoryItems.map((item) => {
							const status = getStockStatus(item.currentStock, item.reorderLevel);
							const currentStockValue = parseFloat(item.currentStock);
							const displayStock = Number.isNaN(currentStockValue) ? 0 : currentStockValue;
							const unitLabel = item.unit?.abbreviation || item.unit?.name || '';

							return (
								<TableRow key={item.id}>
									<TableCell>{item.itemCode}</TableCell>
									<TableCell>{item.name}</TableCell>
									<TableCell>{item.category?.name || '—'}</TableCell>
									<TableCell>{`${formatNumber(displayStock)} ${unitLabel}`.trim()}</TableCell>
									<TableCell>{formatCurrency(item.unitPrice)}</TableCell>
									<TableCell>
										<Chip label={status.label} color={status.color} size="small" />
									</TableCell>
									<TableCell>{item.location || '—'}</TableCell>
									<TableCell align="right">
										<Tooltip title="Edit">
											<IconButton size="small" onClick={() => handleOpenDialog(item)} color="primary">
												<EditIcon />
											</IconButton>
										</Tooltip>
										<Tooltip title="Delete">
											<IconButton size="small" onClick={() => handleDelete(item.id)} color="error">
												<DeleteIcon />
											</IconButton>
										</Tooltip>
									</TableCell>
								</TableRow>
							);
						})}
						{loading && inventoryItems.length === 0 ? (
							<TableRow>
								<TableCell colSpan={8} align="center">
									Loading inventory...
								</TableCell>
							</TableRow>
						) : null}
						{!loading && inventoryItems.length === 0 ? (
							<TableRow>
								<TableCell colSpan={8} align="center">
									No inventory items found.
								</TableCell>
							</TableRow>
						) : null}
					</TableBody>
				</Table>
				<TablePagination
					rowsPerPageOptions={[5, 10, 25]}
					component="div"
					count={pagination?.totalItems ?? inventoryItems.length}
					rowsPerPage={rowsPerPage}
					page={page}
					onPageChange={handleChangePage}
					onRowsPerPageChange={handleChangeRowsPerPage}
				/>
			</TableContainer>

			<Dialog
				open={dialogOpen}
				onClose={handleCloseDialog}
				maxWidth="md"
				fullWidth
				PaperProps={{
					className: 'mesh-surface',
					sx: { backgroundColor: 'transparent', borderRadius: '16px' }
				}}
			>
				<DialogTitle>{editingItem ? 'Edit Item' : 'Add New Item'}</DialogTitle>
				<DialogContent>
					<Grid container spacing={2} sx={{ mt: 1 }}>
						{formError ? (
							<Grid item xs={12}>
								<Alert severity="error">{formError}</Alert>
							</Grid>
						) : null}
						<Grid item xs={12} md={6}>
							<TextField
								fullWidth
								label="Item Name"
								value={formData.name}
								onChange={(event) => setFormData((prev) => ({ ...prev, name: event.target.value }))}
								required
							/>
						</Grid>
						<Grid item xs={12} md={6}>
							<TextField
								fullWidth
								label="Item Code"
								value={formData.itemCode}
								onChange={(event) => setFormData((prev) => ({ ...prev, itemCode: event.target.value }))}
								required
							/>
						</Grid>
						<Grid item xs={12} md={6}>
							<FormControl fullWidth required>
								<InputLabel>Category</InputLabel>
								<Select
									value={formData.categoryId}
									label="Category"
									onChange={(event) => setFormData((prev) => ({ ...prev, categoryId: event.target.value }))}
								>
									<MenuItem value="" disabled>
										{categories.length === 0 ? 'No categories available' : 'Select category'}
									</MenuItem>
									{categories.map((category) => (
										<MenuItem key={category.id} value={String(category.id)}>
											{category.name}
										</MenuItem>
									))}
								</Select>
							</FormControl>
						</Grid>
						<Grid item xs={12} md={6}>
							<FormControl fullWidth required>
								<InputLabel>Unit</InputLabel>
								<Select
									value={formData.unitId}
									label="Unit"
									onChange={(event) => setFormData((prev) => ({ ...prev, unitId: event.target.value }))}
								>
									<MenuItem value="" disabled>
										{units.length === 0 ? 'No units available' : 'Select unit'}
									</MenuItem>
									{units.map((unit) => (
										<MenuItem key={unit.id} value={String(unit.id)}>
											{unit.abbreviation ? `${unit.name} (${unit.abbreviation})` : unit.name}
										</MenuItem>
									))}
								</Select>
							</FormControl>
						</Grid>
						<Grid item xs={12}>
							<TextField
								fullWidth
								label="Description"
								value={formData.description}
								onChange={(event) => setFormData((prev) => ({ ...prev, description: event.target.value }))}
								multiline
								rows={3}
							/>
						</Grid>
						<Grid item xs={12} md={4}>
							<TextField
								fullWidth
								label="Unit Price"
								type="number"
								value={formData.unitPrice}
								onChange={(event) => setFormData((prev) => ({ ...prev, unitPrice: event.target.value }))}
								InputProps={{
									startAdornment: <InputAdornment position="start">₹</InputAdornment>,
								}}
							/>
						</Grid>
						<Grid item xs={12} md={4}>
							<TextField
								fullWidth
								label="Current Stock"
								type="number"
								value={formData.currentStock}
								onChange={(event) => setFormData((prev) => ({ ...prev, currentStock: event.target.value }))}
							/>
						</Grid>
						<Grid item xs={12} md={4}>
							<TextField
								fullWidth
								label="Reorder Level"
								type="number"
								value={formData.reorderLevel}
								onChange={(event) => setFormData((prev) => ({ ...prev, reorderLevel: event.target.value }))}
							/>
						</Grid>
						<Grid item xs={12} md={4}>
							<TextField
								fullWidth
								label="Minimum Stock"
								type="number"
								value={formData.minimumStock}
								onChange={(event) => setFormData((prev) => ({ ...prev, minimumStock: event.target.value }))}
							/>
						</Grid>
						<Grid item xs={12}>
							<TextField
								fullWidth
								label="Location"
								value={formData.location}
								onChange={(event) => setFormData((prev) => ({ ...prev, location: event.target.value }))}
							/>
						</Grid>
					</Grid>
				</DialogContent>
				<DialogActions>
					<Button onClick={handleCloseDialog}>Cancel</Button>
					<Button onClick={handleSubmit} variant="contained" disabled={loading}>
						{editingItem ? 'Update' : 'Add'} Item
					</Button>
				</DialogActions>
			</Dialog>

			<Dialog
				open={deleteItemDialogOpen}
				onClose={handleCancelDeleteItem}
				maxWidth="xs"
				fullWidth
				PaperProps={{ sx: { borderRadius: '16px' } }}
			>
				<DialogTitle sx={{ fontWeight: 700 }}>Delete Item</DialogTitle>
				<DialogContent>
					<Typography>
						Are you sure you want to delete <strong>"{itemToDelete?.name || 'this item'}"</strong>? This action cannot be undone.
					</Typography>
				</DialogContent>
				<DialogActions sx={{ p: 2 }}>
					<Button onClick={handleCancelDeleteItem}>Cancel</Button>
					<Button variant="contained" color="error" onClick={handleConfirmDeleteItem}>
						Delete
					</Button>
				</DialogActions>
			</Dialog>
			
		</Box>
	);
};

export default React.memo(InventoryManagement);
