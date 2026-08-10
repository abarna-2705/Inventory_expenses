import { useEffect, useState, useRef } from 'react';
import {
    Box, Typography, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, Paper, CircularProgress, Alert, Chip,
    Button, Dialog, DialogTitle, DialogContent, DialogActions,
    TextField, Tooltip, IconButton, Switch, FormControlLabel,
    Autocomplete, InputAdornment, Snackbar, Collapse, Grid,
    Pagination, Select, MenuItem,
    useMediaQuery
} from '@mui/material';
import api, { authAPI } from '../services/api';
import { Search as SearchIcon, Plus, Edit2, Trash2, PackageOpen, X, ChevronDown, ChevronUp } from 'lucide-react';
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';
import React from 'react';

const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

const getImageUrl = (path) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE}${cleanPath}`;
};

const emptyForm = {
    productName: '',
    category: '',
    description: '',
    sku: '', // read-only, filled by server response after save
    mrpPrice: '',
    offerPrice: '',
    offerType: 'RUPEE',
    totalPrice: '',
    unit: '',
    minOrderQty: '1',
    isAvailable: true,
    returnPolicy: false,
    returnPolicyDays: '',
    expectedDeliveryDays: '',
    cashOnDelivery: false,
    warranty: false,
    warrantyValue: '',
    warrantyUnit: 'MONTH',
    termsAndConditions: [],
    paymentTerms: [],
};

const SupplierCatalog = () => {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [expandedId, setExpandedId] = useState(null);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const isIphoneCompact = useMediaQuery('(max-width:355px)');

    // Dialog
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editProduct, setEditProduct] = useState(null); // null = add mode
    const [form, setForm] = useState(emptyForm);
    const [newImages, setNewImages] = useState([]); // File objects
    const [newImagePreviews, setNewImagePreviews] = useState([]);
    const [existingImages, setExistingImages] = useState([]); // kept URLs
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');
    const fileInputRef = useRef(null);

    const isUltraCompact = useMediaQuery('(max-width:400px)');

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    // Categories for dropdown
    const [categories, setCategories] = useState([]);

    // Delete confirm
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    // Refill state
    const [refillTarget, setRefillTarget] = useState(null);
    const [refillUnit, setRefillUnit] = useState('');
    const [refilling, setRefilling] = useState(false);

    const isTablet = useMediaQuery('(min-width:900px) and (max-width:950px)');

    const fetchProducts = async () => {
        try {
            setLoading(true);
            const res = await authAPI.getSupplierCatalog();
            if (res.data.success) setProducts(res.data.data.products);
            else setError(res.data.message || 'Failed to load catalog');
        } catch (err) {
            setError(err.response?.data?.message || 'Error connecting to server');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProducts();
        api.get('/supplierAuth/categories').then(res => {
            if (res.data?.success) setCategories(res.data.data.supplierCategories || []);
        }).catch(() => { });
    }, []);

    // Automatic price calculation
    useEffect(() => {
        const mrp = parseFloat(form.mrpPrice) || 0;
        const offer = parseFloat(form.offerPrice) || 0;
        let calculatedTotal = mrp;

        if (form.offerType === 'PERCENTAGE') {
            calculatedTotal = mrp - (mrp * (offer / 100));
        } else {
            calculatedTotal = mrp - offer;
        }

        setForm(prev => ({ ...prev, totalPrice: Math.max(0, calculatedTotal).toFixed(2) }));
    }, [form.mrpPrice, form.offerPrice, form.offerType]);

    const openAdd = () => {
        setEditProduct(null);
        setForm(emptyForm);
        setNewImages([]);
        setNewImagePreviews([]);
        setExistingImages([]);
        setFormError('');
        setDialogOpen(true);
    };

    const openEdit = (p) => {
        setEditProduct(p);
        setForm({
            productName: p.productName || '',
            category: p.category || '',
            description: p.description || '',
            sku: p.sku || '',
            mrpPrice: p.mrpPrice || '',
            offerPrice: p.offerPrice || '',
            offerType: p.offerType || 'RUPEE',
            totalPrice: p.totalPrice || '',
            unit: p.unit || '',
            minOrderQty: p.minOrderQty || 1,
            isAvailable: p.isAvailable !== false,
            returnPolicy: !!p.returnPolicy,
            returnPolicyDays: p.returnPolicyDays || '',
            expectedDeliveryDays: p.expectedDeliveryDays || '',
            cashOnDelivery: !!p.cashOnDelivery,
            warranty: !!p.warranty,
            warrantyValue: p.warrantyValue || '',
            warrantyUnit: p.warrantyUnit || 'MONTH',
            termsAndConditions: Array.isArray(p.termsAndConditions) ? p.termsAndConditions : [],
            paymentTerms: Array.isArray(p.paymentTerms) ? p.paymentTerms : [],
        });
        setExistingImages(Array.isArray(p.images) ? p.images : []);
        setNewImages([]);
        setNewImagePreviews([]);
        setFormError('');
        setDialogOpen(true);
    };

    const closeDialog = () => {
        setDialogOpen(false);
        setNewImages([]);
        setNewImagePreviews([]);
    };

    const handleImageFiles = (files) => {
        const allowed = Array.from(files).filter(f => f.type.startsWith('image/'));
        const total = existingImages.length + newImages.length + allowed.length;
        if (total > 4) {
            setFormError('Maximum 4 images allowed');
            return;
        }
        setFormError('');
        setNewImages(prev => [...prev, ...allowed]);
        const previews = allowed.map(f => URL.createObjectURL(f));
        setNewImagePreviews(prev => [...prev, ...previews]);
    };

    const removeExistingImage = (idx) => {
        setExistingImages(prev => prev.filter((_, i) => i !== idx));
    };

    const removeNewImage = (idx) => {
        URL.revokeObjectURL(newImagePreviews[idx]);
        setNewImages(prev => prev.filter((_, i) => i !== idx));
        setNewImagePreviews(prev => prev.filter((_, i) => i !== idx));
    };

    // ── Terms and Conditions list handlers ─────────────────────────
    const addTerm = () => setForm(f => ({ ...f, termsAndConditions: [...f.termsAndConditions, ''] }));
    const updateTerm = (idx, value) => setForm(f => ({
        ...f, termsAndConditions: f.termsAndConditions.map((t, i) => (i === idx ? value : t))
    }));
    const removeTerm = (idx) => setForm(f => ({
        ...f, termsAndConditions: f.termsAndConditions.filter((_, i) => i !== idx)
    }));

    // ── Payment Terms list handlers ─────────────────────────────────
    const addPaymentTerm = () => setForm(f => ({ ...f, paymentTerms: [...f.paymentTerms, ''] }));
    const updatePaymentTerm = (idx, value) => setForm(f => ({
        ...f, paymentTerms: f.paymentTerms.map((t, i) => (i === idx ? value : t))
    }));
    const removePaymentTerm = (idx) => setForm(f => ({
        ...f, paymentTerms: f.paymentTerms.filter((_, i) => i !== idx)
    }));

    const handleSubmit = async () => {
        if (!form.productName.trim()) { setFormError('Product name is required'); return; }
        setFormError('');
        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('productName', form.productName.trim());
            fd.append('category', form.category);
            fd.append('description', form.description);
            fd.append('mrpPrice', form.mrpPrice);
            fd.append('offerPrice', form.offerPrice);
            fd.append('offerType', form.offerType);
            fd.append('totalPrice', form.totalPrice);
            fd.append('unit', form.unit);
            fd.append('minOrderQty', form.minOrderQty);
            fd.append('isAvailable', form.isAvailable);
            fd.append('returnPolicy', form.returnPolicy);
            fd.append('returnPolicyDays', form.returnPolicy ? form.returnPolicyDays : '');
            fd.append('expectedDeliveryDays', form.expectedDeliveryDays);
            fd.append('cashOnDelivery', form.cashOnDelivery);
            fd.append('warranty', form.warranty);
            fd.append('warrantyValue', form.warranty ? form.warrantyValue : '');
            fd.append('warrantyUnit', form.warranty ? form.warrantyUnit : '');
            fd.append('termsAndConditions', JSON.stringify(form.termsAndConditions.filter(t => t.trim())));
            fd.append('paymentTerms', JSON.stringify(form.paymentTerms.filter(t => t.trim())));
            // Note: sku is intentionally NOT sent — it's generated server-side
            if (editProduct) fd.append('existingImages', JSON.stringify(existingImages));
            newImages.forEach(f => fd.append('images', f));

            if (editProduct) {
                await authAPI.updateCatalogProduct(editProduct.id, fd);
            } else {
                await authAPI.addCatalogProduct(fd);
            }
            await fetchProducts();
            closeDialog();
        } catch (err) {
            setFormError(err.response?.data?.message || 'Failed to save product');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await authAPI.deleteCatalogProduct(deleteTarget.id);
            setProducts(prev => prev.filter(p => p.id !== deleteTarget.id));
            setDeleteTarget(null);
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to delete product', severity: 'error' });
        } finally {
            setDeleting(false);
        }
    };

    const openRefill = (p) => {
        setRefillTarget(p);
        setRefillUnit(p.unit || '');
    };

    const handleRefill = async () => {
        if (!refillTarget) return;
        setRefilling(true);
        try {
            await authAPI.refillCatalogProduct(refillTarget.id, refillUnit);
            setSnackbar({ open: true, message: 'Product refilled successfully', severity: 'success' });
            setRefillTarget(null);
            await fetchProducts();
        } catch (err) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Failed to refill product', severity: 'error' });
        } finally {
            setRefilling(false);
        }
    };

    const fmt = (v) => '₹ ' + Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const filtered = products.filter((p) => {
        const q = searchTerm.toLowerCase();
        const matchesSearch =
            !searchTerm ||
            p.productName?.toLowerCase().includes(q) ||
            p.sku?.toLowerCase().includes(q) ||
            p.unit?.toLowerCase().includes(q);
        const matchesCategory = !categoryFilter || p.category === categoryFilter;
        return matchesSearch && matchesCategory;
    });

    const paginatedProducts = React.useMemo(() => {
        return filtered.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [filtered, page, itemsPerPage]);

    useEffect(() => {
        setPage(1);
    }, [searchTerm, categoryFilter]);

    const categoryOptions = Array.from(
        new Set(
            (categories || [])
                .map((c) => (c?.name || '').trim())
                .filter(Boolean)
        )
    ).sort((a, b) => a.localeCompare(b));

    if (loading) return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
            <CircularProgress sx={{ color: '#0085db' }} />
        </Box>
    );

    return (
        <Box sx={{ p: 2 }}>
            <SupplierPageHeader
                title="My Product Catalog"
                subtitle="Register products with pricing — visible to buyers across the platform"
                actionButtonText="Add Product"
                onActionClick={openAdd}
                actionIcon={<Plus size={18} />}
            />

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            {/* Search */}
            <Box sx={{
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                alignItems: { xs: 'stretch', sm: 'center' },
                gap: 2,
                mb: 3
            }}>
                <div className="flex items-center gap-2 bg-white border border-[#E0E7FF] rounded-xl px-3 py-2 w-full sm:w-72 shadow-sm">
                    <SearchIcon size={16} className="text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search products..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="outline-none text-sm w-full font-['Plus_Jakarta_Sans',sans-serif] bg-transparent text-slate-700"
                    />
                </div>
                <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full sm:w-[180px] border border-[#E0E7FF] rounded-xl px-3 py-2.5 text-slate-700 bg-white outline-none font-['Plus_Jakarta_Sans',sans-serif] text-sm"
                >
                    <option value="">All Categories</option>
                    {categoryOptions.map((name) => (
                        <option key={name} value={name}>{name}</option>
                    ))}
                </select>
                <Typography variant="body2" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", textAlign: { xs: 'center', sm: 'left' } }}>
                    {filtered.length} product{filtered.length !== 1 ? 's' : ''}
                </Typography>
            </Box>

            <Paper sx={{ borderRadius: 3, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
                <TableContainer>
                    <Table sx={{ minWidth: { lg: 800 } }}>  {/* ← lg only */}
                        <TableHead sx={{
                            background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                            '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
                        }}>
                            <TableRow>
                                {/* # — always */}
                                <TableCell sx={{ py: 2, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>#</TableCell>

                                {/* Product Name — always */}
                                <TableCell sx={{ py: 2, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Product Name</TableCell>

                                {/* Category — always */}
                                <TableCell sx={{ py: 2, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Category</TableCell>

                                {/* SKU — desktop only */}
                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, py: 2 }}>SKU</TableCell>

                                {/* MRP Price — tablet+ */}
                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, py: 2 }}>MRP Price</TableCell>

                                {/* Offer Price — tablet+ */}
                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, py: 2 }}>Offer Price</TableCell>

                                {/* Unit — desktop only */}
                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, py: 2 }}>Unit</TableCell>

                                {/* Images — desktop only */}
                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, py: 2, minWidth: 140 }}>Images</TableCell>

                                {/* Status — tablet+ */}
                                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, py: 2, minWidth: 120 }}>Status</TableCell>

                                {/* Unit Price — always */}
                                {!isIphoneCompact && (
                                    <TableCell sx={{ py: 2, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Unit Price</TableCell>
                                )}

                                {/* Actions — desktop only */}
                                <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, py: 2 }}>Actions</TableCell>

                                {/* Expand toggle — mobile & tablet */}
                                <TableCell sx={{ display: { xs: 'table-cell', lg: 'none' }, width: 40 }} />
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {filtered.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={12} align="center" sx={{ py: 6 }}>
                                        <PackageOpen size={48} strokeWidth={1} className="text-slate-300 mx-auto mb-2" />
                                        <Typography variant="body1" color="text.secondary" sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                            No products yet. Click "Add Product" to get started.
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            ) : paginatedProducts.map((p, idx) => {
                                const imgs = Array.isArray(p.images) ? p.images : [];
                                const isExpanded = expandedId === p.id;

                                return (
                                    <React.Fragment key={p.id}>
                                        <TableRow hover sx={{ '&:hover': { backgroundColor: '#f8faff' } }}>

                                            {/* # — always */}
                                            <TableCell sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                {(page - 1) * itemsPerPage + idx + 1}
                                            </TableCell>

                                            {/* Product Name — always */}
                                            <TableCell sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", minWidth: { xs: 150, md: 150 } }}>
                                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#1e293b', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                        {p.productName}
                                                    </Typography>
                                                    {p.description && (
                                                        <Typography variant="caption" sx={{
                                                            color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.4,
                                                            display: { xs: 'none', md: '-webkit-box' },
                                                            WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                                                        }}>
                                                            {p.description}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            </TableCell>

                                            {/* Category — always */}
                                            <TableCell sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                {p.category || '—'}
                                            </TableCell>

                                            {/* SKU — desktop only */}
                                            <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {p.sku || '—'}
                                            </TableCell>

                                            {/* MRP Price — tablet+ */}
                                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, color: '#94a3b8', textDecoration: 'line-through', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {p.mrpPrice ? fmt(p.mrpPrice) : '—'}
                                            </TableCell>

                                            {/* Offer Price — tablet+ */}
                                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, fontWeight: 600, color: '#10b981', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {p.offerPrice ? (p.offerType === 'PERCENTAGE' ? `${p.offerPrice}%` : fmt(p.offerPrice)) : '—'}
                                            </TableCell>

                                            {/* Unit — desktop only */}
                                            <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {p.unit || '—'}
                                            </TableCell>

                                            {/* Images — desktop only */}
                                            <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' }, minWidth: 140, overflow: 'hidden' }}>
                                                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'nowrap', maxWidth: '100%', overflow: 'hidden' }}>
                                                    {imgs.length === 0 ? (
                                                        <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>No images</Typography>
                                                    ) : imgs.slice(0, 3).map((img, i) => (
                                                        <Box key={i} component="img" src={getImageUrl(img)} alt=""
                                                            sx={{ width: 30, height: 30, borderRadius: 1, objectFit: 'cover', border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}
                                                        />
                                                    ))}
                                                    {imgs.length > 3 && (
                                                        <Box sx={{ width: 30, height: 30, borderRadius: 1, bgcolor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>+{imgs.length - 3}</Typography>
                                                        </Box>
                                                    )}
                                                </Box>
                                            </TableCell>

                                            {/* Status — tablet+ */}
                                            <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' }, minWidth: 120, whiteSpace: 'nowrap' }}>
                                                <Chip
                                                    label={p.isAvailable ? 'Available' : 'Out of Stock'} size="small"
                                                    sx={{
                                                        backgroundColor: p.isAvailable ? '#10b98115' : '#ef444415',
                                                        color: p.isAvailable ? '#10b981' : '#ef4444',
                                                        fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif",
                                                        border: `1px solid ${p.isAvailable ? '#10b981' : '#ef4444'}30`
                                                    }}
                                                />
                                            </TableCell>

                                            {/* Unit Price — always */}
                                            {!isIphoneCompact && (
                                            <TableCell sx={{ fontWeight: 700, color: '#10b981', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                {p.totalPrice ? fmt(p.totalPrice) : '—'}
                                            </TableCell>
                                            )}

                                            {/* Actions — desktop only */}
                                            <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }}>
                                                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                                                    {!p.isAvailable && (
                                                        <Button size="small" variant="contained" color="success" onClick={() => openRefill(p)}
                                                            sx={{ textTransform: 'none', py: 0.5, px: 1.5, fontSize: '11px', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", bgcolor: '#10b981', '&:hover': { bgcolor: '#059669' } }}>
                                                            Refill
                                                        </Button>
                                                    )}
                                                    <Tooltip title="Edit">
                                                        <IconButton size="small" onClick={() => openEdit(p)} sx={{ color: '#0085db' }}>
                                                            <Edit2 size={16} />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Delete">
                                                        <IconButton size="small" onClick={() => setDeleteTarget(p)} sx={{ color: '#ef4444' }}>
                                                            <Trash2 size={16} />
                                                        </IconButton>
                                                    </Tooltip>
                                                </Box>
                                            </TableCell>

                                            {/* Expand toggle — mobile & tablet */}
                                            <TableCell sx={{ display: { xs: 'table-cell', lg: 'none' } }}>
                                                <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : p.id)}>
                                                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                                </IconButton>
                                            </TableCell>

                                        </TableRow>

                                        {/* Expanded row — mobile & tablet */}
                                        <TableRow sx={{ display: { xs: 'table-row', lg: 'none' } }}>
                                            <TableCell colSpan={12} sx={{ p: 0, borderBottom: 'none' }}>
                                                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                    <Box sx={{ p: 2, backgroundColor: '#f9fbff' }}>
                                                        <Grid container spacing={2}>

                                                            {isIphoneCompact && (
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Unit Price</Typography>
                                                                    <Typography variant="body2" sx={{ fontWeight: 700, color: '#10b981', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{p.totalPrice ? fmt(p.totalPrice) : '—'}</Typography>
                                                                </Grid>
                                                            )}

                                                            {/* MRP Price — mobile only (tablet shows in main row) */}
                                                            <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>MRP Price</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700, textDecoration: 'line-through', color: '#94a3b8' }}>{p.mrpPrice ? fmt(p.mrpPrice) : '—'}</Typography>
                                                            </Grid>

                                                            {/* Offer — mobile only (tablet shows in main row) */}
                                                            <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Offer</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700, color: '#10b981' }}>
                                                                    {p.offerPrice ? (p.offerType === 'PERCENTAGE' ? `${p.offerPrice}%` : fmt(p.offerPrice)) : '—'}
                                                                </Typography>
                                                            </Grid>

                                                            {/* Status — mobile only (tablet shows in main row) */}
                                                            <Grid item xs={6} sx={{ display: { sm: 'none' } }}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Status</Typography>
                                                                <Chip label={p.isAvailable ? 'Available' : 'Out of Stock'} size="small"
                                                                    sx={{ backgroundColor: p.isAvailable ? '#10b98115' : '#ef444415', color: p.isAvailable ? '#10b981' : '#ef4444', fontWeight: 700, borderRadius: '6px', fontSize: '0.65rem' }}
                                                                />
                                                            </Grid>

                                                            {/* SKU — both mobile & tablet */}
                                                            <Grid item xs={6} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>SKU</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{p.sku || '—'}</Typography>
                                                            </Grid>

                                                            {/* Unit — both mobile & tablet */}
                                                            <Grid item xs={6} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Unit</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{p.unit || '—'}</Typography>
                                                            </Grid>

                                                            {/* Return Policy / Delivery / COD — both mobile & tablet */}
                                                            <Grid item xs={6} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Return Policy</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                    {p.returnPolicy ? `${p.returnPolicyDays || '—'} days` : 'Not applicable'}
                                                                </Typography>
                                                            </Grid>
                                                            <Grid item xs={6} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Delivery</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                    {p.expectedDeliveryDays ? `${p.expectedDeliveryDays} days` : '—'}
                                                                </Typography>
                                                            </Grid>
                                                            <Grid item xs={6} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Cash on Delivery</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{p.cashOnDelivery ? 'Yes' : 'No'}</Typography>
                                                            </Grid>
                                                            <Grid item xs={6} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Warranty</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                    {p.warranty ? `${p.warrantyValue || '—'} ${(p.warrantyUnit || '').toLowerCase()}${p.warrantyValue > 1 ? 's' : ''}` : 'Not applicable'}
                                                                </Typography>
                                                            </Grid>

                                                            {/* Images — both mobile & tablet */}
                                                            <Grid item xs={12} sm={4}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>Images</Typography>
                                                                <Box sx={{ display: 'flex', gap: 0.5 }}>
                                                                    {imgs.length === 0 ? (
                                                                        <Typography variant="caption" sx={{ color: '#94a3b8' }}>No images</Typography>
                                                                    ) : imgs.map((img, i) => (
                                                                        <Box key={i} component="img" src={getImageUrl(img)} alt=""
                                                                            sx={{ width: 44, height: 44, borderRadius: 1.5, objectFit: 'cover', border: '1px solid #e2e8f0', bgcolor: '#fff' }}
                                                                        />
                                                                    ))}
                                                                </Box>
                                                            </Grid>

                                                            {/* Actions — both mobile & tablet */}
                                                            <Grid item xs={12}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>Actions</Typography>
                                                                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                                                    {!p.isAvailable && (
                                                                        <Button size="small" variant="contained" color="success" onClick={() => openRefill(p)} sx={{ fontSize: '10px', py: 0.5, bgcolor: '#10b981', '&:hover': { bgcolor: '#059669' } }}>Refill</Button>
                                                                    )}
                                                                    <Button size="small" variant="outlined" startIcon={<Edit2 size={12} />} onClick={() => openEdit(p)} sx={{ fontSize: '10px', py: 0.5 }}>Edit</Button>
                                                                    <Button size="small" variant="outlined" color="error" startIcon={<Trash2 size={12} />} onClick={() => setDeleteTarget(p)} sx={{ fontSize: '10px', py: 0.5 }}>Delete</Button>
                                                                </Box>
                                                            </Grid>

                                                        </Grid>
                                                    </Box>
                                                </Collapse>
                                            </TableCell>
                                        </TableRow>

                                    </React.Fragment>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
                <Box sx={{
                    p: 2,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    bgcolor: 'white',
                    border: '1px solid #EAEFF4',
                    borderTop: 'none',
                    borderRadius: '0 0 12px 12px'
                }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 600 }}>Rows per page:</Typography>
                        <Select
                            value={itemsPerPage}
                            onChange={(e) => { setItemsPerPage(e.target.value); setPage(1); }}
                            variant="outlined"
                            size="small"
                            sx={{ borderRadius: '8px', minWidth: '70px', fontWeight: 600 }}
                        >
                            {[5, 10, 50, 100].map(val => <MenuItem key={val} value={val}>{val}</MenuItem>)}
                        </Select>
                    </Box>
                    <Pagination
                        count={Math.ceil(filtered.length / itemsPerPage)}
                        page={page}
                        onChange={(e, v) => setPage(v)}
                        color="primary"
                        shape="rounded"
                        sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                    />
                </Box>
            </Paper>

            {/* Add / Edit Dialog */}
            <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="sm" fullWidth
                PaperProps={{ sx: { borderRadius: 3, fontFamily: "'Plus Jakarta Sans', sans-serif" } }}>
                <DialogTitle sx={{
                    fontWeight: 700, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", borderBottom: '1px solid #f1f5f9', pb: 1.5
                }}>
                    {editProduct ? 'Edit Product' : 'Add New Product'}
                </DialogTitle>
                <DialogContent sx={{ pt: 2.5 }}>
                    {formError && <Alert severity="error" sx={{ mb: 2, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{formError}</Alert>}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <TextField label="Product Name *" value={form.productName}
                            onChange={e => setForm(f => ({ ...f, productName: e.target.value }))}
                            fullWidth size="small" InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }}
                            InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }} />
                        <Autocomplete
                            options={categories}
                            getOptionLabel={opt => opt.name || ''}
                            groupBy={opt => opt.description || 'Other'}
                            value={categories.find(c => c.name === form.category) || null}
                            onChange={(_, val) => setForm(f => ({ ...f, category: val ? val.name : '' }))}
                            size="small"
                            renderInput={params => (
                                <TextField {...params} label="Category Type"
                                    placeholder="Search & select a category"
                                    InputProps={{ ...params.InputProps, sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }}
                                    InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }}
                                />
                            )}
                            ListboxProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14 } }}
                            slotProps={{ paper: { sx: { borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' } } }}
                        />
                        <TextField label="Description" value={form.description}
                            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                            fullWidth size="small" multiline rows={4}
                            InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }}
                            InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }} />
                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={6}>
                                {editProduct ? (
                                    <TextField label="SKU (auto-generated)" value={form.sku} disabled fullWidth size="small"
                                        InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }}
                                        InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }} />
                                ) : (
                                    <Box sx={{
                                        height: 40, display: 'flex', alignItems: 'center', px: 1.75, borderRadius: 1,
                                        bgcolor: '#f1f5f9', border: '1px solid #e2e8f0', boxSizing: 'border-box'
                                    }}>
                                        <Typography variant="body2" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14 }}>
                                            SKU auto-generated on save
                                        </Typography>
                                    </Box>
                                )}
                            </Grid>
                            <Grid item xs={12} sm={6}>
                                <TextField label="Unit (e.g. piece, box)" value={form.unit}
                                    onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                                    fullWidth size="small" InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }}
                                    InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, } }} />
                            </Grid>
                        </Grid>
                        <Box sx={{ display: 'flex', flexDirection: isUltraCompact ? 'column' : 'row', gap: 2, alignItems: 'flex-start' }}>
                            <TextField
                                label="MRP Price"
                                type="number"
                                value={form.mrpPrice}
                                onChange={e => setForm(f => ({ ...f, mrpPrice: e.target.value }))}
                                sx={{ flex: 1, width: isUltraCompact ? '100%' : 'auto' }}
                                size="small"
                                InputProps={{
                                    endAdornment: <InputAdornment position="end">₹</InputAdornment>,
                                    sx: {
                                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        fontSize: isUltraCompact ? 12 : 14,
                                    }
                                }}
                                InputLabelProps={{
                                    sx: {
                                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        fontSize: isUltraCompact ? 12 : 14,
                                    }
                                }}
                                helperText="Maximum retail price"
                                FormHelperTextProps={{ sx: { fontSize: isUltraCompact ? 10 : 12 } }}
                            />

                            <TextField
                                label={`Offer Price (${form.offerType === 'PERCENTAGE' ? '%' : '₹'})`}
                                type="number"
                                value={form.offerPrice}
                                onChange={e => setForm(f => ({ ...f, offerPrice: e.target.value }))}
                                sx={{ flex: 1.4, width: isUltraCompact ? '100%' : 'auto' }}
                                size="small"
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <Box sx={{
                                                display: 'flex',
                                                bgcolor: '#f1f5f9',
                                                borderRadius: 1.5,
                                                p: 0.25,
                                                mr: -0.5
                                            }}>
                                                {['RUPEE', 'PERCENTAGE'].map((type) => (
                                                    <Button
                                                        key={type}
                                                        size="small"
                                                        onClick={() => setForm(f => ({ ...f, offerType: type }))}
                                                        sx={{
                                                            minWidth: isUltraCompact ? 22 : 32,
                                                            px: 0,
                                                            py: 0.25,
                                                            height: isUltraCompact ? 18 : 24,
                                                            borderRadius: 1,
                                                            textTransform: 'none',
                                                            fontSize: isUltraCompact ? 10 : 12,
                                                            fontWeight: 700,
                                                            bgcolor: form.offerType === type ? '#0085db' : 'transparent',
                                                            color: form.offerType === type ? '#fff' : '#64748b',
                                                            '&:hover': {
                                                                bgcolor: form.offerType === type ? '#63b4ff' : 'rgba(0,0,0,0.05)'
                                                            }
                                                        }}
                                                    >
                                                        {type === 'RUPEE' ? '₹' : '%'}
                                                    </Button>
                                                ))}
                                            </Box>
                                        </InputAdornment>
                                    ),
                                    sx: {
                                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        fontSize: isUltraCompact ? 12 : 14,
                                    }
                                }}
                                InputLabelProps={{
                                    sx: {
                                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        fontSize: isUltraCompact ? 12 : 14,
                                    }
                                }}
                                helperText="Discount value"
                                FormHelperTextProps={{ sx: { fontSize: isUltraCompact ? 10 : 12 } }}
                            />
                        </Box>

                        <TextField label="Total Price (₹) - Calculated" value={form.totalPrice}
                            fullWidth size="small" disabled
                            InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700, color: '#10b981' } }}
                            InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                            variant="filled" />

                        {/* Return Policy & Expected Delivery */}
                        <Box sx={{ display: 'flex', flexDirection: isUltraCompact ? 'column' : 'row', gap: 2, alignItems: 'flex-start' }}>
                            <Box sx={{ flex: 1, width: isUltraCompact ? '100%' : 'auto' }}>
                                <FormControlLabel
                                    control={<Switch checked={form.returnPolicy}
                                        onChange={e => setForm(f => ({ ...f, returnPolicy: e.target.checked, returnPolicyDays: e.target.checked ? f.returnPolicyDays : '' }))}
                                        sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: '#0085db' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: '#0085db' } }} />}
                                    label={<Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14 }}>Return Policy</Typography>}
                                />
                                {form.returnPolicy && (
                                    <TextField
                                        label="Return window"
                                        type="number"
                                        value={form.returnPolicyDays}
                                        onChange={e => setForm(f => ({ ...f, returnPolicyDays: e.target.value }))}
                                        fullWidth size="small" sx={{ mt: 1 }}
                                        InputProps={{
                                            endAdornment: <InputAdornment position="end">days</InputAdornment>,
                                            sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14 }
                                        }}
                                        InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14 } }}
                                    />
                                )}
                            </Box>
                            <TextField
                                label="Expected Delivery"
                                type="number"
                                value={form.expectedDeliveryDays}
                                onChange={e => setForm(f => ({ ...f, expectedDeliveryDays: e.target.value }))}
                                sx={{ flex: 1, width: isUltraCompact ? '100%' : 'auto' }}
                                size="small"
                                InputProps={{
                                    endAdornment: <InputAdornment position="end">days</InputAdornment>,
                                    sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14 }
                                }}
                                InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14 } }}
                                helperText="No. of days to deliver"
                                FormHelperTextProps={{ sx: { fontSize: isUltraCompact ? 10 : 12 } }}
                            />
                        </Box>

                        <FormControlLabel
                            control={<Switch checked={form.cashOnDelivery} onChange={e => setForm(f => ({ ...f, cashOnDelivery: e.target.checked }))}
                                sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: '#0085db' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: '#0085db' } }} />}
                            label={<Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14 }}>Cash on Delivery Available</Typography>}
                        />

                        {/* Warranty */}
                        <Box>
                            <FormControlLabel
                                control={<Switch checked={form.warranty}
                                    onChange={e => setForm(f => ({ ...f, warranty: e.target.checked, warrantyValue: e.target.checked ? f.warrantyValue : '' }))}
                                    sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: '#0085db' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: '#0085db' } }} />}
                                label={<Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14 }}>Warranty</Typography>}
                            />
                            {form.warranty && (
                                <TextField
                                    label="Warranty Period"
                                    type="number"
                                    value={form.warrantyValue}
                                    onChange={e => setForm(f => ({ ...f, warrantyValue: e.target.value }))}
                                    fullWidth size="small" sx={{ mt: 1 }}
                                    InputProps={{
                                        endAdornment: (
                                            <InputAdornment position="end">
                                                <Select
                                                    value={form.warrantyUnit}
                                                    onChange={e => setForm(f => ({ ...f, warrantyUnit: e.target.value }))}
                                                    variant="standard"
                                                    disableUnderline
                                                    sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14, fontWeight: 600 }}
                                                >
                                                    <MenuItem value="DAY">Days</MenuItem>
                                                    <MenuItem value="MONTH">Month</MenuItem>
                                                    <MenuItem value="YEAR">Years</MenuItem>
                                                </Select>
                                            </InputAdornment>
                                        ),
                                        sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14 }
                                    }}
                                    InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14 } }}
                                />
                            )}
                        </Box>

                        {/* Terms and Conditions */}
                        <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700, mb: 1, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", borderBottom: '1px solid #e2e8f0', pb: 0.5 }}>
                                Terms and Conditions
                            </Typography>
                            {form.termsAndConditions.map((term, idx) => (
                                <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                    <Typography variant="body2" sx={{ minWidth: 20, color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{idx + 1}.</Typography>
                                    <TextField
                                        variant="standard"
                                        fullWidth
                                        value={term}
                                        onChange={e => updateTerm(idx, e.target.value)}
                                        placeholder="Enter term"
                                        InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14 } }}
                                    />
                                    <IconButton size="small" onClick={() => removeTerm(idx)} sx={{ color: '#ef4444' }}>
                                        <X size={16} />
                                    </IconButton>
                                </Box>
                            ))}
                            <Button size="small" startIcon={<Plus size={14} />} onClick={addTerm}
                                sx={{ textTransform: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#0085db', fontWeight: 600 }}>
                                Add New Term
                            </Button>
                        </Box>

                        {/* Payment Terms */}
                        <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700, mb: 1, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", borderBottom: '1px solid #e2e8f0', pb: 0.5 }}>
                                Payment Terms
                            </Typography>
                            {form.paymentTerms.map((term, idx) => (
                                <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                    <Typography variant="body2" sx={{ minWidth: 20, color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{idx + 1}.</Typography>
                                    <TextField
                                        variant="standard"
                                        fullWidth
                                        value={term}
                                        onChange={e => updatePaymentTerm(idx, e.target.value)}
                                        placeholder="Enter payment term"
                                        InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? 12 : 14 } }}
                                    />
                                    <IconButton size="small" onClick={() => removePaymentTerm(idx)} sx={{ color: '#ef4444' }}>
                                        <X size={16} />
                                    </IconButton>
                                </Box>
                            ))}
                            <Button size="small" startIcon={<Plus size={14} />} onClick={addPaymentTerm}
                                sx={{ textTransform: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#0085db', fontWeight: 600 }}>
                                Add New Payment Term
                            </Button>
                        </Box>

                        {/* Images */}
                        <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600, mb: 1, color: '#374151', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                Product Images (max 4)
                            </Typography>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                                {/* Existing images */}
                                {existingImages.map((img, i) => (
                                    <Box key={'ex-' + i} sx={{ position: 'relative', width: 72, height: 72 }}>
                                        <Box component="img" src={getImageUrl(img)} alt=""
                                            sx={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }} />
                                        <IconButton size="small" onClick={() => removeExistingImage(i)}
                                            sx={{
                                                position: 'absolute', top: -6, right: -6, bgcolor: '#ef4444', color: '#fff', width: 20, height: 20,
                                                '&:hover': { bgcolor: '#dc2626' }
                                            }}>
                                            <X size={12} />
                                        </IconButton>
                                    </Box>
                                ))}
                                {/* New image previews */}
                                {newImagePreviews.map((src, i) => (
                                    <Box key={'new-' + i} sx={{ position: 'relative', width: 72, height: 72 }}>
                                        <Box component="img" src={src} alt=""
                                            sx={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 1.5, border: '1px solid #e2e8f0' }} />
                                        <IconButton size="small" onClick={() => removeNewImage(i)}
                                            sx={{
                                                position: 'absolute', top: -6, right: -6, bgcolor: '#ef4444', color: '#fff', width: 20, height: 20,
                                                '&:hover': { bgcolor: '#dc2626' }
                                            }}>
                                            <X size={12} />
                                        </IconButton>
                                    </Box>
                                ))}
                                {/* Upload button */}
                                {(existingImages.length + newImages.length) < 4 && (
                                    <Box onClick={() => fileInputRef.current?.click()}
                                        sx={{
                                            width: 72, height: 72, border: '2px dashed #cbd5e1', borderRadius: 1.5,
                                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                            cursor: 'pointer', color: '#94a3b8', '&:hover': { borderColor: '#0085db', color: '#0085db' }
                                        }}>
                                        <Plus size={20} />
                                        <Typography variant="caption" sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 10 }}>Add</Typography>
                                    </Box>
                                )}
                            </Box>
                            <input ref={fileInputRef} type="file" accept="image/*" multiple hidden
                                onChange={e => { handleImageFiles(e.target.files); e.target.value = ''; }} />
                        </Box>

                        <FormControlLabel
                            control={<Switch checked={form.isAvailable} onChange={e => setForm(f => ({ ...f, isAvailable: e.target.checked }))}
                                sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: '#0085db' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: '#0085db' } }} />}
                            label={<Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14 }}>Available for purchase</Typography>}
                        />
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5, borderTop: '1px solid #f1f5f9', pt: 1.5 }}>
                    <Button onClick={closeDialog} disabled={submitting}
                        sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', color: '#64748b' }}>
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit} disabled={submitting} variant="contained"
                        sx={{
                            fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', bgcolor: '#0085db',
                            '&:hover': { bgcolor: '#63b4ff' }, borderRadius: 2, px: 3
                        }}>
                        {submitting ? <CircularProgress size={18} sx={{ color: '#fff' }} /> : (editProduct ? 'Update' : 'Add Product')}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Delete Confirm Dialog */}
            <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth
                PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#1e293b' }}>Delete Product</DialogTitle>
                <DialogContent>
                    <Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        Are you sure you want to remove <strong>{deleteTarget?.productName}</strong> from your catalog? This cannot be undone.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setDeleteTarget(null)} disabled={deleting}
                        sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', color: '#64748b' }}>Cancel</Button>
                    <Button onClick={handleDelete} disabled={deleting} variant="contained"
                        sx={{
                            fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', bgcolor: '#ef4444',
                            '&:hover': { bgcolor: '#dc2626' }, borderRadius: 2
                        }}>
                        {deleting ? <CircularProgress size={18} sx={{ color: '#fff' }} /> : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Refill Dialog */}
            <Dialog open={!!refillTarget} onClose={() => setRefillTarget(null)} maxWidth="xs" fullWidth
                PaperProps={{ sx: { borderRadius: 3, fontFamily: "'Plus Jakarta Sans', sans-serif" } }}>
                <DialogTitle sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#1e293b', pb: 1 }}>
                    Refill Product
                </DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ mb: 2, color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        Refill inventory for <strong>{refillTarget?.productName}</strong>. Specify the new available unit/quantity description.
                    </Typography>
                    <TextField
                        autoFocus
                        label="Unit (e.g. 50 pieces, 100 boxes)"
                        fullWidth
                        size="small"
                        value={refillUnit}
                        onChange={(e) => setRefillUnit(e.target.value)}
                        InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14 } }}
                        InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14 } }}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setRefillTarget(null)} disabled={refilling}
                        sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', color: '#64748b' }}>
                        Cancel
                    </Button>
                    <Button onClick={handleRefill} disabled={refilling} variant="contained"
                        sx={{
                            fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', bgcolor: '#10b981',
                            '&:hover': { bgcolor: '#059669' }, borderRadius: 2
                        }}>
                        {refilling ? <CircularProgress size={18} sx={{ color: '#fff' }} /> : 'Refill'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Snackbar */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default SupplierCatalog;
