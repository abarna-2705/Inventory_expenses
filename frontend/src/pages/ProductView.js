import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Typography, IconButton, Chip, Avatar, Button, Divider, CircularProgress, Alert
} from '@mui/material';
import { keyframes } from '@mui/system';
import { useSelector } from 'react-redux';
import { authAPI, cartAPI, procurementAPI } from '../services/api';
import {
    ChevronLeft, ChevronRight, ShoppingCart, PackageOpen, Truck, ShieldCheck,
    RotateCcw, Wallet, CreditCard, FileText, CalendarClock, ArrowLeft, Share2, Check
} from 'lucide-react';

const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

const getImageUrl = (path) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE}${cleanPath}`;
};

// ── Animations ──────────────────────────────────────────────────────────────
const fadeInUp = keyframes`
    from { opacity: 0; transform: translateY(18px); }
    to   { opacity: 1; transform: translateY(0); }
`;
const fadeInImage = keyframes`
    from { opacity: 0.15; transform: scale(0.98); }
    to   { opacity: 1; transform: scale(1); }
`;
const popIn = keyframes`
    0% { opacity: 0; transform: scale(0.85); }
    60% { opacity: 1; transform: scale(1.04); }
    100% { opacity: 1; transform: scale(1); }
`;
const slideInRight = keyframes`
    from { opacity: 0; transform: translateX(24px); }
    to   { opacity: 1; transform: translateX(0); }
