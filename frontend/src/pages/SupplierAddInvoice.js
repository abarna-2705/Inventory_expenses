import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import {
    Typography,
    Box,
    Button,
    Grid,
    TextField,
    Paper,
    Alert,
    Snackbar,
    CircularProgress,
    Chip,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Autocomplete,
    Checkbox,
    ListItemText
} from "@mui/material";
import {
    CloudUpload as UploadIcon,
    Clear as ClearIcon,
    Delete as DeleteIcon,
    Add as AddIcon
} from '@mui/icons-material';
import api, { procurementAPI } from "../services/api";
import { useNavigate } from "react-router-dom";
import {
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow
} from "@mui/material";
import IconButton from '@mui/material/IconButton';

const SupplierAddInvoice = () => {
    const [uploadedData, setUploadedData] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [formError, setFormError] = useState(null);
    const [supplierDepartment, setSupplierDepartment] = useState([]);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const getCurrentDate = () => {
        return new Date().toISOString().split("T")[0];
    };

    const [formData, setFormData] = useState({
        invoiceNumber: '',
        poId: '',
        invoiceDate: getCurrentDate(),
        productDescription: '',
        purchasedBy: '',
        department: '',
        invoiceFile: null,
        // gstRate: ''
    });



    const [purchaseOrders, setPurchaseOrders] = useState([]);
    const [selectedPO, setSelectedPO] = useState(null);
    const [invoiceItems, setInvoiceItems] = useState([
        { selectedItem: null, itemDescription: '', remarks: '', qty: '', rate: '', totalAmount: '', gst: '', igst: '', cgst: '', sgst: '' }
    ]);
    const firstRow = invoiceItems[0] || {};
    // const gstRate = invoiceItems.map(item => item.gst);

    const navigate = useNavigate();

    useEffect(() => {
        const fetchInvoiceNumber = async () => {
            const res = await api.get('/procurement/invoices/next-number');
            setFormData(prev => ({
                ...prev,
                invoiceNumber: res.data.invoiceNumber
            }));
        };

        fetchInvoiceNumber();
    }, []);

    useEffect(() => {
        const fetchDepartments = async () => {
            try {
                const res = await api.get('/supplierAuth/supplier_department');
                if (res.data?.success) {
                    setSupplierDepartment(res.data.data.supplierDepartment || []);
                }
            } catch (err) {
                console.error("Failed to fetch departments:", err);
            }
        };
        fetchDepartments();
    }, []);

    useEffect(() => {
        const fetchSupplierItems = async () => {
            try {
                const res = await api.get('/supplierAuth/purchase-orders');
                if (res.data?.success) {
                    const pos = res.data.data.purchaseOrders || [];
                    setPurchaseOrders(pos);
                }
            } catch (err) {
                console.error("Failed to fetch PO:", err);
            }
        };

        fetchSupplierItems();
    }, []);

    const handleInputChange = (event) => {
        const { name, value } = event.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];

        const reader = new FileReader();

        reader.onload = (evt) => {
            const data = new Uint8Array(evt.target.result);

            const workbook = XLSX.read(data, { type: "array" });

            const sheetName = workbook.SheetNames[0];

            const worksheet = workbook.Sheets[sheetName];

            const jsonData = XLSX.utils.sheet_to_json(worksheet);

            if (jsonData.length > 0) {
                setUploadedData(jsonData[0]); // first row
            }
        };

        reader.readAsArrayBuffer(file);
    };

    const handlePOSelect = (poId) => {

        const po = purchaseOrders.find(p => p.id === poId);

        if (!po) return;

        setSelectedPO(poId);

        const items = po.items.map(it => ({

            itemDescription: it.itemDescription || '',
            remarks: it.remarks || '',
            qty: it.quantity || '',
            rate: it.unitPrice || '',
            // gst: it.gstRate || '',
            igst: it.igstAmount || '',
            cgst: it.cgstAmount || '',
            sgst: it.sgstAmount || '',
            totalAmount: it.totalAmount || ''

        }));

        setInvoiceItems(items);
    };

    const handleItemChange = (index, field, value) => {
        const updated = [...invoiceItems];
        updated[index][field] = value;
        setInvoiceItems(updated);
    };

    const handleAddRow = () => {
        setInvoiceItems([...invoiceItems, { selectedItem: null, itemDescription: '', remarks: '', qty: '', rate: '', totalAmount: '', gst: '', igst: '', cgst: '', sgst: '' }]);
    };

    const handleRemoveRow = (index) => {
        const updated = invoiceItems.filter((_, i) => i !== index);
        setInvoiceItems(updated);
    };

    const handleSubmitInvoice = async () => {
        // Validate form
        if (!formData.invoiceNumber.trim()) {
            setFormError('Invoice number is required');
            return;
        }
        if (!formData.invoiceDate) {
            setFormError('Invoice date is required');
            return;
        }
        if (!formData.poId) {
            setFormError('PO Number is required');
            return;
        }
        if (!formData.productDescription.trim()) {
            setFormError('Product description is required');
            return;
        }
        if (!formData.purchasedBy.trim()) {
            setFormError('Purchased by is required');
            return;
        }
        if (!formData.department) {
            setFormError('Department is required');
            return;
        }

        setUploading(true);
        setFormError(null);

        try {
            const payload = {
                invoiceNumber: formData.invoiceNumber.trim(),
                po_id: formData.poId,
                invoiceDate: formData.invoiceDate,
                // gstRate: gstRate,
                description: {
                    productDescription: formData.productDescription.trim(),
                    purchasedBy: formData.purchasedBy.trim(),
                    department: formData.department,
                    items: invoiceItems
                }
            };

            const response = await procurementAPI.uploadSupplierInvoice(payload);
            setSnackbar({ open: true, message: 'Invoice Created Successfully', severity: 'success' });
            setFormData({
                invoiceNumber: '',
                poId: '',
                invoiceDate: getCurrentDate(),
                productDescription: '',
                purchasedBy: '',
                department: '',
                invoiceFile: null
            });
            setInvoiceItems([]);
        } catch (err) {
            setFormError(err.message || 'Failed to upload invoice');
        } finally {
            setUploading(false);
        }
    };

    return (
        <Box sx={{ pb: 4, px: 3 }}>

            {/* Header */}
            <Box sx={{ mb: 4, mt: 3, display: "flex", justifyContent: "space-between" }}>
                <Typography variant="h4">Add Invoice</Typography>

                <Button variant="contained" component="label">
                    Upload Invoice File
                    <input type="file" hidden onChange={handleFileUpload} />
                </Button>
            </Box>

            {/* If no file uploaded → show sample form */}

            {!uploadedData && (
                <Grid container spacing={3}>
                    {/* Invoice Number */}
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Invoice Number"
                            name="invoiceNumber"
                            value={formData.invoiceNumber}
                            variant="outlined"
                            InputProps={{ readOnly: true }}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Invoice Date"
                            name="invoiceDate"
                            value={formData.invoiceDate}
                            variant="outlined"
                            type="date"
                            onChange={handleInputChange}
                            InputLabelProps={{ shrink: true }}
                        />
                    </Grid>

                    {/* Invoice Items Table */}
                    <Grid item xs={12}>
                        <TableContainer component={Paper} variant="outlined" sx={{ mt: 2, mb: 2 }}>
                            <Table size="small">

                                {/* ---------------- TABLE HEAD ---------------- */}
                                <TableHead>
                                    <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
                                        <TableCell>S.No</TableCell>
                                        <TableCell sx={{ minWidth: 100 }}>PO Number</TableCell>
                                        <TableCell sx={{ minWidth: 100 }}>Item Name & Description</TableCell>
                                        <TableCell>QTY</TableCell>
                                        <TableCell>Rate</TableCell>
                                        <TableCell>GST %</TableCell>

                                        {/* IGST */}
                                        {(Number(firstRow.cgst || 0) > 0 || Number(firstRow.sgst || 0) > 0) ? null : (
                                            <TableCell>IGST</TableCell>
                                        )}

                                        {/* CGST */}
                                        {Number(firstRow.igst || 0) > 0 ? null : (
                                            <TableCell>CGST</TableCell>
                                        )}

                                        {/* SGST */}
                                        {Number(firstRow.igst || 0) > 0 ? null : (
                                            <TableCell>SGST</TableCell>
                                        )}
                                        <TableCell>Total Amount</TableCell>

                                        <TableCell align="center">Action</TableCell>
                                    </TableRow>
                                </TableHead>

                                {/* ---------------- TABLE BODY ---------------- */}
                                <TableBody>
                                    {invoiceItems.map((row, index) => (
                                        <TableRow key={index}>
                                            <TableCell>{index + 1}</TableCell>
                                            <TableCell>
                                                <FormControl fullWidth>
                                                    <InputLabel>PO Number</InputLabel>

                                                    <Select
                                                        value={formData.poId || ""}
                                                        label="PO Number"
                                                        onChange={(e) => {
                                                            setFormData(prev => ({ ...prev, poId: e.target.value }))
                                                            handlePOSelect(e.target.value)
                                                        }}
                                                    >

                                                        {purchaseOrders.map((po) => (
                                                            <MenuItem key={po.id} value={po.id}>
                                                                {po.poNumber}
                                                            </MenuItem>
                                                        ))}

                                                    </Select>
                                                </FormControl>
                                            </TableCell>

                                            <TableCell>
                                                <TextField
                                                    size="small"
                                                    value={row.itemDescription}
                                                    onChange={(e) =>
                                                        handleItemChange(index, "itemDescription", e.target.value)
                                                    }
                                                    InputProps={{
                                                        readOnly: true,
                                                    }}
                                                />
                                            </TableCell>

                                            {/* QTY */}
                                            <TableCell>
                                                <TextField
                                                    size="small"
                                                    value={row.qty}
                                                    onChange={(e) =>
                                                        handleItemChange(index, "qty", e.target.value)
                                                    }
                                                    InputProps={{
                                                        readOnly: true,
                                                    }}
                                                />
                                            </TableCell>

                                            {/* RATE */}
                                            <TableCell>
                                                <TextField
                                                    size="small"
                                                    value={row.rate}
                                                    onChange={(e) =>
                                                        handleItemChange(index, "rate", e.target.value)
                                                    }
                                                    InputProps={{
                                                        readOnly: true,
                                                    }}
                                                />
                                            </TableCell>



                                            {/* GST */}
                                            <TableCell>
                                                <TextField
                                                    size="small"
                                                    value={row.gst}
                                                    onChange={(e) =>
                                                        handleItemChange(index, "gst", e.target.value)
                                                    }
                                                    InputProps={{
                                                        readOnly: true,
                                                    }}
                                                />
                                            </TableCell>

                                            {/* IGST */}
                                            {(Number(row.cgst || 0) > 0 || Number(row.sgst || 0) > 0) ? null : (
                                                <TableCell>
                                                    <TextField
                                                        size="small"
                                                        value={row.igst}
                                                        onChange={(e) =>
                                                            handleItemChange(index, "igst", e.target.value)
                                                        }
                                                        InputProps={{
                                                            readOnly: true,
                                                        }}
                                                    />
                                                </TableCell>
                                            )}

                                            {/* CGST */}
                                            {Number(row.igst || 0) > 0 ? null : (
                                                <TableCell>
                                                    <TextField
                                                        size="small"
                                                        value={row.cgst}
                                                        onChange={(e) =>
                                                            handleItemChange(index, "cgst", e.target.value)
                                                        }
                                                        InputProps={{
                                                            readOnly: true,
                                                        }}
                                                    />
                                                </TableCell>
                                            )}

                                            {/* SGST */}
                                            {Number(row.igst || 0) > 0 ? null : (
                                                <TableCell>
                                                    <TextField
                                                        size="small"
                                                        value={row.sgst}
                                                        onChange={(e) =>
                                                            handleItemChange(index, "sgst", e.target.value)
                                                        }
                                                        InputProps={{
                                                            readOnly: true,
                                                        }}
                                                    />
                                                </TableCell>
                                            )}
                                            {/* TOTAL */}
                                            <TableCell>
                                                <TextField
                                                    size="small"
                                                    value={row.totalAmount}
                                                    onChange={(e) =>
                                                        handleItemChange(index, "totalAmount", e.target.value)
                                                    }
                                                    InputProps={{
                                                        readOnly: true,
                                                    }}
                                                />
                                            </TableCell>

                                            {/* DELETE */}
                                            <TableCell align="center">
                                                <IconButton
                                                    color="error"
                                                    onClick={() => handleRemoveRow(index)}
                                                    disabled={invoiceItems.length === 1}
                                                >
                                                    <DeleteIcon />
                                                </IconButton>
                                            </TableCell>

                                        </TableRow>
                                    ))}
                                </TableBody>

                            </Table>

                            {/* ADD ROW */}
                            <Box sx={{ p: 2 }}>
                                <Button
                                    startIcon={<AddIcon />}
                                    variant="outlined"
                                    onClick={handleAddRow}
                                    size="small"
                                >
                                    Add Row
                                </Button>
                            </Box>
                        </TableContainer>
                    </Grid>

                    {/* Product Description */}
                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Product Description"
                            placeholder="Enter product description"
                            name="productDescription"
                            value={formData.productDescription}
                            onChange={handleInputChange}
                            multiline
                            rows={3}
                            variant="outlined"
                        />
                    </Grid>

                    {/* Purchased By */}
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Purchased By"
                            placeholder="Enter person name"
                            name="purchasedBy"
                            value={formData.purchasedBy}
                            onChange={handleInputChange}
                            variant="outlined"
                        />
                    </Grid>

                    {/* Department */}
                    <Grid item xs={12} sm={6}>
                        <FormControl fullWidth>
                            <InputLabel>Department</InputLabel>
                            <Select
                                name="department"
                                value={formData.department}
                                onChange={handleInputChange}
                                label="Department"
                            >
                                {supplierDepartment.map((dept) => (
                                    <MenuItem key={dept.id} value={dept.id}>
                                        {dept.dept_name}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>

                    {/* Action Buttons */}
                    <Grid item xs={12}>
                        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                            <Button
                                variant="outlined"
                                startIcon={<ClearIcon />}
                                onClick={() => {
                                    setFormData({
                                        invoiceDate: getCurrentDate(),
                                        productDescription: '',
                                        purchasedBy: '',
                                        department: '',
                                        invoiceFile: null,
                                    });
                                    setInvoiceItems([{ selectedItem: null, itemDescription: '', remarks: '', qty: '', rate: '', totalAmount: '', gst: '', igst: '', cgst: '', sgst: '' }]);
                                    setFormError(null);
                                }}
                                disabled={uploading}
                            >
                                Clear
                            </Button>
                            <Button
                                type="button"
                                variant="contained"
                                startIcon={uploading ? <CircularProgress size={20} /> : <UploadIcon />}
                                onClick={handleSubmitInvoice}
                                disabled={uploading}
                            >
                                {uploading ? 'Uploading...' : 'Create Invoice'}
                            </Button>
                        </Box>
                    </Grid>
                </Grid>
            )}

            {/* After upload → dynamic form */}

            {uploadedData && (
                <>
                    <Grid container spacing={3}>

                        {Object.keys(uploadedData).map((key) => (
                            <Grid item xs={12} sm={6} key={key}>
                                <TextField
                                    fullWidth
                                    label={key}
                                    value={uploadedData[key]}
                                    variant="outlined"
                                />
                            </Grid>
                        ))}

                    </Grid>
                    <Snackbar
                        open={snackbar.open}
                        autoHideDuration={6000}
                        onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
                    >
                        <Alert
                            onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
                            severity={snackbar.severity}
                            sx={{ width: '100%' }}
                        >
                            {snackbar.message}
                        </Alert>
                    </Snackbar>
                </>
            )}

        </Box>
    );
};

export default SupplierAddInvoice;