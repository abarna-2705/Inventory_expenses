import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Alert, Chip, Avatar,
    Dialog, DialogContent, DialogActions, Button,
    IconButton, Badge, Drawer, Divider
} from '@mui/material';
import { keyframes } from '@mui/system';
import { useSelector } from 'react-redux';
import { authAPI, cartAPI, supplierAPI, procurementAPI } from '../services/api';
import { Search as SearchIcon, PackageOpen, X, ChevronLeft, ChevronRight, ShoppingCart, Plus, Minus, Trash2, FileText, Truck, ShieldCheck, RotateCcw, Wallet, CreditCard, CalendarClock } from 'lucide-react';
const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

const getImageUrl = (path) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE}${cleanPath}`;
};

const fadeInImage = keyframes`
    from { opacity: 0.25; }
    to { opacity: 1; }
`;

const SupplierProductsCatalog = () => {
    const { user } = useSelector((state) => state.auth);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [feedback, setFeedback] = useState(null); // { message: '', severity: 'success' | 'warning' }
    const [searchTerm, setSearchTerm] = useState('');
    const [supplierFilter, setSupplierFilter] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [availOnly, setAvailOnly] = useState(false);
    const [supplierCategories, setSupplierCategories] = useState([]);
    const [viewProduct, setViewProduct] = useState(null);
    const [imgIdx, setImgIdx] = useState(0);
    const [cardImgIdxMap, setCardImgIdxMap] = useState({});
    const [cart, setCart] = useState([]);
    const [cartOpen, setCartOpen] = useState(false);

    const cartCount = Array.isArray(cart) ? cart.reduce((s, i) => s + (i.quantity || 0), 0) : 0;
    const getProductFinalPrice = (product) => Number(product?.totalPrice || product?.mrpPrice || product?.offerPrice || 0);
    const cartTotal = Array.isArray(cart) ? cart.reduce((s, i) => s + (i.quantity || 0) * getProductFinalPrice(i.product), 0) : 0;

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

        // Some catalogs store item count in unit (e.g., "1", "2").
        // Use this as a fallback only when unit is numeric.
        const unitAsLimit = Number(product?.unit);
        if (Number.isFinite(unitAsLimit) && unitAsLimit >= 0) {
            return Math.floor(unitAsLimit);
        }

        return null;
    };

    const showStockLimitMessage = (product, stockLimit) => {
        const productName = product?.productName || 'This product';
        const unit = product?.unit || 'item';
        setFeedback({ message: `${productName} has only - ${unit} ${stockLimit === 1 ? '' : 'items'} available.`, severity: 'warning' });
    };

    const navigate = useNavigate();

    // Raise to PR — navigates to Procurement with the product pre-filled
    const riseToPR = (product, e) => {
        if (e) e.stopPropagation();
        const imgs = Array.isArray(product.images) ? product.images : [];
        navigate('/procurement', {
            state: {
                productForPR: {
                    itemName: product.productName || '',
                    specification: product.description || '',
                    unitPrice: product.totalPrice || product.offerPrice || product.mrpPrice || '',
                    imgUrl: getImageUrl(imgs[0]),
                    // imagePreview used for thumbnail in the form
                    imagePreview: getImageUrl(imgs[0]),
                    supplierName: product.supplier?.name || '',
                    supplierEmail: product.supplier?.email || '',
                    category: product.category || '',
                    sku: product.sku || '',
                    productId: product.id,
                    quantity: 1,
                    unit: product.unit || '',
                }
            }
        });
    };

    const fetchCart = async () => {
        try {
            const res = await cartAPI.getCartItems();
            if (res.data.success) setCart(res.data.data.items);
        } catch (err) {
            console.error("Error fetching cart:", err);
        }
    };

    const addToCart = async (product, e) => {
        if (e) e.stopPropagation();
        try {
            const existing = cart.find(i => i.productId === product.id);
            const newQty = (existing?.quantity || 0) + 1;

            const stockLimit = getProductStockLimit(product);
            if (Number.isFinite(stockLimit) && newQty > stockLimit) {
                showStockLimitMessage(product, stockLimit);
                return false;
            }

            const res = await cartAPI.addItem(product.id, newQty);
            if (res.data.success) {
                // Refresh cart from backend for consistency
                fetchCart();
                // Notify supplier only on first add
                if (!existing) {
                    authAPI.notifyCartAdd(product.id, 1).catch(() => { });
                }
                return true;
            }
            return false;
        } catch (err) {
            if (err.response?.data?.message) {
                setFeedback({ message: err.response.data.message, severity: 'warning' });
            }
            console.error("Error adding to cart:", err);
            return false;
        }
    };

    const removeFromCart = async (cartItemId) => {
        try {
            const res = await cartAPI.removeItem(cartItemId);
            if (res.data.success) fetchCart();
        } catch (err) {
            console.error("Error removing from cart:", err);
        }
    };

    const updateQty = async (cartItemId, productId, newQty, productData) => {
        if (newQty < 1) return;
        try {
            const product = productData || cart.find(i => String(i.productId) === String(productId))?.product;
            const stockLimit = getProductStockLimit(product);
            if (Number.isFinite(stockLimit) && newQty > stockLimit) {
                showStockLimitMessage(product, stockLimit);
                return;
            }

            const res = await cartAPI.addItem(productId, newQty);
            if (res.data.success) fetchCart();
        } catch (err) {
            if (err.response?.data?.message) {
                setFeedback({ message: err.response.data.message, severity: 'warning' });
            }
            console.error("Error updating qty:", err);
        }
    };

    const handleSubscribeRefill = async (productId, e) => {
        if (e) e.stopPropagation();
        try {
            const res = await procurementAPI.subscribeRefill(productId);
            if (res.data.success) {
                setFeedback({
                    message: res.data.message || 'Subscribed successfully for refill notification',
                    severity: 'success'
                });
            }
        } catch (err) {
            console.error("Error subscribing to refill:", err);
            setFeedback({
                message: err.response?.data?.message || 'Failed to subscribe',
                severity: 'error'
            });
        }
    };

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                const [productRes, categoryRes] = await Promise.all([
                    authAPI.getAllSupplierCatalog(),
                    supplierAPI.getSupplierCategories(),
                    fetchCart()
                ]);
                if (productRes.data.success) setProducts(productRes.data.data.products);
                else setError(productRes.data.message || 'Failed to load catalog');

                const rawCategories = categoryRes?.data?.data?.categories
                    || categoryRes?.data?.data
                    || categoryRes?.data?.categories
                    || [];

                const normalized = Array.from(new Set((Array.isArray(rawCategories) ? rawCategories : [])
                    .map((entry) => {
                        if (!entry) return '';
                        if (typeof entry === 'string') return entry.trim();
                        return (entry.categoryName || entry.name || entry.title || '').trim();
                    })
                    .filter(Boolean))).sort((a, b) => a.localeCompare(b));

                setSupplierCategories(normalized);
            } catch (err) {
                setError(err.response?.data?.message || 'Error connecting to server');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    useEffect(() => {
        if (!feedback) return undefined;
        const timer = setTimeout(() => setFeedback(null), 4000);
        return () => clearTimeout(timer);
    }, [feedback]);

    const suppliers = useMemo(() =>
        [...new Map(products.map(p => [p.supplier?.id, p.supplier]).filter(([id]) => id)).values()],
        [products]);

    const categories = useMemo(() => {
        if (supplierCategories.length > 0) {
            return supplierCategories;
        }
        return [...new Set(products.map(p => p.category).filter(Boolean))].sort();
    }, [products, supplierCategories]);

    const filtered = useMemo(() => products.filter(p => {
        const s = searchTerm.toLowerCase();
        const matchSearch = !searchTerm ||
            p.productName?.toLowerCase().includes(s) ||
            p.sku?.toLowerCase().includes(s) ||
            p.supplier?.name?.toLowerCase().includes(s) ||
            p.category?.toLowerCase().includes(s);
        const matchSupplier = !supplierFilter || String(p.supplierId) === String(supplierFilter);
        const matchCategory = !categoryFilter || p.category === categoryFilter;
        const matchAvail = !availOnly || p.isAvailable;
        return matchSearch && matchSupplier && matchCategory && matchAvail;
    }), [products, searchTerm, supplierFilter, categoryFilter, availOnly]);

    useEffect(() => {
        const autoRotateProducts = filtered.filter((p) => Array.isArray(p.images) && p.images.length > 1);
        if (autoRotateProducts.length === 0) return undefined;

        const timer = setInterval(() => {
            setCardImgIdxMap((prev) => {
                const next = { ...prev };
                autoRotateProducts.forEach((p) => {
                    const len = p.images.length;
                    const currentIdx = Number.isFinite(prev[p.id]) ? prev[p.id] : 0;
                    next[p.id] = (currentIdx + 1) % len;
                });
                return next;
            });
        }, 3000);

        return () => clearInterval(timer);
    }, [filtered]);

    const getCardImageIndex = (product) => {
        const imgs = Array.isArray(product?.images) ? product.images : [];
        if (imgs.length === 0) return 0;
        const idx = cardImgIdxMap[product.id];
        return Number.isFinite(idx) ? idx % imgs.length : 0;
    };

    const goCardImagePrev = (productId, imgCount, event) => {
        if (event) event.stopPropagation();
        setCardImgIdxMap((prev) => {
            const current = Number.isFinite(prev[productId]) ? prev[productId] : 0;
            return {
                ...prev,
                [productId]: (current - 1 + imgCount) % imgCount,
            };
        });
    };

    const goCardImageNext = (productId, imgCount, event) => {
        if (event) event.stopPropagation();
        setCardImgIdxMap((prev) => {
            const current = Number.isFinite(prev[productId]) ? prev[productId] : 0;
            return {
                ...prev,
                [productId]: (current + 1) % imgCount,
            };
        });
    };

    const fmt = (v) => '₹\u00A0' + Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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

    const activeFilters = [supplierFilter, categoryFilter, availOnly].filter(Boolean).length;

    if (loading) return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
            <CircularProgress sx={{ color: '#0085db' }} />
        </Box>
    );

    return (
        <Box sx={{ p: { xs: 2, md: 3 }, bgcolor: '#f8fafc', minHeight: '100vh' }}>
            {/* ── Hero Header ── */}
            <Box sx={{
                mb: 3, p: { xs: 2.5, md: 3 },
                background: 'linear-gradient(135deg, #0085db 0%, #1565c0 100%)',
                borderRadius: 3,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2
            }}>
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#fff', fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.3px' }}>
                        Supplier Kart
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.75)', fontFamily: "'Plus Jakarta Sans', sans-serif", mt: 0.5 }}>
                        Browse products from your verified supplier network
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                    <Box sx={{ textAlign: 'center', bgcolor: 'rgba(255,255,255,0.15)', borderRadius: 2, px: 2.5, py: 1 }}>
                        <Typography variant="h6" sx={{ fontWeight: 800, color: '#fff', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1 }}>{products.length}</Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Products</Typography>
                    </Box>
                    <Box sx={{ textAlign: 'center', bgcolor: 'rgba(255,255,255,0.15)', borderRadius: 2, px: 2.5, py: 1 }}>
                        <Typography variant="h6" sx={{ fontWeight: 800, color: '#fff', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1 }}>{suppliers.length}</Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Suppliers</Typography>
                    </Box>
                    <IconButton onClick={() => setCartOpen(true)} sx={{
                        bgcolor: 'rgba(255,255,255,0.2)', color: '#fff', width: 44, height: 44,
                        '&:hover': { bgcolor: 'rgba(255,255,255,0.32)' }
                    }}>
                        <Badge badgeContent={cartCount} color="error" max={99}>
                            <ShoppingCart size={20} />
                        </Badge>
                    </IconButton>
                </Box>
            </Box>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {feedback && (
                <Alert severity={feedback.severity || 'warning'} sx={{ mb: 2 }} onClose={() => setFeedback(null)}>
                    {feedback.message}
                </Alert>
            )}

            {/* ── Filter Bar ── */}
            <Box sx={{
                bgcolor: '#fff', borderRadius: 2.5, p: 2,
                boxShadow: '0 1px 8px rgba(0,0,0,0.06)',
                display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 3
            }}>
                {/* Search */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, bgcolor: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 2, px: 1.5, py: 1, flex: '1 1 220px', minWidth: 200, maxWidth: 340 }}>
                    <SearchIcon size={15} style={{ color: '#94a3b8', flexShrink: 0 }} />
                    <input type="text" placeholder="Search products, suppliers…"
                        value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                        style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 13, width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#1e293b' }} />
                    {searchTerm && (
                        <Box onClick={() => setSearchTerm('')} sx={{ cursor: 'pointer', color: '#94a3b8', display: 'flex', '&:hover': { color: '#64748b' } }}>
                            <X size={14} />
                        </Box>
                    )}
                </Box>
                <Box sx={{ display: 'flex', gap: '3px' }}>
                    {/* Category filter */}
                    <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
                        style={{ border: '1.5px solid #e2e8f0', borderRadius: 8, padding: '8px 12px', fontSize: 13, color: '#374151', background: '#f8fafc', outline: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        <option value="">All Categories</option>
                        {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>

                    {/* Supplier filter */}
                    <select value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)}
                        style={{ border: '1.5px solid #e2e8f0', borderRadius: 8, padding: '8px 12px', fontSize: 13, color: '#374151', background: '#f8fafc', outline: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        <option value="">All Suppliers</option>
                        {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                </Box>



                {/* Available toggle */}
                <Box onClick={() => setAvailOnly(v => !v)} sx={{
                    display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', userSelect: 'none',
                    border: `1.5px solid ${availOnly ? '#10b981' : '#e2e8f0'}`, borderRadius: 2, px: 1.5, py: 1,
                    bgcolor: availOnly ? '#10b98110' : '#f8fafc', transition: 'all 0.15s'
                }}>
                    <Box sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: availOnly ? '#10b981' : '#cbd5e1', transition: 'background 0.15s' }} />
                    <Typography variant="caption" sx={{ fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif", color: availOnly ? '#10b981' : '#94a3b8' }}>
                        Available Products
                    </Typography>
                </Box>

                {/* Clear filters */}
                {activeFilters > 0 && (
                    <Box onClick={() => { setSupplierFilter(''); setCategoryFilter(''); setAvailOnly(false); }}
                        sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'pointer', color: '#ef4444' }}>
                        <X size={13} />
                        <Typography variant="caption" sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600 }}>Clear ({activeFilters})</Typography>
                    </Box>
                )}

                <Typography variant="body2" sx={{ ml: 'auto', color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", whiteSpace: 'nowrap' }}>
                    {filtered.length} result{filtered.length !== 1 ? 's' : ''}
                </Typography>
            </Box>

            {/* ── Product Grid ── */}
            {filtered.length === 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 10, gap: 2 }}>
                    <PackageOpen size={64} strokeWidth={1} style={{ color: '#cbd5e1' }} />
                    <Typography variant="h6" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600 }}>No products found</Typography>
                    <Typography variant="body2" sx={{ color: '#cbd5e1', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Try adjusting your search or filters</Typography>
                </Box>
            ) : (
                <Box sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,1fr)', md: 'repeat(2,1fr)', lg: 'repeat(4,1fr)' },
                    gap: 2.5
                }}>
                    {filtered.map(p => {
                        const imgs = Array.isArray(p.images) ? p.images : [];
                        const cardImgIdx = getCardImageIndex(p);
                        const cartItem = cart.find(i => i.productId === p.id);

                        return (
                            <Box key={p.id} onClick={() => navigate(`/product_view/${p.id}`)} sx={{
                                bgcolor: '#fff', borderRadius: 3, overflow: 'hidden',
                                boxShadow: '0 1px 6px rgba(0,0,0,0.07)',
                                cursor: 'pointer', transition: 'all 0.45s ease',
                                border: '1px solid #f1f5f9',
                                '&:hover': { boxShadow: '0 8px 28px rgba(0,133,219,0.15)', transform: 'translateY(-3px)', borderColor: '#0085db40' },
                                display: 'flex', flexDirection: 'column'
                            }}>
                                {/* Product Image */}
                                <Box sx={{ position: 'relative', height: 180, bgcolor: '#f8fafc', flexShrink: 0 }}>
                                    {imgs.length > 0 ? (
                                        <>
                                            <Box
                                                key={`${p.id}-${cardImgIdx}`}
                                                component="img"
                                                src={getImageUrl(imgs[cardImgIdx])}
                                                alt={p.productName}
                                                sx={{
                                                    width: '100%',
                                                    height: '100%',
                                                    objectFit: 'contain',
                                                    p: 1,
                                                    animation: `${fadeInImage} 900ms ease-in-out`,
                                                }}
                                            />
                                            {imgs.length > 1 && (
                                                <>
                                                    <IconButton
                                                        onClick={(e) => goCardImagePrev(p.id, imgs.length, e)}
                                                        sx={{
                                                            position: 'absolute',
                                                            left: 8,
                                                            top: '50%',
                                                            transform: 'translateY(-50%)',
                                                            bgcolor: 'rgba(255,255,255,0.88)',
                                                            width: 28,
                                                            height: 28,
                                                            boxShadow: '0 2px 8px rgba(15,23,42,0.18)',
                                                            '&:hover': { bgcolor: '#fff' }
                                                        }}
                                                    >
                                                        <ChevronLeft size={15} />
                                                    </IconButton>
                                                    <IconButton
                                                        onClick={(e) => goCardImageNext(p.id, imgs.length, e)}
                                                        sx={{
                                                            position: 'absolute',
                                                            right: 8,
                                                            top: '50%',
                                                            transform: 'translateY(-50%)',
                                                            bgcolor: 'rgba(255,255,255,0.88)',
                                                            width: 28,
                                                            height: 28,
                                                            boxShadow: '0 2px 8px rgba(15,23,42,0.18)',
                                                            '&:hover': { bgcolor: '#fff' }
                                                        }}
                                                    >
                                                        <ChevronRight size={15} />
                                                    </IconButton>
                                                </>
                                            )}
                                        </>
                                    ) : (
                                        <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <PackageOpen size={52} strokeWidth={0.8} style={{ color: '#cbd5e1' }} />
                                        </Box>
                                    )}
                                    {discountLabel(p) && (
                                        <Box sx={{
                                            position: 'absolute', top: 10, left: 10,
                                            bgcolor: '#ef4444', color: '#fff', fontFamily: "'Plus Jakarta Sans', sans-serif",
                                            fontSize: 11, fontWeight: 700, borderRadius: 1, px: 1, py: 0.25,
                                            boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                                        }}>
                                            {discountLabel(p)}
                                        </Box>
                                    )}
                                    {!p.isAvailable && (
                                        <Box sx={{
                                            position: 'absolute', inset: 0, bgcolor: 'rgba(255,255,255,0.65)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                                        }}>
                                            <Chip label="Out of Stock" size="small" sx={{ bgcolor: '#ef444420', color: '#ef4444', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", border: '1px solid #ef444440' }} />
                                        </Box>
                                    )}
                                </Box>

                                {/* Card Body */}
                                <Box sx={{ p: 1.75, display: 'flex', flexDirection: 'column', gap: 0.75, flex: 1 }}>
                                    {/* Category */}
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        {p.category && (
                                            <Typography variant="caption" sx={{
                                                fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#0085db',
                                                fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.4px', fontSize: 10
                                            }}>
                                                {p.category}
                                            </Typography>
                                        )}
                                        {user?.role === 'CEO' && p.isRefilled && (
                                            <Chip label="Refilled" size="small" sx={{ height: 18, fontSize: 10, bgcolor: '#10b98120', color: '#10b981', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", border: '1px solid #10b98140' }} />
                                        )}
                                    </Box>

                                    {/* Product name */}
                                    <Typography variant="body2" sx={{
                                        fontWeight: 700, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2,
                                        WebkitBoxOrient: 'vertical', overflow: 'hidden'
                                    }}>
                                        {p.productName}
                                    </Typography>

                                    {/* Supplier */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.25 }}>
                                        <Avatar sx={{ width: 18, height: 18, fontSize: 9, bgcolor: '#0085db20', color: '#0085db' }}>
                                            {p.supplier?.name?.charAt(0) || 'S'}
                                        </Avatar>
                                        <Typography variant="caption" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 500, noWrap: true }}>
                                            {p.supplier?.name || '—'}
                                        </Typography>
                                    </Box>

                                    {/* Spacer */}
                                    <Box sx={{ flex: 1 }} />

                                    {/* Price block */}
                                    <Box sx={{ mt: 0.5 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                                            <Typography variant="h6" sx={{
                                                fontWeight: 800, color: '#10b981', fontFamily: "'Plus Jakarta Sans', sans-serif",
                                                letterSpacing: '-0.5px'
                                            }}>
                                                {fmt(p.totalPrice || p.offerPrice || p.mrpPrice)}
                                            </Typography>
                                            {(p.mrpPrice && Number(p.totalPrice) < Number(p.mrpPrice)) && (
                                                <Typography variant="caption" sx={{
                                                    color: '#94a3b8', textDecoration: 'line-through',
                                                    fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 500
                                                }}>
                                                    {fmt(p.mrpPrice)}
                                                </Typography>
                                            )}
                                        </Box>
                                        <Typography variant="caption" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                            per {p.unit || 'unit'}
                                        </Typography>
                                    </Box>

                                    {/* SKU + Unit footer */}
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: '1px solid #f1f5f9', mt: 0.5 }}>
                                        <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                            {p.sku ? `SKU: ${p.sku}` : ''}
                                        </Typography>
                                        {p.unit && (
                                            <Chip label={p.unit} size="small" sx={{ height: 18, fontSize: 10, bgcolor: '#f1f5f9', color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }} />
                                        )}
                                    </Box>

                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: '1px solid #f1f5f9', mt: 0.5, gap: 2, width: '100%' }}>
                                        {!p.isAvailable && user?.role !== 'CEO' ? (
                                            <Button
                                                size="small"
                                                onClick={(e) => handleSubscribeRefill(p.id, e)}
                                                variant="outlined"
                                                color="primary"
                                                fullWidth
                                                sx={{
                                                    mt: 1, textTransform: 'none', fontWeight: 700,
                                                    fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 12,
                                                    borderRadius: 1.5,
                                                }}
                                            >
                                                Get Notify
                                            </Button>
                                        ) : (
                                            <>
                                                {/* Add to Cart */}
                                                <Button
                                                    size="small"
                                                    disabled={!p.isAvailable}
                                                    onClick={(e) => addToCart(p, e)}
                                                    startIcon={<ShoppingCart size={14} />}
                                                    fullWidth
                                                    sx={{
                                                        mt: 1, textTransform: 'none', fontWeight: 700,
                                                        fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 12,
                                                        bgcolor: cartItem ? '#10b981' : '#0085db',
                                                        color: '#fff', borderRadius: 1.5,
                                                        '&:hover': { bgcolor: cartItem ? '#059669' : '#FF9F80' },
                                                        '&.Mui-disabled': { bgcolor: '#f1f5f9', color: '#94a3b8' }
                                                    }}
                                                >
                                                    {cartItem
                                                        ? `In Cart (${cartItem.quantity})`
                                                        : 'Add to Cart'}
                                                </Button>
                                                <Button
                                                    onClick={(e) => riseToPR(p, e)}
                                                    startIcon={<FileText size={14} />}
                                                    fullWidth
                                                    disabled={!p.isAvailable}
                                                    sx={{
                                                        mt: 1, textTransform: 'none', fontWeight: 700,
                                                        fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 12,
                                                        bgcolor: '#7c3aed',
                                                        color: '#fff', borderRadius: 1.5,
                                                        '&:hover': { bgcolor: '#6d28d9' },
                                                        '&.Mui-disabled': { bgcolor: '#f1f5f9', color: '#94a3b8' }
                                                    }}
                                                >
                                                    Raise to PR
                                                </Button>
                                            </>
                                        )}
                                    </Box>

                                </Box>
                            </Box>
                        );
                    })}
                </Box>
            )}

            {/* ── Product Detail Dialog ── */}
            <Dialog open={!!viewProduct} onClose={() => setViewProduct(null)} maxWidth="sm" fullWidth
                PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' } }}>
                {viewProduct && (() => {
                    const imgs = Array.isArray(viewProduct.images) ? viewProduct.images : [];
                    const disc = discountLabel(viewProduct);
                    return (
                        <>
                            {/* Image hero */}
                            <Box sx={{ position: 'relative', height: 260, bgcolor: '#f8fafc' }}>
                                {imgs.length > 0 ? (
                                    <>
                                        <Box component="img" src={getImageUrl(imgs[imgIdx])} alt=""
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
                                    <Box sx={{ position: 'absolute', top: 12, left: 12, bgcolor: '#ef4444', color: '#fff', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 12, fontWeight: 700, borderRadius: 1, px: 1.25, py: 0.5, boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }}>
                                        {disc} OFF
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
                                            <Box key={i} component="img" src={getImageUrl(img)} alt=""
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
                                <Box sx={{ display: 'flex', gap: 1, mb: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                                    {viewProduct.category && (
                                        <Chip label={viewProduct.category} size="small"
                                            sx={{ bgcolor: '#0085db10', color: '#0085db', fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 11 }} />
                                    )}
                                    <Chip label={viewProduct.isAvailable ? 'In Stock' : 'Out of Stock'} size="small"
                                        sx={{ bgcolor: viewProduct.isAvailable ? '#10b98115' : '#ef444415', color: viewProduct.isAvailable ? '#10b981' : '#ef4444', fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 11 }} />
                                    {user?.role === 'CEO' && viewProduct.isRefilled && (
                                        <Chip label="Refilled" size="small"
                                            sx={{ bgcolor: '#10b98120', color: '#10b981', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", border: '1px solid #10b98140', fontSize: 11 }} />
                                    )}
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
                            <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, borderTop: '1px solid #f1f5f9', gap: 1 }}>
                                <Button onClick={() => setViewProduct(null)}
                                    sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none', color: '#64748b' }}>Close</Button>
                                {!viewProduct.isAvailable && user?.role !== 'CEO' ? (
                                    <Button
                                        variant="outlined"
                                        onClick={(e) => {
                                            handleSubscribeRefill(viewProduct.id, e);
                                            setViewProduct(null);
                                        }}
                                        sx={{
                                            textTransform: 'none', fontWeight: 700,
                                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                                            borderRadius: 1.5,
                                        }}
                                    >
                                        Get Notify
                                    </Button>
                                ) : (
                                    <Button
                                        variant="contained"
                                        disabled={!viewProduct.isAvailable}
                                        onClick={async (e) => {
                                            const added = await addToCart(viewProduct, e);
                                            if (added) {
                                                setViewProduct(null);
                                                setCartOpen(true);
                                            }
                                        }}
                                        startIcon={<ShoppingCart size={15} />}
                                        sx={{
                                            textTransform: 'none', fontWeight: 700,
                                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                                            bgcolor: '#0085db', borderRadius: 1.5,
                                            '&:hover': { bgcolor: '#FF9F80' },
                                            '&.Mui-disabled': { bgcolor: '#f1f5f9', color: '#94a3b8' }
                                        }}
                                    >
                                        {cart.find(i => i.product.id === viewProduct.id) ? 'Add More to Cart' : 'Add to Cart'}
                                    </Button>
                                )}
                            </DialogActions>
                        </>
                    );
                })()}
            </Dialog>

            {/* ── Cart Drawer ── */}
            <Drawer
                anchor="right"
                open={cartOpen}
                onClose={() => setCartOpen(false)}
                sx={{
                    '& .MuiDrawer-paper': {
                        width: { xs: '100vw', sm: 400 },
                        display: 'flex',
                        flexDirection: 'column',
                        top: { xs: '72px', md: '104px' },
                        height: { xs: 'calc(100% - 72px)', md: 'calc(100% - 104px)' },
                        borderTopLeftRadius: { xs: 0, sm: '14px' },
                        borderTopRightRadius: { xs: 0, sm: '14px' },
                    },
                    '& .MuiBackdrop-root': {
                        top: { xs: '72px', md: '104px' },
                        height: { xs: 'calc(100% - 72px)', md: 'calc(100% - 104px)' },
                    },
                }}
            >
                {/* Header */}
                <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <ShoppingCart size={20} style={{ color: '#0085db' }} />
                        <Typography variant="h6" sx={{ fontWeight: 800, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '1rem' }}>
                            Cart
                        </Typography>
                        {cartCount > 0 && (
                            <Chip label={`${cartCount} item${cartCount !== 1 ? 's' : ''}`} size="small"
                                sx={{ bgcolor: '#0085db10', color: '#0085db', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 11 }} />
                        )}
                    </Box>
                    <IconButton size="small" onClick={() => setCartOpen(false)}>
                        <X size={18} />
                    </IconButton>
                </Box>

                {/* Cart items */}
                <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {cart.length === 0 ? (
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 10, gap: 2 }}>
                            <ShoppingCart size={52} strokeWidth={0.8} style={{ color: '#cbd5e1' }} />
                            <Typography variant="body2" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600 }}>Your cart is empty</Typography>
                            <Button size="small" onClick={() => setCartOpen(false)}
                                sx={{ textTransform: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#0085db', fontWeight: 700 }}>
                                Browse Products
                            </Button>
                        </Box>
                    ) : cart.map(item => {
                        const imgs = Array.isArray(item.product.images) ? item.product.images : [];
                        const price = getProductFinalPrice(item.product);
                        return (
                            <Box key={item.product.id} sx={{
                                bgcolor: '#fff', borderRadius: 2, p: 1.75,
                                border: '1px solid #f1f5f9', boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
                                display: 'flex', gap: 1.5, alignItems: 'flex-start'
                            }}>
                                {/* Thumbnail */}
                                <Box sx={{ width: 56, height: 56, borderRadius: 1.5, bgcolor: '#f8fafc', flexShrink: 0, overflow: 'hidden' }}>
                                    {imgs.length > 0
                                        ? <Box component="img" src={getImageUrl(imgs[0])} alt=""
                                            sx={{ width: '100%', height: '100%', objectFit: 'contain', p: 0.5 }} />
                                        : <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <PackageOpen size={22} strokeWidth={0.8} style={{ color: '#cbd5e1' }} />
                                        </Box>
                                    }
                                </Box>

                                {/* Info */}
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography variant="body2" sx={{
                                        fontWeight: 700, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        lineHeight: 1.3, mb: 0.25,
                                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                                    }}>
                                        {item.product.productName}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                        {item.product.supplier?.name || ''}
                                        {item.product.sku ? ` · SKU: ${item.product.sku}` : ''}
                                    </Typography>

                                    {/* Qty controls + line total */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, bgcolor: '#f8fafc', borderRadius: 1.5, border: '1px solid #e2e8f0', px: 0.5, py: 0.25 }}>
                                            <IconButton size="small" onClick={() => updateQty(item.id, item.productId, item.quantity - 1, item.product)} disabled={item.quantity <= 1} sx={{ width: 24, height: 24, color: '#64748b' }}>
                                                <Minus size={12} />
                                            </IconButton>
                                            <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", minWidth: 24, textAlign: 'center', color: '#1e293b' }}>
                                                {item.quantity}
                                            </Typography>
                                            <IconButton size="small" onClick={() => updateQty(item.id, item.productId, item.quantity + 1, item.product)} sx={{ width: 24, height: 24, color: '#64748b' }}>
                                                <Plus size={12} />
                                            </IconButton>
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <Typography variant="body2" sx={{ fontWeight: 800, color: '#10b981', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {fmt(price * item.quantity)}
                                            </Typography>
                                            <IconButton size="small" color="error" onClick={() => removeFromCart(item.id)} sx={{ color: '#ef4444', width: 24, height: 24 }}>
                                                <Trash2 size={13} />
                                            </IconButton>
                                        </Box>
                                    </Box>
                                </Box>
                            </Box>
                        );
                    })}
                </Box>

                {/* Footer total + actions */}
                {cart.length > 0 && (
                    <Box sx={{ borderTop: '1px solid #f1f5f9', p: 2.5 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Typography variant="body2" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                {cartCount} item{cartCount !== 1 ? 's' : ''}
                            </Typography>
                            <Typography variant="h6" sx={{ fontWeight: 800, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                {fmt(cartTotal)}
                            </Typography>
                        </Box>
                        <Button variant="contained" fullWidth
                            sx={{ textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", bgcolor: '#0085db', borderRadius: 2, py: 1.25, '&:hover': { bgcolor: '#FF9F80' } }}>
                            Request Quote
                        </Button>
                        <Button fullWidth onClick={() => setCart([])}
                            sx={{ textTransform: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif", color: '#ef4444', mt: 1, fontSize: 12 }}>
                            Clear Cart
                        </Button>
                    </Box>
                )}
            </Drawer>
        </Box>
    );
};

export default SupplierProductsCatalog;