`;

const ProductView = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);

    const [allProducts, setAllProducts] = useState([]);
    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [feedback, setFeedback] = useState(null);
    const [imgIdx, setImgIdx] = useState(0);
    const [cart, setCart] = useState([]);
    const [adding, setAdding] = useState(false);

    const fmt = (v) => '₹\u00A0' + Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const fetchCart = async () => {
        try {
            const res = await cartAPI.getCartItems();
            if (res.data.success) setCart(res.data.data.items);
        } catch (err) { console.error(err); }
    };

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                const [prodRes] = await Promise.all([authAPI.getAllSupplierCatalog(), fetchCart()]);
                if (prodRes.data.success) {
                    const list = prodRes.data.data.products || [];
                    setAllProducts(list);
                    const found = list.find(p => String(p.id) === String(id));
                    if (!found) setError('Product not found');
                    setProduct(found || null);
                } else {
                    setError(prodRes.data.message || 'Failed to load product');
                }
            } catch (err) {
                setError(err.response?.data?.message || 'Error connecting to server');
            } finally {
                setLoading(false);
                setImgIdx(0);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        };
        load();
    }, [id]);

    useEffect(() => {
        if (!feedback) return undefined;
        const t = setTimeout(() => setFeedback(null), 3500);
        return () => clearTimeout(t);
    }, [feedback]);

    const discountLabel = (p) => {
        if (!p?.mrpPrice || !p?.totalPrice || Number(p.totalPrice) >= Number(p.mrpPrice)) return null;
        if (p.offerType === 'PERCENTAGE') return `-${p.offerPrice}%`;
        if (p.offerType === 'RUPEE') return `-₹${p.offerPrice}`;
        return `-${Math.round((1 - Number(p.totalPrice) / Number(p.mrpPrice)) * 100)}%`;
    };

    const getExpectedDeliveryDate = (days) => {
        if (!days) return null;
        const d = new Date();
        d.setDate(d.getDate() + Number(days));
        return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    };

    const formatWarranty = (p) => {
        if (!p?.warranty || !p?.warrantyValue) return null;
        const unit = (p.warrantyUnit || 'YEAR').toLowerCase();
        return `${p.warrantyValue} ${unit}${Number(p.warrantyValue) > 1 ? 's' : ''}`;
    };

    const buildFeatureBadges = (p) => {
        const badges = [];
        if (p?.expectedDeliveryDays) badges.push({ icon: Truck, label: 'Delivery by', sub: getExpectedDeliveryDate(p.expectedDeliveryDays) });
        if (p?.warranty) badges.push({ icon: ShieldCheck, label: formatWarranty(p) || 'Warranty', sub: 'Warranty' });
        if (p?.cashOnDelivery) badges.push({ icon: Wallet, label: 'Pay on', sub: 'Delivery' });
        if (p?.returnPolicy) badges.push({ icon: RotateCcw, label: `${p.returnPolicyDays || 0}-Day`, sub: 'Return' });
        return badges;
    };

    // ── Similar products: same keyword-matching approach as catalog search ──
    const similarProducts = useMemo(() => {
        if (!product) return [];
        const keywordSource = [product.productName, product.category, product.description]
            .filter(Boolean).join(' ').toLowerCase();
        const keywords = Array.from(new Set(keywordSource.split(/\W+/).filter(w => w.length > 2)));

        return allProducts
            .filter(p => p.id !== product.id)
            .map(p => {
                const text = [p.productName, p.category, p.description, p.sku, p.supplier?.name]
                    .filter(Boolean).join(' ').toLowerCase();
                let score = 0;
                if (p.category && product.category && p.category.toLowerCase() === product.category.toLowerCase()) score += 6;
                if (p.supplierId === product.supplierId) score += 2;
                keywords.forEach(k => { if (text.includes(k)) score += 1; });
                return { ...p, _score: score };
            })
            .filter(p => p._score > 0)
            .sort((a, b) => b._score - a._score)
            .slice(0, 12);
    }, [product, allProducts]);

    const cartItemFor = (pid) => cart.find(i => i.productId === pid || i.product?.id === pid);

    const getProductStockLimit = (p) => {
        const candidates = [p?.availableQty, p?.availableQuantity, p?.stockQuantity, p?.quantity, p?.currentStock, p?.stock, p?.maxCartQty];
        for (const v of candidates) {
            const n = Number(v);
            if (Number.isFinite(n) && n >= 0) return Math.floor(n);
        }
        const unitAsLimit = Number(p?.unit);
        if (Number.isFinite(unitAsLimit) && unitAsLimit >= 0) return Math.floor(unitAsLimit);
        return null;
    };

    const addToCart = async (p) => {
        if (!p) return;
        setAdding(true);
        try {
            const existing = cartItemFor(p.id);
            const newQty = (existing?.quantity || 0) + 1;
            const stockLimit = getProductStockLimit(p);
            if (Number.isFinite(stockLimit) && newQty > stockLimit) {
                setFeedback({ message: `${p.productName} has only ${stockLimit} item(s) available.`, severity: 'warning' });
                setAdding(false);
                return;
            }
            const res = await cartAPI.addItem(p.id, newQty);
            if (res.data.success) {
                fetchCart();
                if (!existing) authAPI.notifyCartAdd(p.id, 1).catch(() => {});
                setFeedback({ message: `${p.productName} added to cart`, severity: 'success' });
            }
        } catch (err) {
            setFeedback({ message: err.response?.data?.message || 'Failed to add to cart', severity: 'error' });
        } finally {
            setAdding(false);
        }
    };

    const handleSubscribeRefill = async (productId) => {
        try {
            const res = await procurementAPI.subscribeRefill(productId);
            if (res.data.success) setFeedback({ message: res.data.message || 'Subscribed for refill notification', severity: 'success' });
        } catch (err) {
            setFeedback({ message: err.response?.data?.message || 'Failed to subscribe', severity: 'error' });
        }
    };

    const riseToPR = (p) => {
        const imgs = Array.isArray(p.images) ? p.images : [];
        navigate('/procurement', {
            state: {
                productForPR: {
                    itemName: p.productName || '',
                    specification: p.description || '',
                    unitPrice: p.totalPrice || p.offerPrice || p.mrpPrice || '',
                    imgUrl: getImageUrl(imgs[0]),
                    imagePreview: getImageUrl(imgs[0]),
                    supplierName: p.supplier?.name || '',
                    supplierEmail: p.supplier?.email || '',
                    category: p.category || '',
                    sku: p.sku || '',
                    productId: p.id,
                    quantity: 1,
                    unit: p.unit || '',
                }
            }
        });
    };

    if (loading) return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
            <CircularProgress sx={{ color: '#0085db' }} />
        </Box>
    );

    if (error || !product) return (
        <Box sx={{ p: 4, textAlign: 'center' }}>
            <Alert severity="error" sx={{ mb: 2 }}>{error || 'Product not found'}</Alert>
            <Button startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/supplier_products_catalog')}
                sx={{ textTransform: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Back to Catalog
            </Button>
        </Box>
    );

    const imgs = Array.isArray(product.images) ? product.images : [];
    const disc = discountLabel(product);
    const cartItem = cartItemFor(product.id);
    const badges = buildFeatureBadges(product);

    return (
        <Box sx={{ bgcolor: '#f8fafc', minHeight: '100vh', pb: { xs: 10, md: 4 } }}>
            {/* ── Top bar ── */}
            <Box sx={{
                position: 'sticky', top: 0, zIndex: 10, bgcolor: '#fff', borderBottom: '1px solid #f1f5f9',
                px: { xs: 2, md: 3 }, py: 1.25, display: 'flex', alignItems: 'center', gap: 1.5
            }}>
                <IconButton size="small" onClick={() => navigate(-1)} sx={{ bgcolor: '#f1f5f9' }}>
                    <ArrowLeft size={17} />
                </IconButton>
                <Typography variant="body2" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600 }}>
                    {product.category ? `${product.category} › ` : ''}<Box component="span" sx={{ color: '#1e293b' }}>{product.productName}</Box>
                </Typography>
                <IconButton size="small" sx={{ ml: 'auto', color: '#64748b' }} onClick={() => {
                    navigator.clipboard?.writeText(window.location.href);
                    setFeedback({ message: 'Link copied to clipboard', severity: 'success' });
                }}>
                    <Share2 size={16} />
                </IconButton>
            </Box>

            {feedback && (
                <Box sx={{ px: { xs: 2, md: 3 }, pt: 2 }}>
                    <Alert severity={feedback.severity || 'info'} onClose={() => setFeedback(null)}>{feedback.message}</Alert>
                </Box>
            )}

            {/* ── Main content ── */}
            <Box sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: '46% 1fr' },
                gap: { xs: 3, md: 5 },
                p: { xs: 2, md: 4 },
                maxWidth: 1300, mx: 'auto',
                alignItems: 'start'
            }}>
                {/* ── LEFT: Gallery ── */}
                <Box sx={{
                    display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 1.5,
                    animation: `${fadeInUp} 500ms ease both`,
                    position: { xs: 'static', md: 'sticky' },
                    top: { md: '88px' },
                    alignSelf: { md: 'start' }
                }}>
                    {/* Thumbnails */}
                    {imgs.length > 1 && (
                        <Box sx={{
                            order: { xs: 2, md: 1 },
                            display: 'flex',
                            flexDirection: { xs: 'row', md: 'column' },
                            gap: 1, overflowX: { xs: 'auto', md: 'visible' },
                            maxHeight: { md: 440 }
                        }}>
                            {imgs.map((img, i) => (
                                <Box key={i} component="img" src={getImageUrl(img)} alt=""
                                    onClick={() => setImgIdx(i)}
                                    sx={{
                                        width: { xs: 52, md: 60 }, height: { xs: 52, md: 60 }, flexShrink: 0,
                                        objectFit: 'contain', borderRadius: 1.5, cursor: 'pointer', bgcolor: '#fff', p: 0.5,
                                        border: i === imgIdx ? '2px solid #0085db' : '1.5px solid #e2e8f0',
                                        opacity: i === imgIdx ? 1 : 0.6, transition: 'all 0.2s'
                                    }} />
                            ))}
                        </Box>
                    )}

                    {/* Main image */}
                    <Box sx={{
                        order: { xs: 1, md: 2 },
                        position: 'relative', flex: 1, height: { xs: 300, sm: 380, md: 440 },
                        bgcolor: '#fff', borderRadius: 3, border: '1px solid #f1f5f9',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'
                    }}>
                        {imgs.length > 0 ? (
                            <>
                                <Box key={imgIdx} component="img" src={getImageUrl(imgs[imgIdx])} alt={product.productName}
                                    sx={{ width: '100%', height: '100%', objectFit: 'contain', p: 3, animation: `${fadeInImage} 450ms ease` }} />
                                {imgs.length > 1 && (
                                    <>
                                        <IconButton onClick={() => setImgIdx(i => (i - 1 + imgs.length) % imgs.length)}
                                            sx={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', bgcolor: 'rgba(255,255,255,0.92)', boxShadow: 2, '&:hover': { bgcolor: '#fff' } }}>
                                            <ChevronLeft size={18} />
                                        </IconButton>
                                        <IconButton onClick={() => setImgIdx(i => (i + 1) % imgs.length)}
                                            sx={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', bgcolor: 'rgba(255,255,255,0.92)', boxShadow: 2, '&:hover': { bgcolor: '#fff' } }}>
                                            <ChevronRight size={18} />
                                        </IconButton>
                                    </>
                                )}
                            </>
                        ) : (
                            <PackageOpen size={80} strokeWidth={0.8} style={{ color: '#cbd5e1' }} />
                        )}
                        {disc && (
                            <Box sx={{
                                position: 'absolute', top: 14, left: 14, bgcolor: '#ef4444', color: '#fff',
                                fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 13, fontWeight: 800,
                                borderRadius: 1.5, px: 1.5, py: 0.5, boxShadow: '0 3px 8px rgba(0,0,0,0.2)',
                                animation: `${popIn} 550ms ease 200ms both`
                            }}>
                                {disc} OFF
                            </Box>
                        )}
                    </Box>
                </Box>

                {/* ── RIGHT: Info ── */}
                <Box sx={{ animation: `${slideInRight} 550ms ease 100ms both` }}>
                    <Box sx={{ display: 'flex', gap: 1, mb: 1.25, flexWrap: 'wrap', alignItems: 'center' }}>
                        {product.category && (
                            <Chip label={product.category} size="small" sx={{ bgcolor: '#0085db10', color: '#0085db', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif" }} />
                        )}
                        <Chip label={product.isAvailable ? 'In Stock' : 'Out of Stock'} size="small"
                            sx={{ bgcolor: product.isAvailable ? '#10b98115' : '#ef444415', color: product.isAvailable ? '#10b981' : '#ef4444', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif" }} />
                        {user?.role === 'CEO' && product.isRefilled && (
                            <Chip label="Refilled" size="small" sx={{ bgcolor: '#10b98120', color: '#10b981', fontWeight: 700, border: '1px solid #10b98140', fontFamily: "'Plus Jakarta Sans', sans-serif" }} />
                        )}
                    </Box>

                    <Typography variant="h4" sx={{
                        fontWeight: 800, color: '#0f172a', fontFamily: "'Plus Jakarta Sans', sans-serif",
                        lineHeight: 1.25, mb: 1.5, fontSize: { xs: '1.4rem', md: '1.85rem' }
                    }}>
                        {product.productName}
                    </Typography>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2.5 }}>
                        <Avatar sx={{ width: 34, height: 34, fontSize: 14, bgcolor: '#0085db20', color: '#0085db', fontWeight: 700 }}>
                            {product.supplier?.name?.charAt(0) || 'S'}
                        </Avatar>
                        <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: '#374151', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                {product.supplier?.name || '—'}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                {product.supplier?.email || ''}{product.supplier?.phone ? ` · ${product.supplier.phone}` : ''}
                            </Typography>
                        </Box>
                    </Box>

                    <Divider sx={{ mb: 2.5 }} />

                    {/* Price */}
                    <Box sx={{ mb: 2.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, flexWrap: 'wrap' }}>
                            {disc && (
                                <Typography sx={{ fontSize: '1.15rem', fontWeight: 800, color: '#ef4444', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                    {disc}
                                </Typography>
                            )}
                            <Typography sx={{ fontSize: { xs: '1.75rem', md: '2.1rem' }, fontWeight: 800, color: '#0f172a', fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.5px' }}>
                                {fmt(product.totalPrice || product.offerPrice || product.mrpPrice)}
                            </Typography>
                        </Box>
                        {product.mrpPrice && Number(product.totalPrice) < Number(product.mrpPrice) && (
                            <Typography variant="body2" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                M.R.P.: <Box component="span" sx={{ textDecoration: 'line-through' }}>{fmt(product.mrpPrice)}</Box>
                            </Typography>
                        )}
                        <Typography variant="caption" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                            Inclusive of all taxes · per {product.unit || 'unit'}
                        </Typography>
                    </Box>

                    {/* Feature badges */}
                    {badges.length > 0 && (
                        <Box sx={{
                            display: 'flex', flexWrap: 'wrap', gap: 2, py: 2, mb: 2.5,
                            borderTop: '1px solid #f1f5f9', borderBottom: '1px solid #f1f5f9'
                        }}>
                            {badges.map((b, i) => {
                                const Icon = b.icon;
                                return (
                                    <Box key={i} sx={{
                                        display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', minWidth: 76,
                                        animation: `${fadeInUp} 450ms ease ${i * 90}ms both`
                                    }}>
                                        <Box sx={{ width: 38, height: 38, borderRadius: '50%', bgcolor: '#0085db10', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 0.5 }}>
                                            <Icon size={18} style={{ color: '#0085db' }} />
                                        </Box>
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 11, lineHeight: 1.2 }}>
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

                    {/* Desktop actions */}
                    <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 1.5, mb: 3 }}>
                        {!product.isAvailable && user?.role !== 'CEO' ? (
                            <Button variant="outlined" onClick={() => handleSubscribeRefill(product.id)}
                                sx={{ textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", borderRadius: 2, px: 3 }}>
                                Get Notify
                            </Button>
                        ) : (
                            <>
                                <Button variant="contained" disabled={!product.isAvailable || adding} onClick={() => addToCart(product)}
                                    startIcon={cartItem ? <Check size={16} /> : <ShoppingCart size={16} />}
                                    sx={{
                                        textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        bgcolor: cartItem ? '#10b981' : '#0085db', borderRadius: 2, px: 3, py: 1.1,
                                        '&:hover': { bgcolor: cartItem ? '#059669' : '#006bb3' },
                                        '&.Mui-disabled': { bgcolor: '#f1f5f9', color: '#94a3b8' }
                                    }}>
                                    {cartItem ? `In Cart (${cartItem.quantity})` : 'Add to Cart'}
                                </Button>
                                <Button variant="contained" disabled={!product.isAvailable} onClick={() => riseToPR(product)}
                                    startIcon={<FileText size={16} />}
                                    sx={{
                                        textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif",
                                        bgcolor: '#7c3aed', borderRadius: 2, px: 3, py: 1.1,
                                        '&:hover': { bgcolor: '#6d28d9' },
                                        '&.Mui-disabled': { bgcolor: '#f1f5f9', color: '#94a3b8' }
                                    }}>
                                    Raise to PR
                                </Button>
                            </>
                        )}
                    </Box>

                    {/* Details grid */}
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, mb: 2.5 }}>
                        {[
                            ['SKU', product.sku || '—'],
                            ['Unit', product.unit || '—'],
                            ['Min Order', product.minOrderQty ? `${product.minOrderQty} ${product.unit || 'units'}` : '—'],
                        ].map(([label, val]) => (
                            <Box key={label} sx={{ bgcolor: '#fff', border: '1px solid #f1f5f9', borderRadius: 2, p: 1.5 }}>
                                <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'block', mb: 0.25 }}>{label}</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 700, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{val}</Typography>
                            </Box>
                        ))}
                    </Box>

                    {/* Description */}
                    {product.description && (
                        <Box sx={{ mb: 2.5 }}>
                            <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'block', mb: 0.75, textTransform: 'uppercase', letterSpacing: '0.4px', fontWeight: 700 }}>
                                About this item
                            </Typography>
                            <Typography variant="body2" sx={{ color: '#374151', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.7 }}>
                                {product.description}
                            </Typography>
                        </Box>
                    )}

                    {Array.isArray(product.paymentTerms) && product.paymentTerms.length > 0 && (
                        <Box sx={{ mb: 2.5 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
                                <CreditCard size={14} style={{ color: '#0085db' }} />
                                <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'uppercase', letterSpacing: '0.4px', fontWeight: 700 }}>Payment Terms</Typography>
                            </Box>
                            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                                {product.paymentTerms.map((t, i) => (
                                    <Typography key={i} component="li" variant="body2" sx={{ color: '#374151', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.7 }}>{t}</Typography>
                                ))}
                            </Box>
                        </Box>
                    )}

                    {Array.isArray(product.termsAndConditions) && product.termsAndConditions.length > 0 && (
                        <Box sx={{ mb: 2.5 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
                                <FileText size={14} style={{ color: '#0085db' }} />
                                <Typography variant="caption" sx={{ color: '#94a3b8', fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'uppercase', letterSpacing: '0.4px', fontWeight: 700 }}>Terms & Conditions</Typography>
                            </Box>
                            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                                {product.termsAndConditions.map((t, i) => (
                                    <Typography key={i} component="li" variant="body2" sx={{ color: '#374151', fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.7 }}>{t}</Typography>
                                ))}
                            </Box>
                        </Box>
                    )}

                    {product.expectedDeliveryDays && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, bgcolor: '#f0f9ff', borderRadius: 1.5, p: 1.5 }}>
                            <CalendarClock size={16} style={{ color: '#0085db' }} />
                            <Typography variant="body2" sx={{ color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600 }}>
                                Get it by {getExpectedDeliveryDate(product.expectedDeliveryDays)}
                            </Typography>
                        </Box>
                    )}
                </Box>
            </Box>

            {/* ── Similar Products ── */}
            {similarProducts.length > 0 && (
                <Box sx={{ maxWidth: 1300, mx: 'auto', px: { xs: 2, md: 4 }, mt: { xs: 2, md: 4 } }}>
                    <Divider sx={{ mb: 3 }} />
                    <Typography variant="h6" sx={{ fontWeight: 800, color: '#0f172a', fontFamily: "'Plus Jakarta Sans', sans-serif", mb: 2 }}>
                        Similar Products
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', pb: 2, '&::-webkit-scrollbar': { height: 6 }, '&::-webkit-scrollbar-thumb': { bgcolor: '#cbd5e1', borderRadius: 3 } }}>
                        {similarProducts.map((sp, i) => {
                            const spImgs = Array.isArray(sp.images) ? sp.images : [];
                            const spDisc = discountLabel(sp);
                            return (
                                <Box key={sp.id} onClick={() => navigate(`/product_view/${sp.id}`)}
                                    sx={{
                                        minWidth: 200, maxWidth: 200, bgcolor: '#fff', borderRadius: 2.5, border: '1px solid #f1f5f9',
                                        boxShadow: '0 1px 6px rgba(0,0,0,0.06)', cursor: 'pointer', flexShrink: 0,
                                        transition: 'all 0.3s', animation: `${fadeInUp} 450ms ease ${i * 60}ms both`,
                                        '&:hover': { boxShadow: '0 8px 24px rgba(0,133,219,0.15)', transform: 'translateY(-3px)', borderColor: '#0085db40' }
                                    }}>
                                    <Box sx={{ position: 'relative', height: 130, bgcolor: '#f8fafc', borderRadius: '10px 10px 0 0', overflow: 'hidden' }}>
                                        {spImgs.length > 0 ? (
                                            <Box component="img" src={getImageUrl(spImgs[0])} alt={sp.productName}
                                                sx={{ width: '100%', height: '100%', objectFit: 'contain', p: 1 }} />
                                        ) : (
                                            <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <PackageOpen size={36} strokeWidth={0.8} style={{ color: '#cbd5e1' }} />
                                            </Box>
                                        )}
                                        {spDisc && (
                                            <Box sx={{ position: 'absolute', top: 6, left: 6, bgcolor: '#ef4444', color: '#fff', fontSize: 10, fontWeight: 700, borderRadius: 1, px: 0.75, py: 0.2, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                                {spDisc}
                                            </Box>
                                        )}
                                    </Box>
                                    <Box sx={{ p: 1.5 }}>
                                        <Typography variant="body2" sx={{
                                            fontWeight: 700, color: '#1e293b', fontFamily: "'Plus Jakarta Sans', sans-serif",
                                            fontSize: 12.5, lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', mb: 0.5
                                        }}>
                                            {sp.productName}
                                        </Typography>
                                        <Typography variant="body2" sx={{ fontWeight: 800, color: '#10b981', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                            {fmt(sp.totalPrice || sp.offerPrice || sp.mrpPrice)}
                                        </Typography>
                                        {sp.expectedDeliveryDays && (
                                            <Typography variant="caption" sx={{ color: '#64748b', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 10.5 }}>
                                                Get it by {getExpectedDeliveryDate(sp.expectedDeliveryDays)}
                                            </Typography>
                                        )}
                                    </Box>
                                </Box>
                            );
                        })}
                    </Box>
                </Box>
            )}

            {/* ── Mobile/Tablet sticky action bar ── */}
            <Box sx={{
                display: { xs: 'flex', md: 'none' },
                position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 20,
                bgcolor: '#fff', borderTop: '1px solid #e2e8f0', p: 1.5, gap: 1.25,
                boxShadow: '0 -4px 16px rgba(0,0,0,0.08)'
            }}>
                {!product.isAvailable ? (
                    <Button fullWidth variant="outlined" onClick={() => handleSubscribeRefill(product.id)}
                        sx={{ textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif", borderRadius: 2 }}>
                        Get Notify
                    </Button>
                ) : (
                    <>
                        <Button fullWidth variant="contained" disabled={!product.isAvailable || adding} onClick={() => addToCart(product)}
                            startIcon={cartItem ? <Check size={15} /> : <ShoppingCart size={15} />}
                            sx={{
                                textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif",
                                bgcolor: cartItem ? '#10b981' : '#0085db', borderRadius: 2,
                                '&.Mui-disabled': { bgcolor: '#f1f5f9', color: '#94a3b8' }
                            }}>
                            {cartItem ? `In Cart (${cartItem.quantity})` : 'Add to Cart'}
                        </Button>
                        <Button fullWidth variant="contained" disabled={!product.isAvailable} onClick={() => riseToPR(product)}
                            startIcon={<FileText size={15} />}
                            sx={{
                                textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif",
                                bgcolor: '#7c3aed', borderRadius: 2,
                                '&.Mui-disabled': { bgcolor: '#f1f5f9', color: '#94a3b8' }
                            }}>
                            Raise to PR
                        </Button>
                    </>
                )}
            </Box>
        </Box>
    );
};

export default ProductView;
