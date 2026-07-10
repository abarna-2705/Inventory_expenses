import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Checkbox,
    Chip,
    FormControl,
    Grid,
    InputLabel,
    LinearProgress,
    ListItemText,
    MenuItem,
    Select,
    TextField,
    Typography,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Menu,
    Divider,
    IconButton, Tabs,
    Tab, FormControlLabel,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Snackbar,
    Collapse,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import {
    Send as SendIcon,
    CheckCircle as ApproveIcon,
    Cancel as RejectIcon,
    CloseOutlined,
    KeyboardArrowDown,
    KeyboardArrowUp,
} from '@mui/icons-material';
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import Avatar from "@mui/material/Avatar";
import OrderByCard from './OrderByCard';
import OrderToCard from './OrderToCard';
import api from '../services/api';
import {
    fetchPurchaseRequestApprovers,
} from '../store/slices/procurementSlice';
import FormateSection from './FormateSection';
import { formatWithSymbol } from '../pages/FormateSection';
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import { amountInWords } from "../utils/amountInWords";
import DrawOutlinedIcon from "@mui/icons-material/DrawOutlined";
import NotesOutlinedIcon from "@mui/icons-material/NotesOutlined";
import AttachFileOutlinedIcon from "@mui/icons-material/AttachFileOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
    DndContext,
    closestCenter
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import {
    SortableContext,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import SortableTerm from './SortableTerm';
import SortablePaymentTems from './SortablePaymentTems';
import Advancedoption from './Advancedoption';
import SignatureCanvas from "react-signature-canvas";
import "react-quill/dist/quill.snow.css";
import ReactQuill from "react-quill";
import CloseIcon from "@mui/icons-material/Close";
import { addCustomField } from '../store/slices/servicesSlice';
import CustomTailwindSelect from "../components/CustomTailwindSelect";

// Simplified StepHeader for Update
const StepHeader = () => {
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 4, mb: 3 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Box sx={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    bgcolor: "primary.main",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 14,
                    fontWeight: 600
                }}>
                    1
                </Box>
                <Typography fontWeight={600}>Update Purchase Order Details</Typography>
            </Box>
        </Box>
    );
};

