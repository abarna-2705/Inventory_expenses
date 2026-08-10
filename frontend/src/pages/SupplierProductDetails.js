import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import React from "react";
import {
    Box,
    Grid,
    Typography,
    Divider,
    Table,
    TableHead,
    TableRow,
    TableCell,
    TableBody,
    TableContainer,
    Paper,
    Button, Chip,
    Collapse, IconButton
} from "@mui/material";
import { authAPI } from "../services/api";
import SupplierPageHeader from "../components/Supplier/SupplierPageHeader";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import StoreIcon from "@mui/icons-material/Store";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import AssignmentReturnIcon from "@mui/icons-material/AssignmentReturn";
import LocalAtmIcon from "@mui/icons-material/LocalAtm";

const SupplierProductDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [product, setProduct] = useState(null);
    const [expandedQuoteId, setExpandedQuoteId] = useState(null);
    const [expandedItemId, setExpandedItemId] = useState(null);
    const baseUrl = process.env.REACT_APP_API_URL?.replace('/api', '') || 'https://api.inventory.indianrailwayads.com';

    const parseJSON = (val) => {
        if (!val) return null;
        if (typeof val === 'object') return val;
        try { return JSON.parse(val); } catch { return null; }
    };

    useEffect(() => {
        const fetchProduct = async () => {
            try {
                const response = await authAPI.getSupplierProductDetails(id);
                if (response.data.success) {
                    setProduct(response.data.data);
                } else {
                    console.error("Failed to fetch product:", response.data.message);
                    navigate("/supplier_delivered_products");
                }
            } catch (error) {
                console.error("Error fetching product details:", error);
                navigate("/supplier_delivered_products");
            }
        };
        fetchProduct();
    }, [id, navigate]);

    if (!product) return <Typography sx={{ p: 4 }}>Loading details...</Typography>;

    const formatDateTime = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const quoteDocument = parseJSON(product.purchaseRequest?.quoteDocument);
    const quotes = quoteDocument?.quotes || [];
    const receivedProducts = product.purchaseOrder?.receivedProducts || [];

    const showIGST = (product.purchaseOrder?.items || []).some((item) => {
        const df = parseJSON(item.dynamicFields) || {};
        return df.IGST || Number(item.igstAmount) > 0;
    });

    const showCGSTSGST = (product.purchaseOrder?.items || []).some((item) => {
        const df = parseJSON(item.dynamicFields) || {};
        return df.CGST || df.SGST || Number(item.cgstAmount) > 0 || Number(item.sgstAmount) > 0;
    });

    const showDiscountWithTax = (product.purchaseOrder?.items || []).some(
        (item) => Number(item.taxDiscountAmount) > 0
    );
    const showDiscountWithoutTax = (product.purchaseOrder?.items || []).some(
        (item) => Number(item.discountAmount) > 0
    );

    const showExtraWithTax = (product.purchaseOrder?.items || []).some(
        (item) => Number(item.taxExtraChargeAmount) > 0
    );
    const showExtraWithoutTax = (product.purchaseOrder?.items || []).some(
        (item) => Number(item.extraChargeAmount) > 0
    );

    const discountColSpan =
        (showDiscountWithTax ? 1 : 0) +
        (showDiscountWithoutTax ? 1 : 0);

    const extraChargeColSpan =
        (showExtraWithTax ? 1 : 0) +
        (showExtraWithoutTax ? 1 : 0);

    const formatCurrency = (amount) => {
        return "Rs. " + Number(amount || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    return (
        <Box p={3} position="relative">
            <SupplierPageHeader
                title="Product Details"
                subtitle={`Viewing details for: ${product.purchaseOrder?.poNumber || 'N/A'}`}
                icon="/assets/products.svg"
                backPath="/supplier_delivered_products"
            />

            <Paper elevation={0} sx={{ mt: 3, mb: 4, borderRadius: '16px', border: '1px solid rgba(145, 158, 171, 0.2)', backgroundColor: 'white', overflow: 'hidden' }}>
                <Box sx={{ p: { xs: 2, md: 3 } }}>
                    <Grid container spacing={3}>
                        <Grid item xs={12} sm={6} md={3}>
                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>PR Number</Typography>
                            <Typography variant="body1" sx={{ fontWeight: 700, color: '#2A3547' }}>{product.purchaseRequest?.prNumber || 'N/A'}</Typography>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>PO Number</Typography>
                            <Typography variant="body1" sx={{ fontWeight: 700, color: '#2A3547' }}>{product.purchaseOrder?.poNumber || 'N/A'}</Typography>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>Ordered Date</Typography>
                            <Typography variant="body1" sx={{ fontWeight: 700, color: '#2A3547' }}>{product.purchaseOrder?.orderDate || 'N/A'}</Typography>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>Delivered Date</Typography>
                            <Typography variant="body1" sx={{ fontWeight: 700, color: '#2A3547' }}>{formatDateTime(product.delivered_at)}</Typography>
                        </Grid>

                        <Divider sx={{ gridColumn: '1 / -1', my: 1, display: { xs: 'none', md: 'block' } }} />

                        <Grid item xs={12} md={6}>
                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 1 }}>Order By</Typography>
                            <Box sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: '12px' }}>
                                <Typography variant="body1" fontWeight="bold" color="#2A3547">{product.purchaseOrder?.orderedBy?.businessName}</Typography>
                                <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>{product.purchaseOrder?.orderedBy?.address}</Typography>
                                <Typography variant="caption" display="block">
                                    {[product.purchaseOrder?.orderedBy?.city, product.purchaseOrder?.orderedBy?.state, product.purchaseOrder?.orderedBy?.pincode].filter(Boolean).join(', ')}
                                </Typography>
                                <Typography variant="caption" display="block" sx={{ mt: 0.5, fontWeight: 600 }}>GST: {product.purchaseOrder?.orderedBy?.gstin} | PAN: {product.purchaseOrder?.orderedBy?.pan}</Typography>
                            </Box>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 1 }}>Order To (Supplier)</Typography>
                            <Box sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: '12px' }}>
                                <Typography variant="body1" fontWeight="bold" color="#2A3547">{product.purchaseOrder?.supplier?.name}</Typography>
                                <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>{product.purchaseOrder?.supplier?.address}</Typography>
                                <Typography variant="caption" display="block">
                                    {[product.purchaseOrder?.supplier?.city, product.purchaseOrder?.supplier?.state, product.purchaseOrder?.supplier?.pincode].filter(Boolean).join(', ')}
                                </Typography>
                                <Typography variant="caption" display="block" sx={{ mt: 0.5, fontWeight: 600 }}>GST: {product.purchaseOrder?.supplier?.gstNumber} | PAN: {product.purchaseOrder?.supplier?.panNumber}</Typography>
                            </Box>
                        </Grid>

                        <Grid item xs={12} sm={6}>
                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 0.5 }}>Total Amount</Typography>
                            <Typography variant="h5" sx={{ fontWeight: 800, color: '#0085db' }}>
                                ₹{product.purchaseOrder?.items?.[0]?.totalAmount ?? '0.00'}
                            </Typography>
                        </Grid>

                        <Grid item xs={12} sm={6} sx={{ display: 'flex', flexDirection: 'column', alignItems: { sm: 'flex-end' } }}>
                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase', mb: 1 }}>Product Image</Typography>
                            {product.product_image ? (
                                <Button
                                    variant="contained"
                                    size="small"
                                    onClick={() =>
                                        window.open(
                                            `${baseUrl}/${product.product_image?.replace(/^\/?/, "")}`,
                                            "_blank"
                                        )
                                    }
                                    sx={{ borderRadius: '8px', textTransform: 'none', px: 3 }}
                                >
                                    View Image
                                </Button>
                            ) : (
                                <Typography variant="body2" color="textSecondary">No Image Available</Typography>
                            )}
                        </Grid>
                    </Grid>
                </Box>
            </Paper>

            <Divider sx={{ my: 3 }} />

            <Typography variant="h6" mb={2}>Quote Details</Typography>

            {quotes.length > 0 ? (
                <TableContainer component={Paper}>
                    <Table size="small">
                        <TableHead>
                            <TableRow sx={{ '& .MuiTableCell-head': { backgroundColor: '#0085db', color: 'white', fontWeight: 700 } }}>
                                <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>#</TableCell>
                                <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Supplier Name</TableCell>
                                <TableCell align="right" sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Quote Price</TableCell>
                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Approved Price</TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Reason</TableCell>
                                <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Status</TableCell>
                                <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: 40 }}></TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {quotes.map((quote, index) => {
                                const isExpanded = expandedQuoteId === index;
                                return (
                                    <React.Fragment key={index}>
                                        <TableRow sx={{ bgcolor: quote.status === 'CEO_APPROVED' ? '#f0fdf4' : 'inherit' }}>
                                            <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{quote.quoteNumber}</TableCell>
                                            <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{quote.supplierName || '-'}</TableCell>
                                            <TableCell align="right" sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>₹{Number(quote.price || 0).toLocaleString('en-IN')}</TableCell>
                                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                {quote.ceoApprovedPrice
                                                    ? `₹${Number(quote.ceoApprovedPrice).toLocaleString('en-IN')}`
                                                    : quote.approverApprovedPrice
                                                        ? `₹${Number(quote.approverApprovedPrice).toLocaleString('en-IN')}`
                                                        : '-'}
                                            </TableCell>
                                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                {quote.ceoApprovalReason || quote.approverApprovalReason || '-'}
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={quote.status === 'CEO_APPROVED' ? 'Selected' : 'Not Selected'}
                                                    color={quote.status === 'CEO_APPROVED' ? 'success' : 'default'}
                                                    size="small"
                                                />
                                            </TableCell>
                                            <TableCell sx={{ display: { xs: 'table-cell', md: 'none' } }}>
                                                <IconButton size="small" onClick={() => setExpandedQuoteId(isExpanded ? null : index)}>
                                                    {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                                                </IconButton>
                                            </TableCell>
                                        </TableRow>
                                        <TableRow sx={{ display: { xs: isExpanded ? 'table-row' : 'none', md: 'none' } }}>
                                            <TableCell colSpan={7} sx={{ p: 0, borderBottom: 'none' }}>
                                                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                    <Box sx={{ p: 2, backgroundColor: '#f9fbff' }}>
                                                        <Grid container spacing={2}>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Approved Price</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                    {quote.ceoApprovedPrice
                                                                        ? `₹${Number(quote.ceoApprovedPrice).toLocaleString('en-IN')}`
                                                                        : quote.approverApprovedPrice
                                                                            ? `₹${Number(quote.approverApprovedPrice).toLocaleString('en-IN')}`
                                                                            : '-'}
                                                                </Typography>
                                                            </Grid>
                                                            <Grid item xs={12}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Reason</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                    {quote.ceoApprovalReason || quote.approverApprovalReason || '-'}
                                                                </Typography>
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
            ) : (
                <Typography variant="body2" color="textSecondary">No quote details available</Typography>
            )}

            <Divider sx={{ my: 3 }} />

            {/* Items Table */}
            <Typography variant="h6">Purchase Ordered Items</Typography>

            <TableContainer>
                <Table size="small" sx={{ minWidth: { xs: 400, md: 800 } }}>
                    <TableHead>
                        <TableRow sx={{ '& .MuiTableCell-head': { backgroundColor: '#0085db', color: 'white !important', fontWeight: 700 } }}>
                            <TableCell rowSpan={2} sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' }, px: { xs: 2 } }}>Item Name</TableCell>
                            <TableCell rowSpan={2} align="right" sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Quantity</TableCell>
                            <TableCell rowSpan={2} align="right" sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Unit Price</TableCell>
                            <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>GST%</TableCell>

                            {/* Tax columns */}
                            {showCGSTSGST && (
                                <>
                                    <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>CGST</TableCell>
                                    <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>SGST</TableCell>
                                </>
                            )}

                            {showIGST && (
                                <TableCell rowSpan={2} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>IGST</TableCell>
                            )}

                            {discountColSpan > 0 && (
                                <TableCell align="center" colSpan={discountColSpan} sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                    Discount
                                </TableCell>
                            )}

                            {extraChargeColSpan > 0 && (
                                <TableCell align="center" colSpan={extraChargeColSpan} sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                    Extra Charges
                                </TableCell>
                            )}

                            <TableCell rowSpan={2} align="right" sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                Total Amount
                            </TableCell>
                            <TableCell rowSpan={2} sx={{ display: { xs: 'table-cell', md: 'none' }, width: 40, px: { xs: 2 } }}></TableCell>
                        </TableRow>
                        <TableRow>
                            {showDiscountWithTax && (
                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>With Tax</TableCell>
                            )}
                            {showDiscountWithoutTax && (
                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Without Tax</TableCell>
                            )}

                            {showExtraWithTax && (
                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>With Tax</TableCell>
                            )}
                            {showExtraWithoutTax && (
                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>Without Tax</TableCell>
                            )}
                        </TableRow>

                    </TableHead>


                    <TableBody>
                        {(product?.purchaseOrder?.items || []).map((item, idx) => {
                            const receives = receivedProducts.filter(
                                (p) =>
                                    p.po_item_id === item.id &&
                                    p.po_id === product.purchaseOrder?.id
                            );

                            const receivedQty =
                                product.po_item_id === item.id && product.status === "DELIVERED"
                                    ? Number(product.received_qty || 0)
                                    : 0;

                            const pendingQty = Math.max(item.quantity - receivedQty, 0);
                            const isExpanded = expandedItemId === idx;
                            const isFullyReceived = item.quantity === receivedQty;
                            return (
                                <React.Fragment key={idx}>
                                    <TableRow
                                        sx={{
                                            backgroundColor: isFullyReceived ? "#e8f5e9" : "#ffebee"
                                        }}>
                                        <TableCell sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' }, px: { xs: 2 } }}>{item.itemDescription}</TableCell>
                                        <TableCell align="right" sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                            {item.quantity}

                                            <Typography
                                                variant="caption"
                                                sx={{ display: "block", color: "green" }}
                                            >
                                                ✔ Received: {receivedQty}
                                            </Typography>

                                            {pendingQty > 0 && (
                                                <Typography
                                                    variant="caption"
                                                    sx={{ display: "block", color: "red" }}
                                                >
                                                    ✖ Pending: {pendingQty}
                                                </Typography>
                                            )}
                                        </TableCell>
                                        <TableCell align="right" sx={{ fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{formatCurrency(item.unitPrice)}</TableCell>
                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{item.gstRate}%</TableCell>

                                        {showCGSTSGST && (
                                            <>
                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency((parseJSON(item.dynamicFields) || {}).CGST || item.cgstAmount || 0)}</TableCell>
                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency((parseJSON(item.dynamicFields) || {}).SGST || item.sgstAmount || 0)}</TableCell>
                                            </>
                                        )}

                                        {showIGST && (
                                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{formatCurrency((parseJSON(item.dynamicFields) || {}).IGST || item.igstAmount || 0)}</TableCell>
                                        )}

                                        {/* Discount */}
                                        {showDiscountWithTax && (
                                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                {formatCurrency(item.taxDiscountAmount || 0)}
                                            </TableCell>
                                        )}
                                        {showDiscountWithoutTax && (
                                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                {formatCurrency(item.discountAmount || 0)}
                                            </TableCell>
                                        )}

                                        {/* Extra Charges */}
                                        {showExtraWithTax && (
                                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                {formatCurrency(item.taxExtraChargeAmount || 0)}
                                            </TableCell>
                                        )}
                                        {showExtraWithoutTax && (
                                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                {formatCurrency(item.extraChargeAmount || 0)}
                                            </TableCell>
                                        )}

                                        <TableCell align="right" sx={{ fontWeight: 700, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                            {formatCurrency(item.totalAmount || 0)}
                                        </TableCell>
                                        <TableCell sx={{ display: { xs: 'table-cell', md: 'none', px: { xs: 2 } } }}>
                                            <IconButton size="small" onClick={() => setExpandedItemId(isExpanded ? null : idx)}>
                                                {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                                            </IconButton>
                                        </TableCell>
                                    </TableRow>

                                    {/* Mobile Expanded Row */}
                                    <TableRow sx={{ display: { xs: isExpanded ? 'table-row' : 'none', md: 'none' } }}>
                                        <TableCell colSpan={showCGSTSGST ? 8 : 6} sx={{ p: 0, borderBottom: 'none' }}>
                                            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                <Box sx={{ p: 2, backgroundColor: '#f9fbff' }}>
                                                    <Grid container spacing={2}>
                                                        <Grid item xs={6}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>GST Rate</Typography>
                                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.gstRate}%</Typography>
                                                        </Grid>
                                                        {showIGST && (
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>IGST</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency((parseJSON(item.dynamicFields) || {}).IGST || item.igstAmount || 0)}</Typography>
                                                            </Grid>
                                                        )}
                                                        {showCGSTSGST && (
                                                            <>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>CGST</Typography>
                                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency((parseJSON(item.dynamicFields) || {}).CGST || item.cgstAmount || 0)}</Typography>
                                                                </Grid>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>SGST</Typography>
                                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency((parseJSON(item.dynamicFields) || {}).SGST || item.sgstAmount || 0)}</Typography>
                                                                </Grid>
                                                            </>
                                                        )}
                                                        {showDiscountWithTax && (
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Discount (With Tax)</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(item.taxDiscountAmount || 0)}</Typography>
                                                            </Grid>
                                                        )}
                                                        {showDiscountWithoutTax && (
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Discount (W/O Tax)</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(item.discountAmount || 0)}</Typography>
                                                            </Grid>
                                                        )}
                                                        {showExtraWithTax && (
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Extra (With Tax)</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(item.taxExtraChargeAmount || 0)}</Typography>
                                                            </Grid>
                                                        )}
                                                        {showExtraWithoutTax && (
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Extra (W/O Tax)</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(item.extraChargeAmount || 0)}</Typography>
                                                            </Grid>
                                                        )}
                                                    </Grid>
                                                </Box>
                                            </Collapse>
                                        </TableCell>
                                    </TableRow>

                                    <TableRow sx={{ display: { xs: expandedItemId === idx ? 'table-row' : 'none', md: 'table-row' } }}>
                                        <TableCell colSpan={showCGSTSGST ? 10 : 8} sx={{ py: 1 }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                                <Typography variant="caption" sx={{ fontWeight: 'bold' }}>
                                                    Remarks:
                                                </Typography>
                                                <Typography variant="caption">
                                                    {item.remarks || 'No remarks'}
                                                </Typography>
                                                <Typography variant="caption" sx={{ fontWeight: 'bold', ml: { md: 2 } }}>
                                                    Purchase Image:
                                                </Typography>
                                                <Typography variant="caption">
                                                    {item.purchaseImage ? (
                                                        <a href={`${baseUrl}/${item.purchaseImage.replace(/^\/?/, "")}`} target="_blank" rel="noopener noreferrer" style={{ color: "#0085db", textDecoration: "underline" }}>
                                                            View Image
                                                        </a>
                                                    ) : 'No image'}
                                                </Typography>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                </React.Fragment>
                            )


                        })}
                    </TableBody>



                </Table>
            </TableContainer>

            {/* Financial Summary */}
            <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
                <Paper sx={{ p: 2, width: 500, borderLeft: '5px solid #0085db', borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
                    {(() => {
                        const items = product.purchaseOrder?.items || [];
                        const totals = items.reduce((acc, it) => {
                            const df = parseJSON(it.dynamicFields) || {};
                            acc.subtotal += (it.amount || (it.quantity * it.unitPrice) || 0);
                            acc.discount += Number(it.discountAmount || 0);
                            acc.extra += Number(it.extraChargeAmount || 0);
                            acc.cgst += Number(df.CGST || it.cgstAmount || 0);
                            acc.sgst += Number(df.SGST || it.sgstAmount || 0);
                            acc.igst += Number(df.IGST || it.igstAmount || 0);
                            acc.net += Number(it.totalAmount || 0);
                            return acc;
                        }, { subtotal: 0, discount: 0, extra: 0, cgst: 0, sgst: 0, igst: 0, net: 0 });

                        return (
                            <Grid container spacing={1}>
                                <Grid item xs={7}><Typography variant="body2" color="textSecondary">Subtotal</Typography></Grid>
                                <Grid item xs={5} textAlign="right"><Typography variant="body2">{formatCurrency(totals.subtotal)}</Typography></Grid>

                                {totals.discount > 0 && (
                                    <>
                                        <Grid item xs={7}><Typography variant="body2" color="textSecondary">Total Discount</Typography></Grid>
                                        <Grid item xs={5} textAlign="right"><Typography variant="body2" color="error">-{formatCurrency(totals.discount)}</Typography></Grid>
                                    </>
                                )}

                                {totals.extra > 0 && (
                                    <>
                                        <Grid item xs={7}><Typography variant="body2" color="textSecondary">Extra Charges</Typography></Grid>
                                        <Grid item xs={5} textAlign="right"><Typography variant="body2" color="success.main">+{formatCurrency(totals.extra)}</Typography></Grid>
                                    </>
                                )}

                                {totals.cgst > 0 && (
                                    <>
                                        <Grid item xs={7}><Typography variant="body2" color="textSecondary">CGST</Typography></Grid>
                                        <Grid item xs={5} textAlign="right"><Typography variant="body2">{formatCurrency(totals.cgst)}</Typography></Grid>
                                        <Grid item xs={7}><Typography variant="body2" color="textSecondary">SGST</Typography></Grid>
                                        <Grid item xs={5} textAlign="right"><Typography variant="body2">{formatCurrency(totals.sgst)}</Typography></Grid>
                                    </>
                                )}

                                {totals.igst > 0 && (
                                    <>
                                        <Grid item xs={7}><Typography variant="body2" color="textSecondary">IGST</Typography></Grid>
                                        <Grid item xs={5} textAlign="right"><Typography variant="body2">{formatCurrency(totals.igst)}</Typography></Grid>
                                    </>
                                )}

                                <Divider sx={{ my: 1 }} />

                                <Grid item xs={7}><Typography variant="h6" color="primary" fontWeight="bold">NET AMOUNT</Typography></Grid>
                                <Grid item xs={5} textAlign="right"><Typography variant="h6" color="primary" fontWeight="bold">{formatCurrency(totals.net)}</Typography></Grid>

                                {(() => {
                                    const totalInWordsObj = parseJSON(product.purchaseOrder?.totalInWords);
                                    if (totalInWordsObj?.show && totalInWordsObj.value) {
                                        return (
                                            <Grid item xs={12} mt={1}>
                                                <Typography variant="caption" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>
                                                    Amount in words: {totalInWordsObj.value}
                                                </Typography>
                                            </Grid>
                                        );
                                    }
                                    return null;
                                })()}
                            </Grid>
                        );
                    })()}
                </Paper>
            </Box>

            <Divider sx={{ my: 3 }} />

            {/* 📦 Product Information (from supplier catalog) */}
            {(() => {
                const catalogProductInfo = parseJSON(product.purchaseOrder?.extra?.catalogProductInfo);
                if (!catalogProductInfo) return null;

                const orderDate = product.purchaseOrder?.orderDate;
                const expectedDeliveryDate = (() => {
                    if (!catalogProductInfo.expectedDeliveryDays || !orderDate) return null;
                    const d = new Date(orderDate);
                    d.setDate(d.getDate() + Number(catalogProductInfo.expectedDeliveryDays));
                    return d;
                })();
                const formatDDMMYYYY = (d) => d ? d.toLocaleDateString('en-GB').replace(/\//g, '-') : null;

                return (
                    <Box sx={{ mb: 3, border: '1px solid #e0e0e0', borderRadius: 2, overflow: 'hidden' }}>
                        <Box sx={{ px: 2, py: 1.25, bgcolor: '#0085db' }}>
                            <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: '14px' }}>
                                Product Information
                            </Typography>
                        </Box>
                        <Grid container spacing={2} sx={{ p: 2 }}>
                            {catalogProductInfo.productName && (
                                <Grid item xs={6} sm={4}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.3 }}>
                                        <Inventory2Icon sx={{ fontSize: 15, color: '#0085db' }} />
                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                                            Product Name
                                        </Typography>
                                    </Box>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{catalogProductInfo.productName}</Typography>
                                </Grid>
                            )}
                            {catalogProductInfo.supplierName && (
                                <Grid item xs={6} sm={4}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.3 }}>
                                        <StoreIcon sx={{ fontSize: 15, color: '#0085db' }} />
                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                                            Supplier Name
                                        </Typography>
                                    </Box>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{catalogProductInfo.supplierName}</Typography>
                                </Grid>
                            )}
                            {catalogProductInfo.expectedDeliveryDays != null && (
                                <Grid item xs={6} sm={4}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.3 }}>
                                        <LocalShippingIcon sx={{ fontSize: 15, color: '#0085db' }} />
                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                                            Expected Delivery
                                        </Typography>
                                    </Box>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                        {catalogProductInfo.expectedDeliveryDays} day(s)
                                        {expectedDeliveryDate && (
                                            <Typography component="span" variant="caption" sx={{ display: 'block', color: '#64748b', fontWeight: 600, mt: 0.2 }}>
                                                by {formatDDMMYYYY(expectedDeliveryDate)}
                                            </Typography>
                                        )}
                                    </Typography>
                                </Grid>
                            )}
                            <Grid item xs={6} sm={4}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.3 }}>
                                    <VerifiedUserIcon sx={{ fontSize: 15, color: '#0085db' }} />
                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                                        Warranty
                                    </Typography>
                                </Box>
                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {catalogProductInfo.warranty
                                        ? `${catalogProductInfo.warrantyValue || ''} ${(catalogProductInfo.warrantyUnit || '').toLowerCase()}${catalogProductInfo.warrantyValue > 1 ? 's' : ''}`.trim()
                                        : 'Not Applicable'}
                                </Typography>
                            </Grid>
                            <Grid item xs={6} sm={4}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.3 }}>
                                    <AssignmentReturnIcon sx={{ fontSize: 15, color: '#0085db' }} />
                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                                        Return Policy
                                    </Typography>
                                </Box>
                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {catalogProductInfo.returnPolicy
                                        ? `${catalogProductInfo.returnPolicyDays || 0} day(s)`
                                        : 'Not Applicable'}
                                </Typography>
                            </Grid>
                            <Grid item xs={6} sm={4}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.3 }}>
                                    <LocalAtmIcon sx={{ fontSize: 15, color: '#0085db' }} />
                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                                        Cash on Delivery
                                    </Typography>
                                </Box>
                                <Chip
                                    label={catalogProductInfo.cashOnDelivery ? 'Available' : 'Not Available'}
                                    size="small"
                                    sx={{
                                        fontWeight: 700, fontSize: '11px',
                                        bgcolor: catalogProductInfo.cashOnDelivery ? '#EBF9F1' : '#FEF2F2',
                                        color: catalogProductInfo.cashOnDelivery ? '#10B981' : '#EF4444',
                                    }}
                                />
                            </Grid>
                        </Grid>
                    </Box>
                );
            })()}

            {/* ================= EXTRA DETAILS SECTION ================= */}
            <Grid container spacing={2} mt={3}>
                {/* ================= LEFT SIDE ================= */}
                <Grid item xs={12} md={6}>

                    {(() => {
                        const extra = product.purchaseOrder?.extra || {};
                        const sections = [
                            { data: parseJSON(extra.termsAndConditions), defaultTitle: "Terms and Conditions" },
                            { data: parseJSON(extra.paymentTerms), defaultTitle: "Payment Terms" },
                            { data: parseJSON(extra.notes), defaultTitle: "Notes" },
                        ];

                        return sections
                            .filter(({ data }) => data && ((Array.isArray(data.items) && data.items.length > 0) || data.content))
                            .map(({ data, defaultTitle }, i) => (
                                <Box key={i} p={1} mb={1}>
                                    <Typography fontWeight={600} fontSize="14px">
                                        {data.title || defaultTitle}
                                    </Typography>
                                    {Array.isArray(data.items) && data.items.map((it, j) => (
                                        <Typography
                                            fontSize="13px"
                                            key={j}
                                            component="div"
                                            dangerouslySetInnerHTML={{ __html: `• ${it.text}` }}
                                        />
                                    ))}
                                    {data.content && (
                                        <Typography
                                            fontSize="13px"
                                            component="div"
                                            dangerouslySetInnerHTML={{ __html: data.content }}
                                        />
                                    )}
                                </Box>
                            ));
                    })()}

                    {/* 🔗 Attachment Section */}
                    {(() => {
                        const attachment = parseJSON(product.purchaseOrder?.extra?.attachment);
                        if (!attachment?.path) return null;
                        return (
                            <Box p={1} mt={1}>
                                <Typography fontWeight={600} fontSize="14px">
                                    {attachment.title || "Attachments"}
                                </Typography>
                                <Typography fontSize="13px">
                                    • <a href={`${baseUrl}/${attachment.path.replace(/^\/?/, "")}`} target="_blank" rel="noreferrer" style={{ color: '#0085db', textDecoration: 'none' }}>
                                        View Attachment
                                    </a>
                                </Typography>
                            </Box>
                        );
                    })()}

                    {/* Additional Info */}
                    {(() => {
                        const additionalInfo = parseJSON(product.purchaseOrder?.extra?.additionalInfo);
                        if (!Array.isArray(additionalInfo) || additionalInfo.length === 0) return null;
                        return (
                            <Box p={1} mb={1}>
                                <Typography fontWeight={600} fontSize="14px">
                                    Additional Info
                                </Typography>
                                {additionalInfo.map((info, i) => (
                                    <Typography
                                        fontSize="13px"
                                        key={i}
                                        component="div"
                                        dangerouslySetInnerHTML={{ __html: `• ${info.label}: ${info.value}` }}
                                    />
                                ))}
                            </Box>
                        );
                    })()}

                </Grid>

                {/* ================= RIGHT SIDE ================= */}
                <Grid item xs={12} md={6}>
                    <Box
                        height="100%"
                        display="flex"
                        alignItems="flex-end"
                        justifyContent="flex-end"
                    >
                        <Box textAlign="right">
                            <Typography fontWeight={600} fontSize="14px">
                                Authorised Signatory
                            </Typography>

                            {(() => {
                                const signature = parseJSON(product.purchaseOrder?.extra?.signature);
                                if (!signature?.path) return null;
                                return (
                                    <img
                                        src={`${baseUrl}/${signature.path.replace(/^\/?/, "")}`}
                                        width={180}
                                        height={60}
                                        alt="signature"
                                        crossOrigin="anonymous"
                                        style={{ marginTop: "4px", objectFit: 'contain' }}
                                    />
                                );
                            })()}
                        </Box>
                    </Box>
                </Grid>

            </Grid>
        </Box>
    );
};

export default SupplierProductDetails;
