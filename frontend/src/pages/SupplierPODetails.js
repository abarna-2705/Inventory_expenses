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
    IconButton,
    Collapse
} from "@mui/material";
import { authAPI } from "../services/api";
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import StoreIcon from '@mui/icons-material/Store';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import AssignmentReturnIcon from '@mui/icons-material/AssignmentReturn';
import LocalAtmIcon from '@mui/icons-material/LocalAtm';

import SupplierPageHeader from "../components/Supplier/SupplierPageHeader";

const SupplierPODetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [purchaseOrders, setPurchaseOrders] = useState(null);
    const [expandedId, setExpandedId] = useState(null);
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    useEffect(() => {
        const fetchPurchaseOrders = async () => {
            try {
                const response = await authAPI.getSupplierPurchaseOrderDetails(id);
                if (response.data.success) {
                    setPurchaseOrders(response.data.data);
                } else {
                    navigate("/supplier_ordered_products");
                }
            } catch (error) {
                navigate("/supplier_ordered_products");
            }
        };
        fetchPurchaseOrders();
    }, [id, navigate]);

    if (!purchaseOrders) return <Typography>Loading...</Typography>;

    // ✅ Helper to parse nested JSON strings
    const parseJSON = (val) => {
        if (!val) return null;
        if (typeof val === 'object') return val;
        try { return JSON.parse(val); } catch { return null; }
    };

    const items = (purchaseOrders.items || []).map(item => ({
        ...item,
        dynamicFields: parseJSON(item.dynamicFields) || {}
    }));

    // ✅ Parse all extra nested fields
    const extra = purchaseOrders.extra || {};
    const termsAndConditions = parseJSON(extra.termsAndConditions);
    const paymentTerms = parseJSON(extra.paymentTerms);
    const notes = parseJSON(extra.notes);
    const attachment = parseJSON(extra.attachment);
    const additionalInfo = parseJSON(extra.additionalInfo);
    const signature = parseJSON(extra.signature);
    const totalInWordsObj = parseJSON(purchaseOrders.totalInWords);
    const catalogProductInfo = parseJSON(extra.catalogProductInfo);

    const catalogExpectedDeliveryDate = (() => {
        if (!catalogProductInfo?.expectedDeliveryDays || !purchaseOrders.orderDate) return null;
        const d = new Date(purchaseOrders.orderDate);
        d.setDate(d.getDate() + Number(catalogProductInfo.expectedDeliveryDays));
        return d;
    })();

    const formatDDMMYYYY = (d) => d ? d.toLocaleDateString('en-GB').replace(/\//g, '-') : null;

    // ✅ Totals
    const totals = items.reduce((acc, item) => {
        acc.amount += Number(item.amount) || 0;
        acc.cgst += Number(item.cgstAmount) || 0;
        acc.sgst += Number(item.sgstAmount) || 0;
        acc.igst += Number(item.igstAmount) || 0;
        acc.discount += Number(item.discountAmount) || 0;
        acc.taxDiscount += Number(item.taxDiscountAmount) || 0;
        acc.extra += Number(item.extraChargeAmount) || 0;
        acc.taxExtra += Number(item.taxExtraChargeAmount) || 0;
        acc.net += Number(item.totalAmount) || 0;
        return acc;
    }, { amount: 0, cgst: 0, sgst: 0, igst: 0, discount: 0, taxDiscount: 0, extra: 0, taxExtra: 0, net: 0 });

    const isSameState = purchaseOrders.orderedBy?.state?.toLowerCase() === purchaseOrders.supplier?.state?.toLowerCase();

    const showIGST = !isSameState && totals.igst > 0;
    const showCGSTSGST = isSameState || totals.cgst > 0;
    const showDiscount = totals.discount > 0 || totals.taxDiscount > 0;
    const showExtra = totals.extra > 0 || totals.taxExtra > 0;

    const formatCurrency = (val) =>
        `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    return (
        <Box p={3} position="relative">
            <SupplierPageHeader
                title="Purchase Order Details"
                subtitle={`Viewing details for PO: ${purchaseOrders.poNumber}`}
                icon="/assets/products.svg"
                backPath="/supplier_ordered_products"
            />

            {/* ── PO Info ── */}
            <Grid container spacing={2} mt={2}>
                <Grid item xs={6}>
                    <Typography fontWeight={700}>PO Number:</Typography>
                    <Typography>{purchaseOrders.poNumber}</Typography>
                </Grid>
                <Grid item xs={6}>
                    <Typography fontWeight={700}>Ordered Date:</Typography>
                    <Typography>
                        {purchaseOrders.orderDate
                            ? new Date(purchaseOrders.orderDate).toLocaleDateString('en-GB').replace(/\//g, '-')
                            : '—'}
                    </Typography>
                </Grid>
                <Grid item xs={6}>
                    <Typography fontWeight={700}>Status:</Typography>
                    <Chip
                        label={purchaseOrders.status}
                        size="small"
                        sx={{ mt: 0.5, fontWeight: 700 }}
                        color={purchaseOrders.status === 'APPROVED' ? 'success' : purchaseOrders.status === 'PENDING' ? 'warning' : 'default'}
                    />
                </Grid>
                <Grid item xs={6}>
                    <Typography fontWeight={700}>Expected Delivery:</Typography>
                    {/* <Typography>{purchaseOrders.expectedDeliveryDate || 'N/A'}</Typography> */}
                    <Typography>
                        {purchaseOrders.expectedDeliveryDate
                            ? new Date(purchaseOrders.expectedDeliveryDate).toLocaleDateString('en-GB').replace(/\//g, '-')
                            : '—'}
                    </Typography>
                </Grid>

                <Grid item xs={6}>
                    <Typography fontWeight={700}>Order By:</Typography>
                    <Typography fontWeight={600}>{purchaseOrders.orderedBy?.businessName}</Typography>
                    <Typography variant="body2">{purchaseOrders.orderedBy?.address}</Typography>
                    <Typography variant="body2">{purchaseOrders.orderedBy?.city}, {purchaseOrders.orderedBy?.state} - {purchaseOrders.orderedBy?.pincode}</Typography>
                    <Typography variant="body2">GST No: {purchaseOrders.orderedBy?.gstin || 'N/A'}</Typography>
                    <Typography variant="body2">PAN No: {purchaseOrders.orderedBy?.pan || 'N/A'}</Typography>
                </Grid>

                <Grid item xs={6}>
                    <Typography fontWeight={700}>Order To:</Typography>
                    <Typography fontWeight={600}>{purchaseOrders.supplier?.name}</Typography>
                    <Typography variant="body2">{purchaseOrders.supplier?.address}</Typography>
                    <Typography variant="body2">{purchaseOrders.supplier?.city}, {purchaseOrders.supplier?.state} - {purchaseOrders.supplier?.pincode || purchaseOrders.supplier?.pinCode}</Typography>
                    <Typography variant="body2">GST No: {purchaseOrders.supplier?.gstNumber || 'N/A'}</Typography>
                    <Typography variant="body2">PAN No: {purchaseOrders.supplier?.panNumber || 'N/A'}</Typography>
                </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            {/* ── Items Table ── */}
            <Typography variant="h6" fontWeight={700} mb={1}>Items</Typography>
            <TableContainer component={Paper} sx={{ mt: 1 }}>
                <Table size="small">
                    <TableHead>
                        <TableRow sx={{ '& .MuiTableCell-head': { backgroundColor: '#0085db', color: 'white', fontWeight: 700 } }}>
                            <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>#</TableCell>
                            <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Item Name</TableCell>
                            <TableCell align="right" sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Qty</TableCell>
                            <TableCell align="right" sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Unit Price</TableCell>
                            <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>GST%</TableCell>
                            {showCGSTSGST && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>CGST</TableCell>}
                            {showCGSTSGST && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>SGST</TableCell>}
                            {showIGST && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>IGST</TableCell>}
                            {showDiscount && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>Discount</TableCell>}
                            {showExtra && <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>Extra Charges</TableCell>}
                            <TableCell align="right" sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>Total Amount</TableCell>
                            <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: 40 }}></TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {items.map((item, index) => (
                            <React.Fragment key={index}>
                                <TableRow hover sx={{ '&:hover': { backgroundColor: '#f8faff' } }}>
                                    <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{index + 1}</TableCell>
                                    <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{item.itemDescription}</TableCell>
                                    <TableCell align="right" sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{item.quantity}</TableCell>
                                    <TableCell align="right" sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{formatCurrency(item.unitPrice)}</TableCell>
                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>{item.gstRate}%</TableCell>
                                    {/* ✅ Use parsed dynamicFields */}
                                    {showCGSTSGST && (
                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                            {formatCurrency(item.dynamicFields?.CGST || item.cgstAmount)}
                                        </TableCell>
                                    )}
                                    {showCGSTSGST && (
                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                            {formatCurrency(item.dynamicFields?.SGST || item.sgstAmount)}
                                        </TableCell>
                                    )}
                                    {showIGST && (
                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                            {formatCurrency(item.dynamicFields?.IGST || item.igstAmount)}
                                        </TableCell>
                                    )}
                                    {showDiscount && (
                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                            {formatCurrency(item.discountAmount)}
                                        </TableCell>
                                    )}
                                    {showExtra && (
                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                            {formatCurrency(item.extraChargeAmount)}
                                        </TableCell>
                                    )}
                                    <TableCell align="right" sx={{ fontWeight: 700, py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                                        {formatCurrency(item.totalAmount)}
                                    </TableCell>
                                    <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, py: 1.5 }}>
                                        <IconButton size="small" onClick={() => setExpandedId(expandedId === index ? null : index)}>
                                            {expandedId === index ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                                        </IconButton>
                                    </TableCell>
                                </TableRow>

                                <TableRow sx={{ display: { xs: expandedId === index ? 'table-row' : 'none', md: 'none' } }}>
                                    <TableCell colSpan={6} sx={{ p: 0, borderBottom: 'none' }}>
                                        <Collapse in={expandedId === index} timeout="auto" unmountOnExit>
                                            <Box sx={{ p: 2, backgroundColor: '#f9fbff' }}>
                                                <Grid container spacing={2}>
                                                    <Grid item xs={6}>
                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>GST Rate</Typography>
                                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.gstRate}%</Typography>
                                                    </Grid>
                                                    {showCGSTSGST && (
                                                        <>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>CGST</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(item.dynamicFields?.CGST || item.cgstAmount)}</Typography>
                                                            </Grid>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>SGST</Typography>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(item.dynamicFields?.SGST || item.sgstAmount)}</Typography>
                                                            </Grid>
                                                        </>
                                                    )}
                                                    {showIGST && (
                                                        <Grid item xs={6}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>IGST</Typography>
                                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(item.dynamicFields?.IGST || item.igstAmount)}</Typography>
                                                        </Grid>
                                                    )}
                                                    {showDiscount && (
                                                        <Grid item xs={6}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Discount</Typography>
                                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(item.discountAmount)}</Typography>
                                                        </Grid>
                                                    )}
                                                    {showExtra && (
                                                        <Grid item xs={6}>
                                                            <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Extra Charges</Typography>
                                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatCurrency(item.extraChargeAmount)}</Typography>
                                                        </Grid>
                                                    )}
                                                </Grid>
                                            </Box>
                                        </Collapse>
                                    </TableCell>
                                </TableRow>

                                {/* Remarks + Image row */}
                                {(item.remarks || item.purchaseImage || item.imgUrl) && (
                                    <TableRow sx={{ display: { xs: 'none', md: 'table-row' } }}>
                                        <TableCell colSpan={7 + (showCGSTSGST ? 2 : 0) + (showIGST ? 1 : 0) + (showDiscount ? 1 : 0) + (showExtra ? 1 : 0)} sx={{ py: 1, bgcolor: '#f9fbff' }}>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: 'wrap' }}>
                                                {item.remarks && (
                                                    <>
                                                        <Typography variant="caption" fontWeight="bold">Remarks:</Typography>
                                                        <Typography variant="caption">{item.remarks}</Typography>
                                                    </>
                                                )}
                                                {item.purchaseImage && (
                                                    <>
                                                        <Typography variant="caption" fontWeight="bold">Purchase Image:</Typography>
                                                        <img
                                                            src={`${API_BASE}/${item.purchaseImage}`}
                                                            alt="Purchase"
                                                            width="60" height="60"
                                                            style={{ objectFit: "cover", borderRadius: "4px", cursor: 'pointer' }}
                                                            onClick={() => window.open(`${API_BASE}/${item.purchaseImage}`, '_blank')}
                                                        />
                                                    </>
                                                )}
                                                {item.imgUrl && (
                                                    <>
                                                        <Typography variant="caption" fontWeight="bold">Image URL:</Typography>
                                                        <a href={item.imgUrl} target="_blank" rel="noopener noreferrer" style={{ color: "blue", textDecoration: "underline", fontSize: '12px' }}>
                                                            View URL
                                                        </a>
                                                    </>
                                                )}
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </React.Fragment>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>

            {/* ── Net Amount Summary ── */}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                <Box sx={{ border: '1px solid #e0e0e0', borderRadius: 2, minWidth: 300 }}>
                    {totals.amount > 0 && (
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 1, borderBottom: '1px solid #f0f0f0' }}>
                            <Typography variant="body2">Amount</Typography>
                            <Typography variant="body2">{formatCurrency(totals.amount)}</Typography>
                        </Box>
                    )}
                    {showDiscount && (
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 1, borderBottom: '1px solid #f0f0f0' }}>
                            <Typography variant="body2">Discount</Typography>
                            <Typography variant="body2">{formatCurrency(totals.discount)}</Typography>
                        </Box>
                    )}
                    {showExtra && (
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 1, borderBottom: '1px solid #f0f0f0' }}>
                            <Typography variant="body2">Extra Charges</Typography>
                            <Typography variant="body2">{formatCurrency(totals.extra)}</Typography>
                        </Box>
                    )}
                    {showCGSTSGST && totals.cgst > 0 && (
                        <>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 1, borderBottom: '1px solid #f0f0f0' }}>
                                <Typography variant="body2">CGST</Typography>
                                <Typography variant="body2">{formatCurrency(totals.cgst)}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 1, borderBottom: '1px solid #f0f0f0' }}>
                                <Typography variant="body2">SGST</Typography>
                                <Typography variant="body2">{formatCurrency(totals.sgst)}</Typography>
                            </Box>
                        </>
                    )}
                    {showIGST && (
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 1, borderBottom: '1px solid #f0f0f0' }}>
                            <Typography variant="body2">IGST</Typography>
                            <Typography variant="body2">{formatCurrency(totals.igst)}</Typography>
                        </Box>
                    )}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 1, bgcolor: '#FFF5F2', borderRadius: '0 0 8px 8px' }}>
                        <Typography variant="body2" fontWeight={700} color="#0085db">Net Amount</Typography>
                        <Typography variant="body2" fontWeight={700} color="#0085db">{formatCurrency(totals.net)}</Typography>
                    </Box>
                </Box>
            </Box>

            {/* ── Product Information (from supplier catalog) ── */}
            {catalogProductInfo && (
                <Box sx={{ mt: 2, border: '1px solid #e0e0e0', borderRadius: 2, overflow: 'hidden' }}>
                    <Box sx={{ px: 2, py: 1.25, bgcolor: '#0085db' }}>
                        <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: '14px' }}>
                            Product Information
                        </Typography>
                    </Box>
                    <Grid container spacing={2} sx={{ p: 2 }}>
                        {catalogProductInfo.productName && (
                            <Grid item xs={6} sm={4} md={3}>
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
                            <Grid item xs={6} sm={4} md={3}>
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
                            <Grid item xs={6} sm={4} md={3}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.3 }}>
                                    <LocalShippingIcon sx={{ fontSize: 15, color: '#0085db' }} />
                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                                        Expected Delivery
                                    </Typography>
                                </Box>
                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {catalogProductInfo.expectedDeliveryDays} day(s)
                                    {catalogExpectedDeliveryDate && (
                                        <Typography component="span" variant="caption" sx={{ display: 'block', color: '#64748b', fontWeight: 600, mt: 0.2 }}>
                                            by {formatDDMMYYYY(catalogExpectedDeliveryDate)}
                                        </Typography>
                                    )}
                                </Typography>
                            </Grid>
                        )}
                        <Grid item xs={6} sm={4} md={3}>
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
                        <Grid item xs={6} sm={4} md={3}>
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
                        <Grid item xs={6} sm={4} md={3}>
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
            )}

            {/* ── Total in Words ── */}
            {totalInWordsObj?.show && (
                <Box mt={2}>
                    <Typography variant="body2">
                        <strong>{totalInWordsObj.title || 'Amount in Words'}:</strong> {totalInWordsObj.value}
                    </Typography>
                </Box>
            )}

            <Divider sx={{ my: 3 }} />

            {/* ── Rejection Details ── */}
            {purchaseOrders.status === 'REJECTED' && (
                <>
                    <Typography variant="h6" fontWeight={700}>Rejection Details</Typography>
                    <Typography>
                        Rejected By: {purchaseOrders.approvals?.[0]?.rejecter?.firstName} {purchaseOrders.approvals?.[0]?.rejecter?.lastName} ({purchaseOrders.approvals?.[0]?.rejecter?.role})
                    </Typography>
                    <Typography>Rejection Reason: {purchaseOrders.approvals?.[0]?.remark}</Typography>
                    <Divider sx={{ my: 3 }} />
                </>
            )}

            {/* ── Extra Details ── */}
            <Grid container spacing={2} mt={1}>
                <Grid item xs={12} md={6}>

                    {/* Terms & Conditions */}
                    {termsAndConditions && Array.isArray(termsAndConditions.items) && termsAndConditions.items.length > 0 && (
                        <Box mb={2}>
                            <Typography fontWeight={700} fontSize="14px" mb={0.5}>
                                {termsAndConditions.title || 'Terms & Conditions'}
                            </Typography>
                            {termsAndConditions.items.map((item, j) => (
                                <Typography fontSize="13px" key={j}>• {item.text}</Typography>
                            ))}
                        </Box>
                    )}

                    {/* Payment Terms */}
                    {paymentTerms && Array.isArray(paymentTerms.items) && paymentTerms.items.length > 0 && (
                        <Box mb={2}>
                            <Typography fontWeight={700} fontSize="14px" mb={0.5}>
                                {paymentTerms.title || 'Payment Terms'}
                            </Typography>
                            {paymentTerms.items.map((item, j) => (
                                <Typography fontSize="13px" key={j}>• {item.text}</Typography>
                            ))}
                        </Box>
                    )}

                    {/* Notes */}
                    {notes?.content && (
                        <Box mb={2}>
                            <Typography fontWeight={700} fontSize="14px" mb={0.5}>
                                {notes.title || 'Additional Notes'}
                            </Typography>
                            <Typography fontSize="13px">{notes.content}</Typography>
                        </Box>
                    )}

                    {/* Attachment */}
                    {attachment?.path && (
                        <Box mb={2}>
                            <Typography fontWeight={700} fontSize="14px" mb={0.5}>
                                {attachment.title || 'Attachments'}
                            </Typography>
                            <Typography fontSize="13px">
                                <a

                                    href={`${API_BASE}/${attachment.path.replace(/^\/?/, "")}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{ color: 'blue', textDecoration: 'underline' }}
                                >
                                    View Attachment
                                </a>
                            </Typography>
                        </Box>
                    )}

                    {/* Additional Info */}
                    {Array.isArray(additionalInfo) && additionalInfo.length > 0 && (
                        <Box mb={2}>
                            <Typography fontWeight={700} fontSize="14px" mb={0.5}>Additional Info</Typography>
                            {additionalInfo.map((info, i) => (
                                <Typography fontSize="13px" key={i}>• {info.label}: {info.value}</Typography>
                            ))}
                        </Box>
                    )}
                </Grid>

                {/* ── Authorised Signature ── */}
                <Grid item xs={12} md={6}>
                    <Box height="100%" display="flex" alignItems="flex-end" justifyContent="flex-end">
                        <Box textAlign="right">
                            <Typography fontWeight={700} fontSize="14px">Authorised Signatory</Typography>
                            {signature?.path && (
                                <img
                                    src={`${API_BASE}/${signature.path.replace(/^\/?/, "")}`}
                                    width={180}
                                    height={80}
                                    alt="signature"
                                    crossOrigin="anonymous"
                                    style={{ marginTop: "8px", objectFit: 'contain' }}
                                />
                            )}
                        </Box>
                    </Box>
                </Grid>
            </Grid>
        </Box>
    );
};


export default SupplierPODetails;
