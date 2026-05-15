import { useEffect, useState, useRef } from 'react';
import {
    Box, Typography, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, Paper, CircularProgress, Alert, Chip,
    Button, Dialog, DialogTitle, DialogContent, DialogActions,
    TextField, Tooltip, IconButton, Switch, FormControlLabel,
    Autocomplete, InputAdornment, Snackbar, Collapse, Grid,
    Pagination, Select, MenuItem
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
    sku: '',
    mrpPrice: '',
    offerPrice: '',
    offerType: 'RUPEE',
    totalPrice: '',
    unit: '',
    minOrderQty: '1',
    isAvailable: true,
};

const SupplierCatalog = () => {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [expandedId, setExpandedId] = useState(null);
    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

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

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    // Categories for dropdown
    const [categories, setCategories] = useState([]);

    // Delete confirm
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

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
        }).catch(() => {});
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

    const handleSubmit = async () => {
        if (!form.productName.trim()) { setFormError('Product name is required'); return; }
        setFormError('');
        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('productName', form.productName.trim());
            fd.append('category', form.category);
            fd.append('description', form.description);
            fd.append('sku', form.sku);
            fd.append('mrpPrice', form.mrpPrice);
            fd.append('offerPrice', form.offerPrice);
            fd.append('offerType', form.offerType);
            fd.append('totalPrice', form.totalPrice);
            fd.append('unit', form.unit);
            fd.append('minOrderQty', form.minOrderQty);
            fd.append('isAvailable', form.isAvailable);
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

    const fmt = (v) => '₹ ' + Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const filtered = products.filter(p =>
        !searchTerm ||
        p.productName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.unit?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const paginatedProducts = React.useMemo(() => {
        return filtered.slice((page - 1) * itemsPerPage, page * itemsPerPage);
    }, [filtered, page, itemsPerPage]);

    useEffect(() => {
        setPage(1);
    }, [searchTerm]);

    if (loading) return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
            <CircularProgress sx={{ color: '#0085db' }} />
        </Box>
    );

    return (
        <Box sx={{ p: 2}}>
            <SupplierPageHeader
                title="My Product Catalog"
                subtitle="Register products with pricing — visible to buyers across the platform"
                actionButtonText="Add Product"
                onActionClick={openAdd}
                actionIcon={<Plus size={18} />}
            />

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            {/* Search */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                <div className="flex items-center gap-2 bg-white border border-[#E0E7FF] rounded-xl px-3 py-2 w-72 shadow-sm">
                    <SearchIcon size={16} className="text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search products..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="outline-none text-sm w-full font-['Plus_Jakarta_Sans',sans-serif] bg-transparent text-slate-700"
                    />
                </div>
                <Typography variant="body2" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    {filtered.length} product{filtered.length !== 1 ? 's' : ''}
                </Typography>
            </Box>

            <Paper sx={{ borderRadius: 3, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
                <TableContainer>
                    <Table>
                        <TableHead sx={{
                            background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
                            '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
                        }}>
                            <TableRow>
                                <TableCell sx={{ py: 2, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>#</TableCell>
                                <TableCell sx={{ py: 2, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Product Name</TableCell>
                                <TableCell sx={{ py: 2, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Category</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2 }}>SKU</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2 }}>MRP Price</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2 }}>Offer Price</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2 }}>Unit</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2 }}>Images</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2 }}>Status</TableCell>
                                <TableCell sx={{ py: 2, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Unit Price</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2 }}>Actions</TableCell>
                                <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: 40 }}></TableCell>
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
                                return (
                                    <React.Fragment key={p.id}>
                                        <TableRow hover sx={{ '&:hover': { backgroundColor: '#f8faff' } }}>
                                            <TableCell sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                {(page - 1) * itemsPerPage + idx + 1}
                                            </TableCell>
                                            <TableCell sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", minWidth: { xs: 150, md: 200 } }}>
                                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#1e293b', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                        {p.productName}
                                                    </Typography>
                                                    {p.description && (
                                                        <Typography variant="caption" sx={{ 
                                                            color: '#64748b', 
                                                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                                                            lineHeight: 1.4,
                                                            display: { xs: 'none', md: '-webkit-box' },
                                                            WebkitLineClamp: 3,
                                                            WebkitBoxOrient: 'vertical',
                                                            overflow: 'hidden'
                                                        }}>
                                                            {p.description}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            </TableCell>
                                            <TableCell sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{p.category || '—'}</TableCell>
                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{p.sku || '—'}</TableCell>
                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: '#94a3b8', textDecoration: 'line-through', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{p.mrpPrice ? fmt(p.mrpPrice) : '—'}</TableCell>
                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 600, color: '#10b981', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {p.offerPrice ? (p.offerType === 'PERCENTAGE' ? `${p.offerPrice}%` : fmt(p.offerPrice)) : '—'}
                                            </TableCell>
                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{p.unit || '—'}</TableCell>
                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                <Box sx={{ display: 'flex', gap: 0.5 }}>
                                                    {imgs.length === 0 ? (
                                                        <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>No images</Typography>
                                                    ) : imgs.slice(0, 3).map((img, i) => (
                                                        <Box key={i} component="img" src={getImageUrl(img)} alt=""
                                                            sx={{ width: 36, height: 36, borderRadius: 1, objectFit: 'cover', border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}
                                                        />
                                                    ))}
                                                    {imgs.length > 3 && (
                                                        <Box sx={{ width: 36, height: 36, borderRadius: 1, bgcolor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>+{imgs.length - 3}</Typography>
                                                        </Box>
                                                    )}
                                                </Box>
                                            </TableCell>
                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                <Chip label={p.isAvailable ? 'Available' : 'Unavailable'}
                                                    size="small"
                                                    sx={{
                                                        backgroundColor: p.isAvailable ? '#10b98115' : '#ef444415',
                                                        color: p.isAvailable ? '#10b981' : '#ef4444',
                                                        fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif",
                                                        border: `1px solid ${p.isAvailable ? '#10b981' : '#ef4444'}30`
                                                    }}
                                                />
                                            </TableCell>
                                            <TableCell sx={{ fontWeight: 700, color: '#10b981', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                                {p.totalPrice ? fmt(p.totalPrice) : '—'}
                                            </TableCell>
                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                <Box sx={{ display: 'flex', gap: 1 }}>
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
                                            <TableCell sx={{ display: { xs: 'table-cell', md: 'none' } }}>
                                                <IconButton size="small" onClick={() => setExpandedId(expandedId === p.id ? null : p.id)}>
                                                    {expandedId === p.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                                </IconButton>
                                            </TableCell>
                                        </TableRow>

                                        <TableRow sx={{ display: { xs: expandedId === p.id ? 'table-row' : 'none', md: 'none' } }}>
                                            <TableCell colSpan={12} sx={{ p: 0, borderBottom: 'none' }}>
                                                <Collapse in={expandedId === p.id} timeout="auto" unmountOnExit>
                                                    <Box sx={{ p: 2, backgroundColor: '#f9fbff' }}>
                                                        <Grid container spacing={2}>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>SKU</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{p.sku || '—'}</Typography>
                                                            </Grid>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Unit</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{p.unit || '—'}</Typography>
                                                            </Grid>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>MRP Price</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700, textDecoration: 'line-through', color: '#94a3b8' }}>{p.mrpPrice ? fmt(p.mrpPrice) : '—'}</Typography>
                                                            </Grid>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Offer</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700, color: '#10b981' }}>
                                                                    {p.offerPrice ? (p.offerType === 'PERCENTAGE' ? `${p.offerPrice}%` : fmt(p.offerPrice)) : '—'}
                                                                </Typography>
                                                            </Grid>
                                                            <Grid item xs={12}>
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
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Status</Typography>
                                                                <Chip label={p.isAvailable ? 'Available' : 'Unavailable'}
                                                                    size="small"
                                                                    sx={{ backgroundColor: p.isAvailable ? '#10b98115' : '#ef444415', color: p.isAvailable ? '#10b981' : '#ef4444', fontWeight: 700, borderRadius: '6px', fontSize: '0.65rem' }}
                                                                />
                                                            </Grid>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>Actions</Typography>
                                                                <Box sx={{ display: 'flex', gap: 1 }}>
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
                <DialogTitle sx={{ fontWeight: 700, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", borderBottom: '1px solid #f1f5f9', pb: 1.5 }}>
                    {editProduct ? 'Edit Product' : 'Add New Product'}
                </DialogTitle>
                <DialogContent sx={{ pt: 2.5 }}>
                    {formError && <Alert severity="error" sx={{ mb: 2, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{formError}</Alert>}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <TextField label="Product Name *" value={form.productName}
                            onChange={e => setForm(f => ({ ...f, productName: e.target.value }))}
                            fullWidth size="small" InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                            InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }} />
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
                                    InputProps={{ ...params.InputProps, sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                                    InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                                />
                            )}
                            ListboxProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 14 } }}
                            slotProps={{ paper: { sx: { borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' } } }}
                        />
                        <TextField label="Description" value={form.description}
                            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                            fullWidth size="small" multiline rows={4}
                            InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                            InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }} />
                        <Box sx={{ display: 'flex', gap: 2 }}>
                            <TextField label="SKU / Product Code" value={form.sku}
                                onChange={e => setForm(f => ({ ...f, sku: e.target.value }))}
                                fullWidth size="small" InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                                InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }} />
                            <TextField label="Unit (e.g. piece, box)" value={form.unit}
                                onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                                fullWidth size="small" InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                                InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }} />
                        </Box>
                        <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                            <TextField label="MRP Price" type="number" value={form.mrpPrice}
                                onChange={e => setForm(f => ({ ...f, mrpPrice: e.target.value }))}
                                sx={{ flex: 1 }} size="small"
                                InputProps={{
                                    endAdornment: <InputAdornment position="end">₹</InputAdornment>,
                                    sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" }
                                }}
                                InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                                helperText="Maximum retail price" />

                            <TextField
                                label={`Offer Price (${form.offerType === 'PERCENTAGE' ? '%' : '₹'})`}
                                type="number"
                                value={form.offerPrice}
                                onChange={e => setForm(f => ({ ...f, offerPrice: e.target.value }))}
                                sx={{ flex: 1.4 }} size="small"
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <Box sx={{ display: 'flex', bgcolor: '#f1f5f9', borderRadius: 1.5, p: 0.25, mr: -0.5 }}>
                                                <Button
                                                    size="small"
                                                    onClick={() => setForm(f => ({ ...f, offerType: 'RUPEE' }))}
                                                    sx={{
                                                        minWidth: 32, px: 0, py: 0.25, height: 24, borderRadius: 1, textTransform: 'none',
                                                        fontSize: 12, fontWeight: 700,
                                                        bgcolor: form.offerType === 'RUPEE' ? '#0085db' : 'transparent',
                                                        color: form.offerType === 'RUPEE' ? '#fff' : '#64748b',
                                                        '&:hover': { bgcolor: form.offerType === 'RUPEE' ? '#FF9F80' : 'rgba(0,0,0,0.05)' }
                                                    }}
                                                >
                                                    ₹
                                                </Button>
                                                <Button
                                                    size="small"
                                                    onClick={() => setForm(f => ({ ...f, offerType: 'PERCENTAGE' }))}
                                                    sx={{
                                                        minWidth: 32, px: 0, py: 0.25, height: 24, borderRadius: 1, textTransform: 'none',
                                                        fontSize: 12, fontWeight: 700,
                                                        bgcolor: form.offerType === 'PERCENTAGE' ? '#0085db' : 'transparent',
                                                        color: form.offerType === 'PERCENTAGE' ? '#fff' : '#64748b',
                                                        '&:hover': { bgcolor: form.offerType === 'PERCENTAGE' ? '#FF9F80' : 'rgba(0,0,0,0.05)' }
                                                    }}
                                                >
                                                    %
                                                </Button>
                                            </Box>
                                        </InputAdornment>
                                    ),
                                    sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" }
                                }}
                                InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                                helperText="Discount value"
                            />
                        </Box>

                        <TextField label="Total Price (₹) - Calculated" value={form.totalPrice}
                            fullWidth size="small" disabled
                            InputProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700, color: '#10b981' } }}
                            InputLabelProps={{ sx: { fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
                            variant="filled" />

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
                                            sx={{ position: 'absolute', top: -6, right: -6, bgcolor: '#ef4444', color: '#fff', width: 20, height: 20,
                                                '&:hover': { bgcolor: '#dc2626' } }}>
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
                                            sx={{ position: 'absolute', top: -6, right: -6, bgcolor: '#ef4444', color: '#fff', width: 20, height: 20,
                                                '&:hover': { bgcolor: '#dc2626' } }}>
                                            <X size={12} />
                                        </IconButton>
                                    </Box>
                                ))}
                                {/* Upload button */}
                                {(existingImages.length + newImages.length) < 4 && (
                                    <Box onClick={() => fileInputRef.current?.click()}
                                        sx={{ width: 72, height: 72, border: '2px dashed #cbd5e1', borderRadius: 1.5,
                                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                            cursor: 'pointer', color: '#94a3b8', '&:hover': { borderColor: '#0085db', color: '#0085db' } }}>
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
                        sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', bgcolor: '#0085db',
                            '&:hover': { bgcolor: '#FF9F80' }, borderRadius: 2, px: 3 }}>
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
                        sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', bgcolor: '#ef4444',
                            '&:hover': { bgcolor: '#dc2626' }, borderRadius: 2 }}>
                        {deleting ? <CircularProgress size={18} sx={{ color: '#fff' }} /> : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default SupplierCatalog;
