import React, { useEffect, useState } from 'react';
import {
    Box, Typography, CircularProgress, Alert, Paper, Divider,
    IconButton, Button, Breadcrumbs, Link, Container, Stack,
    Dialog, DialogContent, DialogActions, Chip, Avatar, Grid,
    Snackbar,
    useMediaQuery
} from '@mui/material';
import {
    ChevronLeft, Trash2, Plus, Minus, ShoppingBag,
    ArrowRight, PackageOpen, CreditCard, ShieldCheck,
    X, ChevronRight, ShoppingCart, Info, CheckCircle,
    Truck, RotateCcw, Wallet, FileText, CalendarClock
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cartAPI, authAPI } from '../services/api';

const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

const CardProduct = () => {
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [purchasing, setPurchasing] = useState(false);
    const isUltraCompact = useMediaQuery('(max-width:400px)');
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    // Product Detail State
    const [viewProduct, setViewProduct] = useState(null);
    const [imgIdx, setImgIdx] = useState(0);

    const handleCloseSnackbar = () => {
        setSnackbar({ open: false, message: '', severity: 'success' });
    };

    const getProductStockLimit = (product) => {
        const candidates = [
            product?.availableQty,
            product?.availableQuantity,
            product?.stockQuantity,
            product?.quantity,
            product?.currentStock,
            product?.stock,
            product?.maxCartQty
        ];

        for (const value of candidates) {
            const parsed = Number(value);
            if (Number.isFinite(parsed) && parsed >= 0) {
                return Math.floor(parsed);
            }
        }

        const unitAsLimit = Number(product?.unit);
        if (Number.isFinite(unitAsLimit) && unitAsLimit >= 0) {
            return Math.floor(unitAsLimit);
        }

        return null;
    };

    const fetchCart = async () => {
        try {
            setLoading(true);
            const res = await cartAPI.getCartItems();
            if (res.data.success) setItems(res.data.data.items);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load cart');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCart();
    }, []);

    const updateQty = async (id, productId, newQty, product) => {
        if (newQty < 1) return;

        const stockLimit = getProductStockLimit(product);
        if (Number.isFinite(stockLimit) && newQty > stockLimit) {
            const productName = product?.productName || 'This product';
            setSnackbar({
                open: true,
                message: `${productName} has limited items. Only ${stockLimit} available.`,
                severity: 'warning'
            });
            return;
        }

        try {
            await cartAPI.addItem(productId, newQty);
            const updated = items.map(item => item.id === id ? { ...item, quantity: newQty } : item);
            setItems(updated);
        } catch (err) {
            if (err.response?.data?.message) {
                setSnackbar({ open: true, message: err.response.data.message, severity: 'warning' });
            }
            console.error("Error updating quantity:", err);
        }
    };

    const discountLabel = (p) => {
        if (!p.mrpPrice || !p.totalPrice || Number(p.totalPrice) >= Number(p.mrpPrice)) return null;
        if (p.offerType === 'PERCENTAGE') {
            return `-${p.offerPrice}%`;
        } else if (p.offerType === 'RUPEE') {
            return `-₹${p.offerPrice}`;
        }
        // Fallback to percentage calculation if type unknown
        return `-${Math.round((1 - Number(p.totalPrice) / Number(p.mrpPrice)) * 100)}%`;
    };

    const removeItem = async (id) => {
        try {
            await cartAPI.removeItem(id);
            setItems(items.filter(item => item.id !== id));
        } catch (err) {
            console.error("Error removing item:", err);
        }
    };

    const handlePurchase = async () => {
        try {
            setPurchasing(true);
            const res = await cartAPI.purchase();
            if (res.data.success) {
                setSnackbar({ open: true, message: res.data.message, severity: 'success' });
                setItems([]);
                navigate('/supplier_products_catalog');
            }
        } catch (err) {
            setSnackbar({ open: true, message: 'Failed to complete purchase: ' + (err.response?.data?.message || 'Connection error'), severity: 'error' });
        } finally {
            setPurchasing(false);
        }
    };

    const riseToPR = (item) => {
        const p = item.product || {};
        const imgs = Array.isArray(p.images) ? p.images : [];
        navigate('/procurement', {
            state: {
                productForPR: {
                    itemName: p.productName || '',
                    specification: p.description || '',
                    unitPrice: p.offerPrice || p.mrpPrice || '',
                    imgUrl: imgs[0] ? `${API_BASE}${imgs[0]}` : '',
                    imagePreview: imgs[0] ? `${API_BASE}${imgs[0]}` : null,
                    supplierName: p.supplier?.name || '',
                    supplierEmail: p.supplier?.email || '',
                    category: p.category || '',
                    sku: p.sku || '',
                    productId: p.id,
                    quantity: item.quantity || 1
                }
            }
        });
    };

    const fmt = (v) => '₹' + Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const getProductFinalPrice = (product) => Number(product?.totalPrice || product?.mrpPrice || product?.offerPrice || 0);

    const discount = (mrp, offer) => {
        if (!mrp || !offer || Number(offer) >= Number(mrp)) return null;
        return Math.round((1 - Number(offer) / Number(mrp)) * 100);
    };

    // Calculates an actual calendar date from "expectedDeliveryDays"
    const getExpectedDeliveryDate = (days) => {
        if (!days) return null;
        const d = new Date();
        d.setDate(d.getDate() + Number(days));
        return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    };

    const formatWarranty = (product) => {
        if (!product?.warranty || !product?.warrantyValue) return null;
        const unit = (product.warrantyUnit || 'YEAR').toLowerCase();
        return `${product.warrantyValue} ${unit}${Number(product.warrantyValue) > 1 ? 's' : ''}`;
    };

    // Feeds the horizontal icon strip
    const buildFeatureBadges = (product) => {
        const badges = [];
        if (product?.expectedDeliveryDays) {
            badges.push({ icon: Truck, label: `Delivery by`, sub: getExpectedDeliveryDate(product.expectedDeliveryDays) });
        }
        if (product?.warranty) {
            badges.push({ icon: ShieldCheck, label: formatWarranty(product) || 'Warranty', sub: 'Warranty' });
        }
        if (product?.cashOnDelivery) {
            badges.push({ icon: Wallet, label: 'Pay on', sub: 'Delivery' });
        }
        if (product?.returnPolicy) {
            badges.push({ icon: RotateCcw, label: `${product.returnPolicyDays || 0}-Day`, sub: 'Return' });
        }
        return badges;
    };

    const subtotal = items.reduce((sum, item) => sum + (item.quantity * getProductFinalPrice(item.product)), 0);

    if (loading) return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
            <CircularProgress sx={{ color: '#0085db' }} />
        </Box>
    );

    return (
        <>
            <Container maxWidth="lg" sx={{ py: 4 }}>
                {/* Header / Breadcrumbs */}
                <Box mb={4}>
                    <Breadcrumbs sx={{ mb: 1.5, fontSize: '0.875rem' }}>
                        <Link underline="hover" color="inherit" onClick={() => navigate('/supplier_products_catalog')} sx={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <ChevronLeft size={16} /> Catalog
                        </Link>
                        <Typography color="text.primary" fontWeight={600}>My Cart</Typography>
                    </Breadcrumbs>
                    <Typography variant="h4" fontWeight={800} sx={{ color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: isUltraCompact ? '25px' : '26px' }}>
                        Shopping Cart
                    </Typography>
                </Box>

                {items.length === 0 ? (
                    <Paper sx={{ p: 8, textAlign: 'center', borderRadius: 4, bgcolor: '#f8fafc', border: '2px dashed #e2e8f0' }}>
                        <Box display="flex" flexDirection="column" alignItems="center" gap={2}>
                            <div className="p-4 bg-white rounded-full shadow-sm">
                                <PackageOpen size={60} strokeWidth={1} style={{ color: '#94a3b8' }} />
                            </div>
                            <Typography variant="h6" fontWeight={700} color="#64748b">Your cart is empty</Typography>
                            <Typography variant="body2" color="text.secondary" mb={2}>Looks like you haven't added anything to your cart yet.</Typography>
                            <Button
                                variant="contained"
                                startIcon={<ShoppingBag size={18} />}
                                onClick={() => navigate('/supplier_products_catalog')}
                                sx={{ borderRadius: 2, px: 4, textTransform: 'none', fontWeight: 700, bgcolor: '#0085db' }}
                            >
                                Return to Catalog
                            </Button>
                        </Box>
                    </Paper>
                ) : (
                    <Stack spacing={4}>
                        {/* ── Summary Header Card (Single Column Summary) ── */}
                        <Paper sx={{ p: 3, borderRadius: 4, border: '1px solid #f1f5f9', bgcolor: '#fff', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                            <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={3}>
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={800} color="#64748b" sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                        Grand Total ({items.length} Items)
                                    </Typography>
                                    <Typography variant="h6" fontWeight={900} color="#0085db" sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                        {fmt(subtotal)}
                                    </Typography>
                                </Box>

                                <Button
                                    variant="contained"
                                    size="large"
                                    onClick={handlePurchase}
                                    disabled={purchasing}
                                    startIcon={<CheckCircle size={22} />}
                                    sx={{
                                        borderRadius: 3,
                                        py: 1.5,
                                        px: 8,
                                        textTransform: 'none',
                                        fontSize: '1.1rem',
                                        fontWeight: 800,
                                        bgcolor: '#10b981',
                                        boxShadow: '0 10px 15px -3px rgba(16, 185, 129, 0.3)',
                                        '&:hover': { bgcolor: '#059669', boxShadow: '0 20px 25px -5px rgba(16, 185, 129, 0.3)' }
                                    }}
                                >
                                    Finalize All Purchases
                                </Button>
                            </Box>
                        </Paper>

                        {/* ── 2-Column Product Grid ── */}
                        <Grid container spacing={3}>
                            {items.map((item) => {
                                const p = item.product || {};
                                const price = getProductFinalPrice(p);
                                const imgs = Array.isArray(p.images) ? p.images : [];

                                return (
                                    <Grid item xs={12} md={6} key={item.id}>
                                        <Paper sx={{ p: 2.5, height: '100%', borderRadius: 4, border: '1px solid #f1f5f9', transition: 'all 0.2s', '&:hover': { borderColor: '#0085db', boxShadow: '0 10px 30px rgba(0,133,219,0.08)' } }}>
                                            <Box display="flex" gap={2} alignItems="flex-start" sx={{ height: '100%' }}>
                                                {/* Image */}
                                                <Box
                                                    onClick={() => { navigate(`/product_view/${p.id}`); }}
                                                    sx={{
                                                        width: 90,
                                                        height: 90,
                                                        bgcolor: '#f8fafc',
                                                        borderRadius: 2.5,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0,
                                                        cursor: 'pointer',
                                                        overflow: 'hidden'
                                                    }}
                                                >
                                                    {imgs[0] ? (
                                                        <img src={`${API_BASE}${imgs[0]}`} alt={p.productName} className="w-full h-full object-contain p-2" />
                                                    ) : (
                                                        <PackageOpen size={30} style={{ color: '#cbd5e1' }} />
                                                    )}
                                                </Box>

                                                {/* Details & Qty */}
                                                <Box flexGrow={1} sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', height: '100%' }}>
                                                    <Typography variant="caption" sx={{ color: '#0085db', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, fontSize: 10 }}>
                                                        {p.category || 'General'}
                                                    </Typography>
                                                    <Typography variant="body2" fontWeight={700} sx={{ color: '#1e293b', lineHeight: 1.3, mb: 1, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                                                        {p.productName}
                                                    </Typography>

                                                    <Box sx={{ mt: 'auto', display: 'flex', alignItems: 'center', bgcolor: '#f1f5f9', borderRadius: 2, p: 0.5, width: 'fit-content' }}>
                                                        <IconButton size="small" onClick={() => updateQty(item.id, item.productId, item.quantity - 1, item.product)} disabled={item.quantity <= 1}>
                                                            <Minus size={14} />
                                                        </IconButton>
                                                        <Typography variant="body2" sx={{ mx: 1, fontWeight: 700, minWidth: 20, textAlign: 'center' }}>{item.quantity}</Typography>
                                                        <IconButton size="small" onClick={() => updateQty(item.id, item.productId, item.quantity + 1, item.product)}>
                                                            <Plus size={14} />
                                                        </IconButton>
                                                    </Box>
                                                </Box>

                                                {/* Right Columns Actions */}
                                                <Stack spacing={1} sx={{ minWidth: 105, alignItems: 'flex-end', borderLeft: '1px solid #f1f5f9', pl: 1.5 }}>
                                                    <Box display="flex" gap={0.5}>
                                                        <IconButton size="small" onClick={() => navigate(`/product_view/${p.id}`)} sx={{ color: '#0085db', bgcolor: '#0085db10' }}>
                                                            <Info size={14} />
                                                        </IconButton>
                                                        <IconButton size="small" onClick={() => removeItem(item.id)} sx={{ color: '#ef4444', bgcolor: '#ef444410' }}>
                                                            <Trash2 size={14} />
                                                        </IconButton>
                                                    </Box>

                                                    <Box textAlign="right">
                                                        <Typography variant="caption" sx={{ color: '#94a3b8', display: 'block', fontSize: 9 }}>Item Total</Typography>
                                                        <Typography variant="body2" fontWeight={800} color="#10b981" sx={{ lineHeight: 1 }}>
                                                            {fmt(price * item.quantity)}
                                                        </Typography>
                                                    </Box>

                                                    <Button
                                                        variant="contained"
                                                        size="small"
                                                        onClick={() => riseToPR(item)}
                                                        sx={{
                                                            textTransform: 'none',
                                                            fontWeight: 700,
                                                            fontSize: 10,
                                                            py: 0.3,
                                                            px: 1.5,
                                                            borderRadius: 1.5,
                                                            bgcolor: '#7c3aed',
                                                            '&:hover': { bgcolor: '#6d28d9' }
                                                        }}
                                                    >
                                                        Raise to PR
                                                    </Button>
                                                </Stack>
                                            </Box>
                                        </Paper>
                                    </Grid>
                                );
                            })}
                        </Grid>
                    </Stack>
                )}

                {/* ── Product Detail Dialog ── */}
                <Dialog open={!!viewProduct} onClose={() => setViewProduct(null)} maxWidth="sm" fullWidth
                    PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' } }}>
                    {viewProduct && (() => {
                        const imgs = Array.isArray(viewProduct.images) ? viewProduct.images : [];
                        const disc = discount(viewProduct.mrpPrice, viewProduct.offerPrice);
                        return (
                            <>
                                {/* Image hero */}
                                <Box sx={{ position: 'relative', height: 260, bgcolor: '#f8fafc' }}>
                                    {imgs.length > 0 ? (
                                        <>
                                            <Box component="img" src={`${API_BASE}${imgs[imgIdx]}`} alt=""
                                                sx={{ width: '100%', height: '100%', objectFit: 'contain', p: 2 }} />
                                            {imgs.length > 1 && (
                                                <>
                                                    <IconButton onClick={() => setImgIdx(i => (i - 1 + imgs.length) % imgs.length)}
                                                        sx={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', bgcolor: 'rgba(255,255,255,0.9)', boxShadow: 1, width: 32, height: 32 }}>
                                                        <ChevronLeft size={16} />
                                                    </IconButton>
                                                    <IconButton onClick={() => setImgIdx(i => (i + 1) % imgs.length)}
                                                        sx={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', bgcolor: 'rgba(255,255,255,0.9)', boxShadow: 1, width: 32, height: 32 }}>
                                                        <ChevronRight size={16} />
                                                    </IconButton>
                                                    <Box sx={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 0.5 }}>
                                                        {imgs.map((_, i) => (
                                                            <Box key={i} onClick={() => setImgIdx(i)}
                                                                sx={{ width: i === imgIdx ? 18 : 6, height: 6, borderRadius: 3, bgcolor: i === imgIdx ? '#0085db' : '#cbd5e1', cursor: 'pointer', transition: 'all 0.2s' }} />
                                                        ))}
                                                    </Box>
                                                </>
                                            )}
                                        </>
                                    ) : (
                                        <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <PackageOpen size={72} strokeWidth={0.8} style={{ color: '#cbd5e1' }} />
                                        </Box>
                                    )}
                                    {disc && (
                                        <Box sx={{ position: 'absolute', top: 12, left: 12, bgcolor: '#ef4444', color: '#fff', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 12, fontWeight: 700, borderRadius: 1, px: 1.25, py: 0.5 }}>
                                            -{disc}% OFF
                                        </Box>
                                    )}
                                    <IconButton onClick={() => setViewProduct(null)}
                                        sx={{ position: 'absolute', top: 10, right: 10, bgcolor: 'rgba(255,255,255,0.9)', boxShadow: 1, width: 32, height: 32 }}>
                                        <X size={16} />
                                    </IconButton>
                                </Box>

                                {/* Thumbnail strip (moved up, centered, below hero) */}
                                <Box sx={{ px: 2.5, pt: 1.5, pb: 0.5, borderBottom: '1px solid #f1f5f9', justifyContent: 'center', alignItems: 'center', alignContent: 'center', display: 'flex' }}>
                                    {imgs.length > 1 && (
                                        <Box sx={{ display: 'flex', gap: 1, mt: 1.5, mb: 1.5, flexWrap: 'wrap' }}>
                                            {imgs.map((img, i) => (
                                                <Box key={i} component="img" src={`${API_BASE}${img}`} alt=""
                                                    onClick={() => setImgIdx(i)}
                                                    sx={{
                                                        width: 52, height: 52, objectFit: 'cover', borderRadius: 1.5, cursor: 'pointer',
                                                        border: i === imgIdx ? '2px solid #0085db' : '2px solid #e2e8f0',
                                                        opacity: i === imgIdx ? 1 : 0.55, transition: 'all 0.15s'
                                                    }} />
                                            ))}
                                        </Box>
                                    )}
                                </Box>

                                <DialogContent sx={{ pt: 2.5, pb: 1 }}>
                                    {/* Category + status */}
                                    <Box sx={{ display: 'flex', gap: 1, mb: 1, flexWrap: 'wrap' }}>
                                        {viewProduct.category && (
                                            <Chip label={viewProduct.category} size="small"
                                                sx={{ bgcolor: '#0085db10', color: '#0085db', fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 11 }} />
                                        )}
                                        <Chip label={viewProduct.isAvailable ? 'In Stock' : 'Out of Stock'} size="small"
                                            sx={{ bgcolor: viewProduct.isAvailable ? '#10b98115' : '#ef444415', color: viewProduct.isAvailable ? '#10b981' : '#ef4444', fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 11 }} />
                                    </Box>

                                    {/* Product name */}
                                    <Typography variant="h6" sx={{ fontWeight: 800, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", mb: 1, lineHeight: 1.3 }}>
                                        {viewProduct.productName}
                                    </Typography>

                                    {/* Supplier */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                        <Avatar sx={{ width: 28, height: 28, fontSize: 12, bgcolor: '#0085db20', color: '#0085db' }}>
                                            {viewProduct.supplier?.name?.charAt(0) || 'S'}
                                        </Avatar>
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 700, color: '#374151', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {viewProduct.supplier?.name || '—'}
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {viewProduct.supplier?.email || ''}
                                                {viewProduct.supplier?.phone ? ` · ${viewProduct.supplier.phone}` : ''}
                                            </Typography>
                                        </Box>
                                    </Box>

                                    {/* Pricing */}
                                    <Box sx={{ bgcolor: '#f8fafc', borderRadius: 2, p: 2, mb: 2 }}>
                                        {viewProduct.offerPrice ? (() => {
                                            const offertype = viewProduct.offerType === 'PERCENTAGE' ? `${viewProduct.offerPrice}%` :
                                                viewProduct.offerType === 'RUPEE' ? `₹${viewProduct.offerPrice}` :
                                                    discountLabel(viewProduct) || 'Offer';
                                            return (
                                                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, flexWrap: 'wrap' }}>
                                                    <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                        {fmt(viewProduct.price)}
                                                    </Typography>
                                                    {viewProduct.mrpPrice && Number(viewProduct.offerPrice) < Number(viewProduct.mrpPrice) && (
                                                        <Typography sx={{ color: '#94a3b8', textDecoration: 'line-through', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                            {fmt(viewProduct.mrpPrice)}
                                                        </Typography>
                                                    )}
                                                    <Box sx={{
                                                        bgcolor: '#fff', color: '#ef4444', fontFamily: "'Plus Jakarta Sans', sans-serif",
                                                        fontSize: 11, fontWeight: 700, borderRadius: 1, px: 1, py: 0.25,
                                                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                                                    }}>
                                                        {offertype} OFF
                                                    </Box>
                                                </Box>
                                            );
                                        })() : viewProduct.mrpPrice ? (   // ✅ Closed IIFE with })() before the : 
                                            <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {fmt(viewProduct.mrpPrice)}
                                            </Typography>
                                        ) : (
                                            <Typography sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                Price on request
                                            </Typography>
                                        )}  {/* ✅ Closes the outer ternary */}

                                        {viewProduct.unit && (
                                            <Typography variant="caption" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                per {viewProduct.unit}
                                            </Typography>
                                        )}
                                    </Box>

                                    {/* Feature badges strip (Amazon-style) */}
                                    {buildFeatureBadges(viewProduct).length > 0 && (
                                        <Box sx={{
                                            display: 'flex', overflowX: 'auto', gap: 2, py: 1.5, mb: 2, justifyContent: 'space-around', alignItems: 'center',
                                            borderTop: '1px solid #f1f5f9', borderBottom: '1px solid #f1f5f9'
                                        }}>
                                            {buildFeatureBadges(viewProduct).map((b, i) => {
                                                const Icon = b.icon;
                                                return (
                                                    <Box key={i} sx={{
                                                        display: 'flex', flexDirection: 'column', alignItems: 'center',
                                                        minWidth: 76, textAlign: 'center', flexShrink: 0
                                                    }}>
                                                        <Icon size={20} style={{ color: '#0085db' }} />
                                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", mt: 0.5, fontSize: 11, lineHeight: 1.2 }}>
                                                            {b.label}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 10 }}>
                                                            {b.sub}
                                                        </Typography>
                                                    </Box>
                                                );
                                            })}
                                        </Box>
                                    )}

                                    {/* Details grid */}
                                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mb: 1.5 }}>
                                        {[
                                            ['SKU', viewProduct.sku || '—'],
                                            ['Unit', viewProduct.unit || '—'],
                                            ['Min Order', viewProduct.minOrderQty ? `${viewProduct.minOrderQty} ${viewProduct.unit || 'units'}` : '—'],
                                        ].map(([label, val]) => (
                                            <Box key={label} sx={{ bgcolor: '#f8fafc', borderRadius: 1.5, p: 1.25 }}>
                                                <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'block', mb: 0.25 }}>{label}</Typography>
                                                <Typography variant="body2" sx={{ fontWeight: 700, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{val}</Typography>
                                            </Box>
                                        ))}
                                    </Box>

                                    {/* Description */}
                                   {/* Description */}
                                    {viewProduct.description && (
                                        <Box sx={{ mb: 1 }}>
                                            <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'block', mb: 0.5, textTransform: 'uppercase', letterSpacing: '0.4px', fontWeight: 600 }}>Description</Typography>
                                            <Typography variant="body2" sx={{ color: '#374151', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.6 }}>{viewProduct.description}</Typography>
                                        </Box>
                                    )}

                                    {Array.isArray(viewProduct.paymentTerms) && viewProduct.paymentTerms.length > 0 && (
                                        <Box sx={{ mb: 1.5 }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
                                                <CreditCard size={14} style={{ color: '#0085db' }} />
                                                <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'uppercase', letterSpacing: '0.4px', fontWeight: 600 }}>Payment Terms</Typography>
                                            </Box>
                                            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                                                {viewProduct.paymentTerms.map((t, i) => (
                                                    <Typography key={i} component="li" variant="body2" sx={{ color: '#374151', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.7 }}>{t}</Typography>
                                                ))}
                                            </Box>
                                        </Box>
                                    )}

                                    {Array.isArray(viewProduct.termsAndConditions) && viewProduct.termsAndConditions.length > 0 && (
                                        <Box sx={{ mb: 1.5 }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
                                                <FileText size={14} style={{ color: '#0085db' }} />
                                                <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'uppercase', letterSpacing: '0.4px', fontWeight: 600 }}>Terms & Conditions</Typography>
                                            </Box>
                                            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                                                {viewProduct.termsAndConditions.map((t, i) => (
                                                    <Typography key={i} component="li" variant="body2" sx={{ color: '#374151', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.7 }}>{t}</Typography>
                                                ))}
                                            </Box>
                                        </Box>
                                    )}

                                    {viewProduct.expectedDeliveryDays && (
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.5, bgcolor: '#f0f9ff', borderRadius: 1.5, p: 1.25 }}>
                                            <CalendarClock size={16} style={{ color: '#0085db' }} />
                                            <Typography variant="body2" sx={{ color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600 }}>
                                                Get it by {getExpectedDeliveryDate(viewProduct.expectedDeliveryDays)}
                                            </Typography>
                                        </Box>
                                    )}
                                </DialogContent>
                                <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, borderTop: '1px solid #f1f5f9' }}>
                                    <Button onClick={() => setViewProduct(null)}
                                        fullWidth
                                        variant="outlined"
                                        sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', color: '#64748b', borderRadius: 2 }}>Close Details</Button>
                                </DialogActions>
                            </>
                        );
                    })()}
                </Dialog>
            </Container>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={handleCloseSnackbar}
                    severity={snackbar.severity}
                    variant="filled"
                    sx={{ width: '100%' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>
    );
};

export default CardProduct;
