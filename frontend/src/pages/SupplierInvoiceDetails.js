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
    Button,
    Collapse,
    IconButton
} from "@mui/material";
import { authAPI } from "../services/api";
import logo from "../assets/images/Ninja_media_logo.png";
import VisibilityIcon from "@mui/icons-material/Visibility";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";

const SupplierInvoiceDetails = () => {

    const { id } = useParams();
    const navigate = useNavigate();
    const [invoice, setInvoice] = useState(null);
    const [expandedId, setExpandedId] = useState(null);

    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    useEffect(() => {
        const fetchInvoices = async () => {
            try {
                const response = await authAPI.getSupplierInvoiceDetails(id);

                if (response.data.success) {
                    setInvoice(response.data.data);
                } else {
                    navigate("/supplier_invoices");
                }
            } catch (error) {
                console.error(error);
                navigate("/supplier_invoices");
            }
        };

        fetchInvoices();
    }, [id, navigate]);


    if (!invoice) return <Typography>Loading...</Typography>;


    const parseJSON = (json) => {
        if (!json) return {};
        if (typeof json === 'object') return json;
        try {
            return JSON.parse(json);
        } catch (e) {
            console.error("Failed to parse dynamicFields:", e);
            return {};
        }
    };

    const normalizeFields = (fields) => {
        const parsed = parseJSON(fields);
        if (Array.isArray(parsed)) return parsed[0] || {};
        return parsed;
    };

    const items = (invoice.purchaseOrder?.items || []).map(item => ({
        ...item,
        dynamicFields: normalizeFields(item.dynamicFields)
    }));

    const gstRates = invoice.gstRate || [];

    const parseDescription = (description) => {
        try {
            return JSON.parse(description);
        } catch {
            return {};
        }
    };

    const descriptionData = parseDescription(invoice.description);


    const getPaymentStatusColor = (status) => {
        switch (status?.toLowerCase()) {
            case 'completed': return 'success.main';
            case 'pending': return 'warning.main';
            case 'processing': return 'info.main';
            case 'failed':
            case 'cancelled': return 'error.main';
            default: return 'text.secondary';
        }
    };

    const hasIGST = items.some(item => item.dynamicFields?.IGST);
    const hasCGST = items.some(item => item.dynamicFields?.CGST);
    const hasSGST = items.some(item => item.dynamicFields?.SGST);

    const formatCurrency = v =>
        `₹${Number(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2
        })}`;

    const totals = items.reduce(
        (acc, item) => {
            acc.amount += Number(item.dynamicFields?.Amount || 0);
            acc.discount += Number(item.dynamicFields?.discountAmount || 0);
            acc.extra += Number(item.dynamicFields?.extraChargeAmount || 0);

            acc.cgst += Number(item.dynamicFields?.CGST || 0);
            acc.sgst += Number(item.dynamicFields?.SGST || 0);
            acc.igst += Number(item.dynamicFields?.IGST || 0);

            acc.discountAmount += Number(item.discountAmount || 0);
            acc.extraChargeAmount += Number(item.extraChargeAmount || 0);

            acc.taxDiscount += Number(item.dynamicFields?.taxDiscountAmount || 0);
            acc.taxExtra += Number(item.dynamicFields?.taxExtraChargeAmount || 0);

            acc.net += Number(item.totalAmount || 0);

            return acc;
        },
        {
            amount: 0,
            discount: 0,
            extra: 0,
            cgst: 0,
            sgst: 0,
            igst: 0,
            discountAmount: 0,
            extraChargeAmount: 0,
            taxDiscount: 0,
            taxExtra: 0,
            net: 0
        }
    );

    const summaryRows = [
        ["Amount", totals.amount],
        ["Discount", totals.discount],
        ["Extra Charges", totals.extra],
        ["CGST", totals.cgst],
        ["SGST", totals.sgst],
        ["IGST", totals.igst],
        ["Discount in Tax", totals.taxDiscount],
        ["Discount without Tax", totals.discountAmount],
        ["Extra Charges with Tax", totals.taxExtra],
        ["Extra Charges without Tax", totals.extraChargeAmount]
    ];

    return (
        <Box p={4} sx={{ bgcolor: '#f3f4f6', minHeight: '100vh' }}>

            <Paper
                sx={{
                    p: 4,
                    borderRadius: 3,
                    position: 'relative',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                    maxWidth: 900,
                    width: '100%',
                    mx: 'auto'
                }}
            >

                {/* Logo */}
                <Box
                    component="img"
                    src={logo}
                    alt="Logo"
                    sx={{
                        position: "absolute",
                        top: 24,
                        right: 24,
                        height: 60
                    }}
                />

                <Typography
                    variant="h4"
                    fontWeight="bold"
                    gutterBottom
                    sx={{ mb: 4 }}
                >
                    Invoice Details
                </Typography>


                <Grid container spacing={4}>

                    {/* LEFT SIDE */}
                    <Grid item xs={12} md={6}>

                        <Box mb={1}>
                            <Typography variant="caption" color="text.secondary">
                                Invoice Number
                            </Typography>
                            <Typography variant="h6" color="primary">
                                {invoice.invoiceNumber}
                            </Typography>
                        </Box>

                        <Box mb={1}>
                            <Typography variant="caption" color="text.secondary">
                                Invoice Date
                            </Typography>
                            <Typography>
                                {new Date(invoice.invoiceDate).toLocaleDateString()}
                            </Typography>
                        </Box>

                        <Box mb={1}>
                            <Typography variant="caption" color="text.secondary">
                                PO Number
                            </Typography>
                            <Typography>
                                {invoice.purchaseOrder?.poNumber || "N/A"}
                            </Typography>
                        </Box>

                        <Box mb={1}>
                            <Typography variant="caption" color="text.secondary">
                                Invoice Description
                            </Typography>
                            <Typography>
                                {invoice.invoiceDescription || "N/A"}
                            </Typography>
                        </Box>





                    </Grid>


                    {/* RIGHT SIDE */}
                    <Grid item xs={12} md={6}>

                        <Box mb={1}>
                            <Typography variant="caption" color="text.secondary">
                                Invoice Status
                            </Typography>
                            <Typography
                                fontWeight="bold"
                                color={invoice.status === "APPROVED" ? "success.main" : "warning.main"}
                            >
                                {invoice.status}
                            </Typography>
                        </Box>
                        <Box mb={1}>
                            <Typography variant="caption" color="text.secondary">
                                Payment Amount
                            </Typography>
                            <Typography
                                fontWeight="bold"
                            >
                                {invoice.payments?.[0]?.amount || "N/A"}
                            </Typography>
                        </Box>

                        <Box mb={1}>
                            <Typography variant="caption" color="text.secondary">
                                Payment Status
                            </Typography>
                            <Typography
                                fontWeight="bold"
                                color={getPaymentStatusColor(invoice.payments?.[0]?.paymentStatus || "pending")}
                            >
                                {(invoice.payments?.[0]?.paymentStatus || "pending").toUpperCase()}
                            </Typography>
                        </Box>

                        <Box mb={1}>
                            <Typography variant="caption" color="text.secondary">
                                Invoice File
                            </Typography>

                            <Box mb={1}>
                                {invoice.fileName ? (
                                    <Button
                                        variant="contained"
                                        startIcon={<VisibilityIcon />}
                                        onClick={() =>
                                            window.open(
                                                `${API_BASE}/uploads/invoices/${invoice.fileName}`,
                                                "_blank"
                                            )
                                        }
                                    >
                                        View Attachment
                                    </Button>
                                ) : (
                                    <Typography>No File Available</Typography>
                                )}
                            </Box>



                        </Box>

                    </Grid>

                </Grid>


                <Divider sx={{ my: 4 }} />


                {/* ITEMS TABLE */}

                <Typography variant="h6" fontWeight="bold" sx={{ mb: 2 }}>
                    Purchase Order Items
                </Typography>

                <TableContainer component={Paper}>
                    <Table>
                        <TableHead>
                            <TableRow sx={{ '& .MuiTableCell-head': { backgroundColor: '#f8fafc', fontWeight: 700 } }}>
                                <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' }, px:{ xs: '2px'}}}><b>Item Name</b></TableCell>
                                <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' }, px:{ xs: '2px'}}}><b>Quantity</b></TableCell>
                                <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' }, px:{ xs: '2px'}}}><b>Unit Price</b></TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}><b>Amount</b></TableCell>
                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}><b>GST</b></TableCell>
                                {hasIGST && <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}><b>IGST</b></TableCell>}
                                {hasCGST && <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}><b>CGST</b></TableCell>}
                                {hasSGST && <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}><b>SGST</b></TableCell>}
                                <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' },px:{ xs: '2px'} }}><b>Total Amount</b></TableCell>
                                <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, width: 40 }}></TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>

                            {items.length > 0 ? (

                                items.map((item, index) => {
                                    const isExpanded = expandedId === index;
                                    return (
                                        <React.Fragment key={item.id || index}>
                                            <TableRow hover sx={{ '&:hover': { backgroundColor: '#F9FBFF' } }}>
                                                <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' }, px:{ xs: '2px'} }}>
                                                    {item.itemDescription}
                                                </TableCell>
                                                <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' },px:{ xs: '2px'} }}>
                                                    {item.quantity}
                                                </TableCell>
                                                <TableCell sx={{ py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' },px:{ xs: '2px'} }}>
                                                    ₹ {item.unitPrice}
                                                </TableCell>
                                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                                    ₹ {item.dynamicFields?.Amount || 0}
                                                </TableCell>
                                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                                    {item.gstRate}%
                                                </TableCell>
                                                {hasIGST && (
                                                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                                        {item.dynamicFields?.IGST ? formatCurrency(item.dynamicFields.IGST) : "—"}
                                                    </TableCell>
                                                )}
                                                {hasCGST && (
                                                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                                        {item.dynamicFields?.CGST ? formatCurrency(item.dynamicFields.CGST) : "—"}
                                                    </TableCell>
                                                )}
                                                {hasSGST && (
                                                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 1.5 }}>
                                                        {item.dynamicFields?.SGST ? formatCurrency(item.dynamicFields.SGST) : "—"}
                                                    </TableCell>
                                                )}
                                                <TableCell sx={{ fontWeight: 700, py: 1.5, fontSize: { xs: '0.75rem', md: '0.875rem' },px:{ xs: '2px'} }}>
                                                    ₹ {item.totalAmount}
                                                </TableCell>
                                                <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, py: 1.5, px:{ xs: '2px'} }}>
                                                    <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : index)}>
                                                        {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>

                                            <TableRow sx={{ display: { xs: isExpanded ? 'table-row' : 'none', md: 'none' } }}>
                                                <TableCell colSpan={6} sx={{ p: 0, borderBottom: 'none' }}>
                                                    <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                        <Box sx={{ p: 2, backgroundColor: '#f9fbff' }}>
                                                            <Grid container spacing={2}>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Subtotal</Typography>
                                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>₹ {item.dynamicFields?.Amount || 0}</Typography>
                                                                </Grid>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>GST Rate</Typography>
                                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.gstRate}%</Typography>
                                                                </Grid>
                                                                {hasIGST && (
                                                                    <Grid item xs={6}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>IGST</Typography>
                                                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.dynamicFields?.IGST ? formatCurrency(item.dynamicFields.IGST) : "—"}</Typography>
                                                                    </Grid>
                                                                )}
                                                                {hasCGST && (
                                                                    <Grid item xs={6}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>CGST</Typography>
                                                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.dynamicFields?.CGST ? formatCurrency(item.dynamicFields.CGST) : "—"}</Typography>
                                                                    </Grid>
                                                                )}
                                                                {hasSGST && (
                                                                    <Grid item xs={6}>
                                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>SGST</Typography>
                                                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.dynamicFields?.SGST ? formatCurrency(item.dynamicFields.SGST) : "—"}</Typography>
                                                                    </Grid>
                                                                )}
                                                            </Grid>
                                                        </Box>
                                                    </Collapse>
                                                </TableCell>
                                            </TableRow>
                                        </React.Fragment>
                                    );
                                })

                            ) : (

                                <TableRow>
                                    <TableCell colSpan={4} align="center">
                                        No items available
                                    </TableCell>
                                </TableRow>

                            )}

                        </TableBody>

                    </Table>

                </TableContainer>

                <Grid container spacing={2}>
                    {/* LEFT SIDE */}
                    <Grid item xs={12} md={6}>

                    </Grid>

                    {/* RIGHT SIDE (Summary Rows) */}
                    <Grid item xs={12} md={6}>
                        <Box
                            sx={{
                                p: 1,
                                display: "flex",
                                flexDirection: "column",
                                width: "100%",
                            }}
                        >
                            {summaryRows.map(
                                (row, i) =>
                                    row[1] > 0 && (
                                        <Grid
                                            key={i}
                                            container
                                            justifyContent="space-between"
                                            sx={{
                                                p: "5px 0",
                                            }}
                                        >
                                            <Typography fontSize="12px">{row[0]}</Typography>
                                            <Typography fontSize="12px">{formatCurrency(row[1])}</Typography>
                                        </Grid>
                                    )
                            )}

                            {/* NET AMOUNT */}
                            <Grid container justifyContent="space-between" sx={{ p: "5px 0" }}>
                                <Typography fontWeight={700} fontSize="12px">
                                    Net Amount
                                </Typography>
                                <Typography fontWeight={700} fontSize="12px">
                                    {formatCurrency(totals.net)}
                                </Typography>
                            </Grid>
                        </Box>
                    </Grid>
                </Grid>




                <Divider sx={{ my: 4 }} />


                <Box display="flex" justifyContent="flex-start">

                    <Button
                        variant="outlined"
                        onClick={() => navigate("/supplier_invoices")}
                    >
                        Back to List
                    </Button>

                </Box>

            </Paper>

        </Box>
    );
};

export default SupplierInvoiceDetails;