const UpdatePO = () => {
    const navigate = useNavigate();
    const { poId } = useParams();
    const dispatch = useDispatch();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    const [actionError, setActionError] = useState(null);
    const [actionSuccess, setActionSuccess] = useState(null);
    const [purchaseRequests, setPurchaseReqID] = useState([]);
    const [selectedPR, setSelectedPR] = useState('');
    const [items, setItems] = useState([]);
    const [selectedBusiness, setSelectedBusiness] = useState(null);
    const [orderByState, setOrderByState] = useState("");
    const [orderToState, setOrderToState] = useState("");
    const [orderByID, setOrderByID] = useState("");
    const [orderToID, setOrderToID] = useState("");
    const [showPdfTotal, setShowPdfTotal] = useState(true);
    const [expandedPoItemIndex, setExpandedPoItemIndex] = useState(null);

    const [anchorEl, setAnchorEl] = useState(null);
    const [discountType, setDiscountType] = useState(null);
    const [discountValue, setDiscountValue] = useState(0);
    const [itemDiscountValue, setItemDiscountValue] = useState({ type: "amount", value: 0 });

    const [showTotalAmount, setShowTotalAmount] = useState(true);
    const [amountWordsTitle, setAmountWordsTitle] = useState("Amount in Words");
    const [amountWords, setAmountWords] = useState("");

    const [ConditionsTitle, setConditionTitle] = useState("Terms and Conditions");
    const [PaymentsTermsTitle, setPaymentsTermsTitle] = useState("Payments Terms");
    const [NotesTitle, setNotesTitle] = useState("Additional Notes");
    const [AttachmentTitle, setAttachmentTitle] = useState("Attachments");
    const [AdditionInfoTitle, setAdditionInfoTitle] = useState("Additional Info");
    const [signatureTitle, setSignatureTitle] = useState("Add Signature");

    const [showSelect, setShowSelect] = useState(true);
    const [openSignDialog, setOpenSignDialog] = useState(false);
    const [tab, setTab] = useState(0);
    const sigCanvasRef = useRef(null);
    const [signatureImage, setSignatureImage] = useState(null);
    const [signatureData, setSignatureData] = useState(null);
    const [openNotes, setOpenNotes] = useState(false);
    const [notes, setNotes] = useState("");
    const [Attachment, setAttachment] = useState(false);
    const [AdditonalInfo, setAdditionInfo] = useState(false);

    const [snackbarOpen, setSnackbarOpen] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState('');
    const [snackbarSeverity, setSnackbarSeverity] = useState('success');
    const isIphoneCompact = useMediaQuery('(max-width:301px)');

    const [advancedOptions, setAdvancedOptions] = useState({
        hsnView: "merge",
        displayUnit: "merge_with_name",
        hidePlaceOfSupply: true,
        addOriginalImages: false,
        addImageURL: false,
        summarized_total: false,
        fullWidthDescription: false,
        hideGroupSubtotal: false,
    });

    const [additionalInfo, setAdditionalInfo] = useState([]);
    const [OpenCustomFieldDialog, setOpenCustomFieldDialog] = useState(false);
    const [label, setLabel] = useState("");
    const [value, setValue] = useState("");
    const [isDefault, setIsDefault] = useState(false);
    const [columns, setColumns] = useState([]);
    const isFetchingColumns = useRef(false);
    const [attachmentFile, setAttachmentFile] = useState(null);
    const [attachmentError, setAttachmentError] = useState("");
    const [numberFormat, setNumberFormat] = useState({
        format: "india", locale: "en-IN", currency: "INR", decimalOption: "99.00", customSymbol: "₹", currencySymbol: "₹",
    });

    const [formData, setFormData] = useState({
        poNumber: '',
        prId: '',
        orderDate: '',
        expectedDeliveryDate: '',
        approvedByIds: [],
    });

    const { approvers = [], loading = false, error = null } = useSelector((state) => state.procurement);
    const { user } = useSelector((state) => state.auth);
    const customFields = useSelector((state) => state.services.customFields);
    const MAX_FILE_SIZE = 10 * 1024 * 1024;

    useEffect(() => {
        dispatch(fetchPurchaseRequestApprovers());
        fetchColumns();
        fetchPurchaseRequests();
    }, [dispatch]);

    useEffect(() => {
        if (poId) {
            fetchPOData();
        }
    }, [poId]);

    const fetchPurchaseRequests = async () => {
        try {
            const res = await api.get('/procurement/purchaseReqID');
            setPurchaseReqID(res.data);
        } catch (error) {
            console.error('Failed to fetch Purchase Request', error);
        }
    };

    const fetchColumns = useCallback(async () => {
        if (isFetchingColumns.current) return;
        isFetchingColumns.current = true;
        try {
            const res = await api.get("/purchaseOrderField/get_columns");
            setColumns(res.data.columns || []);
        } catch (err) {
            console.error("Error fetching columns in UpdatePO:", err);
        } finally {
            isFetchingColumns.current = false;
        }
    }, []);

    const fetchPOData = async () => {
        try {
            const res = await api.get(`/procurement/purchase-orders/${poId}`);
            const data = res.data.poData;

            setFormData({
                poNumber: data.poNumber,
                prId: data.prId,
                orderDate: data.orderDate?.split('T')[0] || '',
                expectedDeliveryDate: data.expectedDeliveryDate?.split('T')[0] || '',
                approvedByIds: (data.approvals || []).map(a => Number(a.approverId)),
            });

            setSelectedPR(data.prId);
            setOrderByID(data.orderById);
            setOrderToID(data.orderToId);

            // 🔥 Ensure the current PR is in the dropdown list
            if (data.purchaseRequest) {
                setPurchaseReqID(prev => {
                    const exists = prev.find(p => p.id === data.prId);
                    if (!exists) {
                        return [...prev, {
                            id: data.prId,
                            pr_number: data.purchaseRequest.pr_number || data.purchaseRequest.prNumber
                        }];
                    }
                    return prev;
                });
            }

            // Important: Handle items and their discounts
            const fetchedItems = data.items || [];
            setItems(fetchedItems);

            if (data.totalDiscountAmount > 0) {
                setDiscountType("total");
                setDiscountValue(data.totalDiscountAmount);
            } else if (fetchedItems.some(i => i.discountAmount > 0)) {
                setDiscountType("item");
                // Note: We don't have a single item-wise discount % / amount to set globally here
                // as each item has its own.
            } else {
                setDiscountType(null);
                setDiscountValue(0);
            }

            if (data.extra) {
                const ex = data.extra;
                if (ex.currency) setNumberFormat(ex.currency);
                if (ex.advancedOptions) setAdvancedOptions(ex.advancedOptions);
                if (ex.termsAndConditions) {
                    setConditionTitle(ex.termsAndConditions.title || "Terms and Conditions");
                    setTerms(ex.termsAndConditions.items || []);
                }
                if (ex.paymentTerms) {
                    setPaymentsTermsTitle(ex.paymentTerms.title || "Payments Terms");
                    setPaymentTerms(ex.paymentTerms.items || []);
                }
                if (ex.notes) {
                    setNotesTitle(ex.notes.title || "Additional Notes");
                    setNotes(ex.notes.content || "");
                    if (ex.notes.content) setOpenNotes(true);
                }
                if (ex.signature) {
                    setSignatureTitle(ex.signature.title || "Add Signature");
                    setSignatureImage(ex.signature.path
                        ? (ex.signature.path.startsWith('http') ? ex.signature.path : `${API_BASE}${ex.signature.path.startsWith('/') ? '' : '/'}${ex.signature.path}`)
                        : null);
                }
                if (ex.attachment) {
                    setAttachmentTitle(ex.attachment.title || "Attachments");
                    if (ex.attachment.path) setAttachment(true);
                }
                if (ex.additionalInfo) {
                    setAdditionalInfo(ex.additionalInfo || []);
                    if (ex.additionalInfo.length > 0) setAdditionInfo(true);
                }
            }

            if (data.totalInWords) {
                setShowTotalAmount(data.totalInWords.show);
                setAmountWordsTitle(data.totalInWords.title);
                setAmountWords(data.totalInWords.value);
            }

        } catch (err) {
            console.error("Error fetching PO data:", err);
            setActionError("Failed to load Purchase Order data.");
        }
    };

    const [terms, setTerms] = useState([]);
    const [paymentTerms, setPaymentTerms] = useState([]);

    const handleItemChange = (index, field, value) => {
        setItems((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };
            return updated;
        });
    };

    const handlePRChange = (event) => {
        const prId = Number(event.target.value);
        setSelectedPR(prId);
        setFormData(prev => ({ ...prev, prId }));
        const selectedRequest = purchaseRequests.find(pr => pr.id === prId);
        if (selectedRequest) {
            setItems(selectedRequest.items || []);
        } else {
            setItems([]);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const calculateRowWithFormulas = (item, columns) => {
        const context = {
            ...item,
            gst: Number(item.gst || item.gstRate) || 0,
            quantity: Number(item.quantity) || 0,
            unit_price: Number(item.unitPrice || item.unit_price) || 0,
            subtotal: Number(item.subtotal || (Number(item.quantity || 0) * Number(item.unitPrice || 0))) || 0,
        };

        const FIXED_REFS = { A1: "quantity", B1: "unit_price", C1: "gst" };
        const refMap = { ...FIXED_REFS };
        columns.forEach((col, i) => {
            const letter = String.fromCharCode(68 + i);
            refMap[`${letter}1`] = col.column_name;
        });

        const translateFormula = (formula) => {
            const refs = Object.keys(refMap).sort((a, b) => b.length - a.length);
            let out = formula;
            refs.forEach(ref => {
                out = out.replace(new RegExp(ref, "g"), refMap[ref]);
            });
            return out;
        };

        columns.forEach(col => {
            if (col.column_type === "Formula" && col.formula) {
                try {
                    const resolvedFormula = translateFormula(col.formula);
                    const fn = new Function("ctx", `with (ctx) { return ${resolvedFormula}; }`);
                    const val = fn(context);
                    context[col.column_name] = Number(val) || 0;
                } catch (err) {
                    context[col.column_name] = 0;
                }
            }
        });
        return context;
    };

    const itemsWithCalculations = items.map((item) => {
        const qty = Number(item.quantity) || 0;
        const price = Number(item.unitPrice || item.unit_price) || 0;
        const gst = Number(item.gstRate || item.gst) || 0;
        const subtotal = qty * price;

        let discount = 0;
        if (discountType === "item") {
            const rawDiscountValue = Number(itemDiscountValue.value) || 0;
            if (rawDiscountValue > 0) {
                if (itemDiscountValue.type === "percentage") {
                    discount = (subtotal * rawDiscountValue) / 100;
                } else {
                    discount = rawDiscountValue;
                }
            } else {
                discount = Number(item.discountAmount || 0);
            }
        } else if (item.discountAmount > 0) {
            discount = Number(item.discountAmount);
        }

        const discountedSubtotal = subtotal - discount;
        const gstAmount = (discountedSubtotal * gst) / 100;
        const rowTotalAmount = discountedSubtotal + gstAmount;

        return {
            ...item,
            quantity: qty,
            unit_price: price, // normalized
            gst: gst, // normalized
            subtotal,
            discount,
            discountedSubtotal,
            gstAmount,
            totalAmount: rowTotalAmount,
        };
    });

    const isStateSelected = orderByState && orderToState;
    const normalizeState = (stateStr) => (stateStr || "").trim().toLowerCase();
    const isSameState = isStateSelected && normalizeState(orderByState) === normalizeState(orderToState);
    const isInterState = !isStateSelected || normalizeState(orderByState) !== normalizeState(orderToState);

    const visibleColumns = columns.filter(col => {
        if (col.hidden_status) return false;
        if (isInterState && ["CGST", "SGST"].includes(col.column_name)) return false;
        if (isSameState && col.column_name === "IGST") return false;
        return true;
    });

    const effectiveSymbol = numberFormat.customSymbol?.trim() ? numberFormat.customSymbol : numberFormat.currencySymbol;
    const effectiveLocale = numberFormat.locale || "en-IN";

    const totalAmountValue = itemsWithCalculations.reduce((sum, item) => sum + item.subtotal, 0);
    const itemsGstAmount = itemsWithCalculations.reduce((sum, item) => sum + item.gstAmount, 0);
    const totalItemDiscount = itemsWithCalculations.reduce((sum, item) => sum + (item.discount || 0), 0);
    const discountedAmount = itemsWithCalculations.reduce((sum, item) => sum + item.discountedSubtotal, 0);
    const grossAmount = discountedAmount + itemsGstAmount;
    const totalDiscountValue = discountType === "total" ? (parseFloat(discountValue) || 0) : 0;
    const netAmount = grossAmount - totalDiscountValue;

    useEffect(() => {
        setAmountWords(amountInWords(netAmount));
    }, [netAmount]);

    const handleApprovedBySelection = (event) => {
        const { value } = event.target;
        setFormData(prev => ({ ...prev, approvedByIds: Array.isArray(value) ? value : [] }));
    };

    const handleSubmit = async () => {
        try {
            const formDataToSend = new FormData();
            const processedItems = await Promise.all(
                itemsWithCalculations.map(async (item, index) => {
                    const calculatedItem = calculateRowWithFormulas(item, columns);
                    const dynamicData = {};
                    visibleColumns.forEach(col => {
                        dynamicData[col.column_name] = calculatedItem[col.column_name];
                    });

                    let discountAmt = item.discount || 0;

                    const baseGst = Number(item.gstAmount || 0);
                    const cgst = isSameState ? baseGst / 2 : 0;
                    const sgst = isSameState ? baseGst / 2 : 0;
                    const igst = !isSameState ? baseGst : 0;

                    let purchaseImagePath = item.purchaseImage || "";
                    if (item.purchaseImage instanceof File) {
                        formDataToSend.append(`purchaseImage_${index}`, item.purchaseImage);
                        purchaseImagePath = `purchaseImage_${index}`;
                    }

                    return {
                        itemId: item.item_id || item.itemId,
                        itemDescription: item.item_description || item.itemDescription,
                        quantity: item.quantity,
                        unitPrice: item.unit_price,
                        gstRate: item.gst,
                        amount: item.discountedSubtotal,
                        cgst, sgst, igst,
                        dynamicFields: dynamicData,
                        purchaseImage: purchaseImagePath,
                        discountAmount: discountAmt,
                        netAmount: Number(item.totalAmount || 0),
                        remarks: item.remarks || "",
                        imgUrl: item.imgUrl || "",
                    };
                })
            );

            const payload = {
                ...formData,
                approvedBy: formData.approvedByIds,
                order_by: orderByID,
                order_to: orderToID,
                items: processedItems,
                totalAmount: totalAmountValue,
                totalDiscountAmount: totalDiscountValue,
                discountAmount: totalItemDiscount,
                taxAmount: itemsGstAmount,
                netAmount: netAmount,
                totalInWords: {
                    show: showTotalAmount,
                    title: amountWordsTitle,
                    value: amountWords,
                },
                termsAndConditions: {
                    title: ConditionsTitle,
                    items: terms.map((t, index) => ({ order: index + 1, text: t.text }))
                },
                paymentTermsData: {
                    title: PaymentsTermsTitle,
                    items: paymentTerms.map((t, index) => ({ order: index + 1, text: t.text }))
                },
                advancedOptions,
                currency: numberFormat,
                signatureTitle,
                notesTitle: NotesTitle,
                notesContent: notes,
                attachmentTitle: AttachmentTitle,
                additionalInfoTitle: AdditionInfoTitle,
                additionalInfo
            };

            const jsonFields = ["items", "approvedBy", "additionalInfo", "totalInWords", "termsAndConditions", "paymentTermsData", "advancedOptions", "currency"];
            jsonFields.forEach(key => {
                if (payload[key] !== undefined) formDataToSend.append(key, JSON.stringify(payload[key]));
            });

            const primitiveFields = [
                "prId", "order_by", "order_to", "expectedDeliveryDate",
                "signatureTitle", "notesTitle", "notesContent", "attachmentTitle", "additionalInfoTitle",
                "totalDiscountAmount", "discountAmount", "totalAmount", "taxAmount", "netAmount"
            ];
            primitiveFields.forEach(key => {
                if (payload[key] !== undefined) formDataToSend.append(key, payload[key]);
            });

            if (signatureData) {
                const byteString = atob(signatureData.split(",")[1]);
                const ab = new ArrayBuffer(byteString.length);
                const ia = new Uint8Array(ab);
                for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
                formDataToSend.append("signatureFile", new Blob([ab], { type: "image/png" }), "signature.png");
            } else if (signatureImage && signatureImage.startsWith("data:image")) {
                const byteString = atob(signatureImage.split(",")[1]);
                const ab = new ArrayBuffer(byteString.length);
                const ia = new Uint8Array(ab);
                for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
                formDataToSend.append("signatureFile", new Blob([ab], { type: "image/png" }), "signature.png");
            }

            if (attachmentFile) formDataToSend.append("attachmentFile", attachmentFile);

            await api.put(`/procurement/purchase-orders/${poId}`, formDataToSend, { headers: { "Content-Type": "multipart/form-data" } });
            setSnackbarMessage("Purchase Order Updated Successfully");
            setSnackbarSeverity("success");
            setSnackbarOpen(true);
            navigate("/procurement", { state: { tab: 1 } });

        } catch (err) {
            console.error("Error updating Purchase Order:", err);
            setSnackbarMessage("Error updating Purchase Order. Check console.");
            setSnackbarSeverity("error");
            setSnackbarOpen(true);
        }
    };

    const resolveUserName = (userLike) => {
        if (!userLike) return 'Unknown';
        if (typeof userLike === 'string') return userLike;
        if (typeof userLike === 'number') return `User #${userLike}`;
        const { firstName, lastName, email, id } = userLike;
        const nameParts = [firstName, lastName].filter(Boolean);
        return nameParts.length ? nameParts.join(' ') : (email || `User #${id || '?'}`);
    };

    const formatCellValue = (value, col) => {
        const num = Number(value ?? 0);
        if ((col.column_type || "").toLowerCase() === "currency") {
            return `${effectiveSymbol} ${num.toFixed(2)}`;
        }
        return num.toFixed(2);
    };

    return (
        <Box sx={{ p: 3 }}>
            {loading ? <LinearProgress sx={{ mb: 2 }} /> : null}
            {error || actionError ? <Alert severity='error' sx={{ mb: 2 }}>{error || actionError}</Alert> : null}

            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
                <Box>
                    <Typography variant="h5" sx={{ mb: 1, fontWeight: 700 }}>Update Purchase Order</Typography>
                    <StepHeader />
                </Box>
                {selectedBusiness?.logoFile && (
                    <Avatar
                        src={`${API_BASE}/${selectedBusiness.logoFile}`}
                        variant="rounded"
                        sx={{ width: 80, height: 80, border: "1px solid #ddd", p: 1, bgcolor: "#fff" }}
                    />
                )}
            </Box>

            <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                        <InputLabel>Purchase Request</InputLabel>
                        <Select name="prId" value={selectedPR} label="Purchase Request" onChange={handlePRChange}>
                            {purchaseRequests.map((pr) => (
                                <MenuItem key={pr.id} value={pr.id}>{pr.pr_number}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                    <TextField fullWidth label="Release Order Date" name="orderDate" type="date" InputLabelProps={{ shrink: true }} value={formData.orderDate} onChange={handleChange} />
                </Grid>
                <Grid item xs={12} md={6}>
                    <TextField fullWidth label="Expected Delivery Date" name="expectedDeliveryDate" type="date" InputLabelProps={{ shrink: true }} value={formData.expectedDeliveryDate} onChange={handleChange} />
                </Grid>
                <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                        <InputLabel id="approved-by-label">Send for approval</InputLabel>
                        <Select labelId="approved-by-label" label="Approved By" multiple value={formData.approvedByIds} onChange={handleApprovedBySelection}
                            renderValue={(selected) => selected.map(id => {
                                const matched = approvers.find(u => u.id === id);
                                return matched ? resolveUserName(matched) : `User #${id}`;
                            }).join(', ')}>
                            {approvers.map((u) => (
                                <MenuItem key={u.id} value={u.id}>
                                    <Checkbox checked={formData.approvedByIds.includes(u.id)} />
                                    <ListItemText primary={resolveUserName(u)} secondary={u.role || u.department} />
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </Grid>
            </Grid>

            <Grid container spacing={3} sx={{ mt: 3 }}>
                <Grid item xs={12} md={6}>
                    <OrderByCard initialId={orderByID} onBusinessSelect={(biz) => { setSelectedBusiness(biz); setOrderByState(biz?.state || ""); setOrderByID(biz?.id || ""); }} />
                </Grid>
                <Grid item xs={12} md={6}>
                    <OrderToCard initialId={orderToID} onBusinessSelect={(sup) => { setOrderToState(sup?.state || ""); setOrderToID(sup?.id || ""); }} />
                </Grid>
            </Grid>

            <Grid container spacing={2} sx={{ mt: 3, mx: 1 }}>
                <FormateSection 
                    numberFormat={numberFormat} 
                    setNumberFormat={setNumberFormat} 
                    onColumnsUpdate={fetchColumns} 
                    initialColumns={columns}
                />
            </Grid>

            <Typography variant='h6' sx={{ mt: 4, mb: 2 }}>Purchased Items Details</Typography>
            <TableContainer component={Paper} variant="outlined">
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Item Name</TableCell>
                            <TableCell align="right">Quantity</TableCell>
                            <TableCell align="right">Unit Price</TableCell>
                            <TableCell align="right">GST</TableCell>
                            <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, width: 34 }} />
                            {/* {discountType === "item" && <TableCell align="right">Discount</TableCell>} */}
                            {visibleColumns.map(col => (
                                <TableCell key={col.column_name} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                    {col.column_name}
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {itemsWithCalculations.map((item, index) => {
                            const cal = calculateRowWithFormulas(item, columns);
                            const isExpanded = expandedPoItemIndex === index;
                            return (
                                <React.Fragment key={index}>
                                    <TableRow>
                                        <TableCell>{item.item_description || item.itemDescription}</TableCell>
                                        <TableCell align="right">{item.quantity}</TableCell>
                                        <TableCell align="right">{item.unitPrice || item.unit_price}</TableCell>
                                        <TableCell align="right">
                                            <TextField
                                                variant="standard"
                                                size="small"
                                                type="number"
                                                value={item.gst}
                                                onChange={(e) => handleItemChange(index, "gst", Number(e.target.value))}
                                                sx={{ width: 60 }}
                                                inputProps={{ style: { textAlign: 'right' } }}
                                                InputProps={{ endAdornment: '%' }}
                                            />
                                        </TableCell>
                                        <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 0.5 }}>
                                            <IconButton size="small" onClick={() => setExpandedPoItemIndex(isExpanded ? null : index)}>
                                                {isExpanded ? <KeyboardArrowUp fontSize="small" /> : <KeyboardArrowDown fontSize="small" />}
                                            </IconButton>
                                        </TableCell>
                                        {/* {discountType === "item" && (
                                            <TableCell align="right">
                                                <TextField
                                                    variant="standard"
                                                    size="small"
                                                    type="number"
                                                    value={item.discountAmount || 0}
                                                    onChange={(e) => handleItemChange(index, "discountAmount", Number(e.target.value))}
                                                    sx={{ width: 80 }}
                                                    inputProps={{ style: { textAlign: 'right' } }}
                                                />
                                            </TableCell>
                                        )} */}
                                        {visibleColumns.map(col => (
                                            <TableCell key={col.column_name} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                {formatCellValue(cal[col.column_name], col)}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                    <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                        <TableCell colSpan={5} sx={{ py: 0 }}>
                                            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                <Box sx={{ p: 1.5, mb: 1, border: '1px solid #e2e8f0', borderRadius: '8px', bgcolor: '#f8fafc' }}>
                                                    {visibleColumns.map(col => (
                                                        <Box key={col.column_name} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                                                            <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569' }}>{col.column_name}</Typography>
                                                            <Typography variant="caption" sx={{ fontWeight: 600 }}>{formatCellValue(cal[col.column_name], col)}</Typography>
                                                        </Box>
                                                    ))}
                                                </Box>
                                            </Collapse>
                                        </TableCell>
                                    </TableRow>
                                    {(item.remarks || item.purchaseImage || item.imgUrl) && (
                                        <TableRow>
                                            <TableCell colSpan={5 + visibleColumns.length}>
                                                <Box sx={{ display: "flex", gap: 3, alignItems: 'center' }}>
                                                    {item.remarks && <Typography variant="body2"><strong>Note:</strong> {item.remarks}</Typography>}
                                                    {item.purchaseImage && <img src={item.purchaseImage.startsWith('http') ? item.purchaseImage : `${API_BASE}/${item.purchaseImage}`} alt="item" style={{ height: 50 }} />}
                                                    {item.imgUrl && <a href={item.imgUrl} target="_blank" rel="noreferrer">View URL</a>}
                                                </Box>
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </TableBody>
                </Table>
            </TableContainer>

            <Grid container spacing={3} sx={{ mt: 4 }}>
                <Grid item xs={12} md={7}>
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
                        {!openNotes && <Button size="small" startIcon={<NotesOutlinedIcon />} variant="outlined" onClick={() => setOpenNotes(true)}>Add Notes</Button>}
                        {!Attachment && <Button size="small" startIcon={<AttachFileOutlinedIcon />} variant="outlined" onClick={() => setAttachment(true)}>Add Attachment</Button>}
                        {!AdditonalInfo && <Button size="small" startIcon={<InfoOutlinedIcon />} variant="outlined" onClick={() => setAdditionInfo(true)}>Add Additional Info</Button>}
                    </Box>

                    {AdditonalInfo && (
                        <Box sx={{ mb: 3 }}>
                            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                                <TextField
                                    variant="standard"
                                    value={AdditionInfoTitle}
                                    onChange={(e) => setAdditionInfoTitle(e.target.value)}
                                    sx={{
                                        flex: 1,
                                        "& input": {
                                            fontSize: "16px",
                                            borderBottom: "1px dotted #000",
                                            fontWeight: '600'
                                        },
                                    }}
                                />
                                <IconButton size="small" onClick={() => { setAdditionInfo(false); setAdditionalInfo([]); }}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>

                            <Box sx={{ mt: 2, maxWidth: 350 }}>
                                {showSelect && (
                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                        <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 500 }}>
                                            Select Field
                                        </Typography>
                                        <CustomTailwindSelect
                                            value={""}
                                            label="Select Field"
                                            options={customFields.map((field) => ({
                                                value: field.id,
                                                label: field.label
                                            }))}
                                            onChange={(e) => {
                                                const fieldId = e.target.value;
                                                const field = customFields.find(f => f.id === fieldId);

                                                if (field) {
                                                    setAdditionalInfo(prev => ([
                                                        ...prev,
                                                        { label: field.label, value: field.value }
                                                    ]));
                                                }
                                                setShowSelect(false);
                                            }}
                                        />
                                    </Box>
                                )}
                            </Box>

                            <Box sx={{ mt: 2 }}>
                                {additionalInfo.map((info, idx) => (
                                    <Box key={idx} sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center' }}>
                                        <TextField 
                                            label="Label" 
                                            size="small" 
                                            value={info.label} 
                                            onChange={(e) => {
                                                const updated = [...additionalInfo];
                                                updated[idx].label = e.target.value;
                                                setAdditionalInfo(updated);
                                            }} 
                                        />
                                        <TextField 
                                            label="Value" 
                                            size="small" 
                                            value={info.value} 
                                            onChange={(e) => {
                                                const updated = [...additionalInfo];
                                                updated[idx].value = e.target.value;
                                                setAdditionalInfo(updated);
                                            }} 
                                        />
                                        <IconButton size="small" onClick={() => setAdditionalInfo(additionalInfo.filter((_, i) => i !== idx))}>
                                            <CloseIcon fontSize="small" />
                                        </IconButton>
                                    </Box>
                                ))}
                                <Box sx={{ display: 'flex', gap: 1 }}>
                                    <Button size="small" variant="outlined" onClick={() => setAdditionalInfo([...additionalInfo, { label: "", value: "" }])}>+ Add Field</Button>
                                    <Button size="small" variant="outlined" onClick={() => setShowSelect(true)}>+ Add Custom Field</Button>
                                </Box>
                            </Box>
                        </Box>
                    )}

                    <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
                        <MenuItem onClick={() => { setDiscountType("total"); setAnchorEl(null); }}>Total Discount</MenuItem>
                        <MenuItem onClick={() => { setDiscountType("item"); setAnchorEl(null); }}>Item-wise Discount</MenuItem>
                    </Menu>



                    {openNotes && (
                        <Box sx={{ mb: 3 }}>
                            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                                <TextField
                                    variant="standard"
                                    value={NotesTitle}
                                    onChange={(e) => setNotesTitle(e.target.value)}
                                    sx={{
                                        flex: 1,
                                        "& input": {
                                            fontSize: "16px",
                                            borderBottom: "1px dotted #000",
                                            fontWeight: '600'
                                        },
                                    }}
                                />
                                <IconButton size="small" onClick={() => { setOpenNotes(false); setNotes(""); }}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>
                            <Box sx={{ 
                                "& .ql-container": { borderBottomLeftRadius: "8px", borderBottomRightRadius: "8px" },
                                "& .ql-toolbar": { borderTopLeftRadius: "8px", borderTopRightRadius: "8px" }
                            }}>
                                <ReactQuill 
                                    theme="snow" 
                                    value={notes} 
                                    onChange={setNotes} 
                                    style={{ height: '200px', marginBottom: '40px' }}
                                />
                            </Box>
                        </Box>
                    )}

                    {Attachment && (
                        <Box sx={{ mb: 3, p: 2, border: "1px dashed #ccc", borderRadius: 1 }}>
                            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                                <Typography variant="subtitle2">Attachments</Typography>
                                <IconButton size="small" onClick={() => { setAttachment(false); setAttachmentFile(null); }}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>
                            <input type="file" onChange={(e) => setAttachmentFile(e.target.files[0])} />
                        </Box>
                    )}
                </Grid>

                <Grid item xs={12} md={5}>
                    <Box sx={{ p: 2, border: '1px solid #eee', borderRadius: 2, bgcolor: '#fafafa' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                            <Typography>Gross Amount</Typography>
                            <Typography fontWeight={600}>{formatWithSymbol({ value: totalAmountValue, locale: effectiveLocale, symbol: effectiveSymbol })}</Typography>
                        </Box>
                        {discountType === "total" && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                                <TextField
                                    label="Total Discount"
                                    type="number"
                                    size="small"
                                    value={discountValue}
                                    onChange={(e) => setDiscountValue(e.target.value)}
                                />
                                <IconButton size="small" onClick={() => { setDiscountType(null); setDiscountValue(0); }}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>
                        )}

                        {discountType === "item" && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                                <Box sx={{ minWidth: 80 }}>
                                    <CustomTailwindSelect
                                        value={itemDiscountValue.type}
                                        options={[
                                            { value: "amount", label: effectiveSymbol },
                                            { value: "percentage", label: "%" }
                                        ]}
                                        onChange={(e) => setItemDiscountValue({ ...itemDiscountValue, type: e.target.value })}
                                    />
                                </Box>
                                <TextField
                                    label="Item Discount Value"
                                    type="number"
                                    size="small"
                                    value={itemDiscountValue.value}
                                    onChange={(e) => setItemDiscountValue({ ...itemDiscountValue, value: e.target.value })}
                                />
                                <IconButton size="small" onClick={() => { setDiscountType(null); setItemDiscountValue({ type: "amount", value: 0 }); }}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>
                        )}

                        {totalItemDiscount > 0 && (
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                <Typography>Item Discount</Typography>
                                <Typography color="error">- {formatWithSymbol({ value: totalItemDiscount, locale: effectiveLocale, symbol: effectiveSymbol })}</Typography>
                            </Box>
                        )}

                        {discountType === "total" && (
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                <Typography>Discount</Typography>
                                <Typography color="error">- {formatWithSymbol({ value: totalDiscountValue, locale: effectiveLocale, symbol: effectiveSymbol })}</Typography>
                            </Box>
                        )}

                        {isSameState ? (
                            <>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                    <Typography>CGST</Typography>
                                    <Typography>{formatWithSymbol({ value: itemsGstAmount / 2, locale: effectiveLocale, symbol: effectiveSymbol })}</Typography>
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                    <Typography>SGST</Typography>
                                    <Typography>{formatWithSymbol({ value: itemsGstAmount / 2, locale: effectiveLocale, symbol: effectiveSymbol })}</Typography>
                                </Box>
                            </>
                        ) : (
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                <Typography>IGST</Typography>
                                <Typography>{formatWithSymbol({ value: itemsGstAmount, locale: effectiveLocale, symbol: effectiveSymbol })}</Typography>
                            </Box>
                        )}

                        <Divider sx={{ my: 1 }} />
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Typography variant="h6">Net Total</Typography>
                            <Typography variant="h6" color="primary">{formatWithSymbol({ value: netAmount, locale: effectiveLocale, symbol: effectiveSymbol })}</Typography>
                        </Box>

                        <Button
                            startIcon={<LocalOfferOutlinedIcon />}
                            onClick={(e) => setAnchorEl(e.currentTarget)}
                            sx={{
                                textTransform: "none",
                                fontWeight: 500,
                                color: "#7c3aed",
                                mt: 2,
                                justifyContent: "flex-start",
                            }}
                        >
                            Add Discounts
                        </Button>
                    </Box>
                </Grid>
            </Grid>

            {/* Extra Sections: Terms, Payment, etc. */}
            <Box sx={{ mt: 4 }}>
                <Typography variant="h6" gutterBottom>Additional Details</Typography>
                <Grid container spacing={3}>
                    <Grid item xs={12} md={6}>
                        <Box sx={{ p: 2, border: '1px solid #eee', borderRadius: 2 }}>
                            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{ConditionsTitle}</Typography>
                            <DndContext collisionDetection={closestCenter} onDragEnd={(e) => {
                                const { active, over } = e;
                                if (active.id !== over.id) {
                                    setTerms((ts) => {
                                        const oldIdx = ts.findIndex(t => t.id === active.id);
                                        const newIdx = ts.findIndex(t => t.id === over.id);
                                        return arrayMove(ts, oldIdx, newIdx);
                                    });
                                }
                            }}>
                                <SortableContext items={terms.map(t => t.id)} strategy={verticalListSortingStrategy}>
                                    {terms.map((t, idx) => (
                                        <SortableTerm key={t.id} term={t} index={idx}
                                            onChange={(id, val) => {
                                                setTerms(prev => prev.map(term => term.id === id ? { ...term, text: val } : term));
                                            }}
                                            onRemove={() => setTerms(terms.filter((_, i) => i !== idx))} />
                                    ))}
                                </SortableContext>
                            </DndContext>
                            <Button size="small" sx={{ mt: 1 }} onClick={() => setTerms([...terms, { id: Date.now(), text: "" }])}>+ Add Term</Button>
                        </Box>
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <Box sx={{ p: 2, border: '1px solid #eee', borderRadius: 2 }}>
                            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{PaymentsTermsTitle}</Typography>
                            <DndContext collisionDetection={closestCenter} onDragEnd={(e) => {
                                const { active, over } = e;
                                if (active.id !== over.id) {
                                    setPaymentTerms((ts) => {
                                        const oldIdx = ts.findIndex(t => t.id === active.id);
                                        const newIdx = ts.findIndex(t => t.id === over.id);
                                        return arrayMove(ts, oldIdx, newIdx);
                                    });
                                }
                            }}>
                                <SortableContext items={paymentTerms.map(t => t.id)} strategy={verticalListSortingStrategy}>
                                    {paymentTerms.map((t, idx) => (
                                        <SortablePaymentTems key={t.id} term={t} index={idx}
                                            onChange={(id, val) => {
                                                setPaymentTerms(prev => prev.map(term => term.id === id ? { ...term, text: val } : term));
                                            }}
                                            onRemove={() => setPaymentTerms(paymentTerms.filter((_, i) => i !== idx))} />
                                    ))}
                                </SortableContext>
                            </DndContext>
                            <Button size="small" sx={{ mt: 1 }} onClick={() => setPaymentTerms([...paymentTerms, { id: Date.now(), text: "" }])}>+ Add Payment Term</Button>
                        </Box>
                    </Grid>
                </Grid>
            </Box>

            <Box sx={{ mt: 4, display: 'flex', flexDirection: isIphoneCompact ? "column" : "row", justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box item xs={12} md={6}>
                    <Advancedoption options={advancedOptions} setOptions={setAdvancedOptions} />
                </Box>
                <Box item xs={12} md={6}>
                    <Typography variant="subtitle1" fontWeight={600} gutterBottom>Signature</Typography>
                    {signatureImage && (
                        <Box sx={{ mb: 2 }}>
                            <img src={signatureImage} alt="current signature" style={{ maxHeight: 100, border: '1px solid #eee' }} />
                        </Box>
                    )}
                    <Button startIcon={<DrawOutlinedIcon />} variant="outlined" onClick={() => setOpenSignDialog(true)}>
                        {signatureImage ? "Update Signature" : "Add Signature"}
                    </Button>
                </Box>

            </Box>

            <Box sx={{ mt: 6, display: 'flex', gap: 2, justifyContent: 'center' }}>
                <Button variant="contained" size="large" onClick={handleSubmit} sx={{ px: 4 }}>Update Purchase Order</Button>
                <Button variant="outlined" size="large" onClick={() => navigate(-1)} sx={{ px: 4 }}>Cancel</Button>
            </Box>

            <Dialog open={openSignDialog} onClose={() => setOpenSignDialog(false)} fullWidth maxWidth="sm">
                <DialogTitle>Update Signature</DialogTitle>
                <DialogContent>
                    <Tabs value={tab} onChange={(e, v) => setTab(v)}>
                        <Tab label="Image Upload" />
                        <Tab label="Draw" />
                    </Tabs>
                    {tab === 1 && <SignatureCanvas ref={sigCanvasRef} canvasProps={{ width: 500, height: 200, style: { border: '1px solid #ccc', marginTop: 20 } }} />}
                    {tab === 0 && (
                        <Box sx={{ mt: 2 }}>
                            <input type="file" accept="image/*" onChange={(e) => {
                                const file = e.target.files[0];
                                if (file) {
                                    const reader = new FileReader();
                                    reader.onload = (re) => setSignatureData(re.target.result);
                                    reader.readAsDataURL(file);
                                }
                            }} />
                            {signatureData && <img src={signatureData} alt="preview" style={{ width: '100%', marginTop: 10 }} />}
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenSignDialog(false)}>Cancel</Button>
                    <Button variant="contained" onClick={() => {
                        if (tab === 1) setSignatureImage(sigCanvasRef.current.toDataURL());
                        else if (signatureData) setSignatureImage(signatureData);
                        setOpenSignDialog(false);
                    }}>Save Signature</Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbarOpen}
                autoHideDuration={6000}
                onClose={() => setSnackbarOpen(false)}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbarOpen(false)}
                    severity={snackbarSeverity}
                    sx={{ width: '100%' }}
                >
                    {snackbarMessage}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default UpdatePO;
