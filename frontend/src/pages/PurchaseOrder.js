
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from "react-router-dom";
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
    IconButton,
    Tabs,
    Tab,
    FormControlLabel,
    Snackbar,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Collapse,
    useMediaQuery,
    useTheme,
} from '@mui/material';
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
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
import { generatePurchaseOrderPDF } from '../pages/generatePurchaseOrderPDF';
import {
    fetchPurchaseRequestApprovers,
    submitPurchaseOrder,
    approvePurchaseOrder,
    rejectPurchaseOrder
} from '../store/slices/procurementSlice';
import { useParams } from 'react-router-dom';
import FormateSection from './FormateSection';
import { formatWithSymbol } from '../pages/FormateSection';
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import ServicesCharge from './ServicesCharge';
import { Dialog, DialogTitle, DialogContent, DialogActions } from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { amountInWords } from "../utils/amountInWords";
import DrawOutlinedIcon from "@mui/icons-material/DrawOutlined";
import NotesOutlinedIcon from "@mui/icons-material/NotesOutlined";
import AttachFileOutlinedIcon from "@mui/icons-material/AttachFileOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
    DndContext,
    closestCenter
} from "@dnd-kit/core";
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import {
    useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import SortableTerm from './SortableTerm';
import SortablePaymentTems from './SortablePaymentTems';
import Advancedoption from './Advancedoption';
import SignatureCanvas from "react-signature-canvas";
import "react-quill/dist/quill.snow.css";
import ReactQuill from "react-quill";
import CloseIcon from "@mui/icons-material/Close";
import { addCustomField } from '../store/slices/servicesSlice';
import CustomTailwindSelect from "../components/CustomTailwindSelect";

// StepHeader.js
const StepHeader = ({ purchaseOrderId }) => {
    const navigate = useNavigate();
    const openDesignAndShare = () => {
        const purchaseOrderId = "16";
        if (!purchaseOrderId) {
            alert("Please save the Purchase Order first");
            return;
        }
        navigate(`/design-share?poId=${purchaseOrderId}`);
    };

    return (
        <Box sx={{ 
            display: "flex", 
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'flex-start', sm: 'center' }, 
            gap: { xs: 2, sm: 4 }, 
            mb: 3 
        }}>
            {/* Step 1 */}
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
                <Typography fontWeight={600}>Purchase Order Details</Typography>
            </Box>

            {/* Step 2 */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Box sx={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    bgcolor: "grey.400",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 14,
                    fontWeight: 600
                }}>
                    2
                </Box>
                <Typography
                    color="text.secondary"
                    sx={{ cursor: "pointer" }}
                >
                    Design & Share (optional)
                </Typography>
            </Box>
        </Box>
    );
};


const PurchaseOrder = () => {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    const { id } = useParams();

    const [actionError, setActionError] = useState(null);
    const [purchaseOrderId, setPurchaseOrderId] = useState(null);
    const [purchaseRequests, setPurchaseReqID] = useState([]);
    const [suppliers, setSupplierName] = useState([]);
    const [selectedPR, setSelectedPR] = useState('');
    const [items, setItems] = useState([]);
    const [selectedBusiness, setSelectedBusiness] = useState(null);
    const [orderByState, setOrderByState] = useState("");
    const [orderToState, setOrderToState] = useState("");
    const [orderByID, setOrderByID] = useState("");
    const [orderToID, setOrderToId] = useState("");
    const [showPdfTotal, setShowPdfTotal] = useState(true);
    const [expandedPoItemIndex, setExpandedPoItemIndex] = useState(null);
    const [expandedRecommendedIndex, setExpandedRecommendedIndex] = useState(null);
    const [expandedHistoryIndex, setExpandedHistoryIndex] = useState(null);

    const [supplierQuotes, setSupplierQuotes] = useState([]);
    const [selectedQuoteSupplierId, setSelectedQuoteSupplierId] = useState("");
    const [ceoName, setCeoName] = useState("");
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const [anchorEl, setAnchorEl] = useState(null);
    const [discountType, setDiscountType] = useState(null); // "total" | "item" | null
    const [discountValue, setDiscountValue] = useState(0);
    const [itemDiscountValue, setItemDiscountValue] = useState({ type: "amount", value: 0 }); // "amount" | "percentage"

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

    const getApprovedSupplierNameValue = (prId) => {
        if (!prId) return "";

        // 1. Try from loaded purchaseRequests metadata
        const pr = purchaseRequests.find(p => p.id === Number(prId));
        if (pr && pr.quoteDocument) {
            try {
                const quoteData = typeof pr.quoteDocument === 'string' ? JSON.parse(pr.quoteDocument) : pr.quoteDocument;
                const quotes = quoteData.quotes || [];
                const index = pr.adminSelectedQuoteIndex;
                let selectedQuote = (index !== null && index !== undefined) ? quotes[index] : null;
                
                if (!selectedQuote) {
                    selectedQuote = quotes.find(q => q.status === 'SELECTED' || q.status === 'APPROVED' || q.status === 'CEO_APPROVED');
                }
                if (selectedQuote && selectedQuote.supplierName) return selectedQuote.supplierName;
            } catch (e) {}
        }

        // 2. Fallback: Try from the freshly fetched supplierQuotes (synced via API)
        const approvedFromQuotes = supplierQuotes.find(q => 
            q.status === 'SELECTED' || q.status === 'APPROVED' || q.status === 'CEO_APPROVED'
        );
        
        if (approvedFromQuotes) {
            return approvedFromQuotes.supplierName || (approvedFromQuotes.supplier && approvedFromQuotes.supplier.name) || "";
        }

        return "";
    };
    const [signatureImage, setSignatureImage] = useState(null);
    const [openNotes, setOpenNotes] = useState(false);
    const [notes, setNotes] = useState("");
    const [Attachment, setAttachment] = useState(false);
    const [AdditonalInfo, setAdditionInfo] = useState(false);

    const [signatureData, setSignatureData] = useState(null); // base64

    // Advanced Options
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

    const [recommendedProducts, setRecommendedProducts] = useState([]);
    const [previousProducts, setPreviousProducts] = useState([]);
    const [loadingRecommendations, setLoadingRecommendations] = useState(false);
    const [appliedRecommendations, setAppliedRecommendations] = useState({});
    const [appliedHistory, setAppliedHistory] = useState({});
    const [refTab, setRefTab] = useState(0);
    const [isRefExpanded, setIsRefExpanded] = useState(true);

    // Catalog product info (aggregated from all PR items with catalogProduct data)
    const [catalogProductInfo, setCatalogProductInfo] = useState(null);

    const handleRefTabChange = (event, newValue) => {
        setRefTab(newValue);
    };

    const saveDrawnSignature = () => {
        if (!sigCanvasRef.current.isEmpty()) {
            const base64 = sigCanvasRef.current.toDataURL("image/png");
            setSignatureData(base64); // 🔥 store it
        }
    };

    const customFields = useSelector(
        (state) => state.services.customFields
    );

    const [selectedField, setSelectedField] = useState("");
    const [openDialog, setOpenDialog] = useState(false);

    const [additionalInfo, setAdditionalInfo] = useState([]);

    const [OpenCustomFieldDialog, setOpenCustomFieldDialog] = useState(false);

    // dialog inputs
    const [label, setLabel] = useState("");
    const [value, setValue] = useState("");
    const [isDefault, setIsDefault] = useState(false);

    const [selectedFieldId, setSelectedFieldId] = useState("");

    const [openDropdown, setOpenDropdown] = useState(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!event.target.closest('.custom-dropdown')) {
                setOpenDropdown(null);
            }
        };
        if (typeof document !== 'undefined') {
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, []);

    const dropdownPanelStyle = "absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-[8px] flex flex-col shadow-2xl z-[100] overflow-hidden";
    const dropdownTriggerStyle = "w-full flex items-center justify-between px-3.5 py-3.5 border border-[#c4c4c4] hover:border-gray-800 rounded-[4px] bg-transparent text-gray-900 focus:outline-none focus:border-[#1976d2] focus:ring-1 focus:ring-[#1976d2] transition-all duration-100 h-[56px] shadow-sm";
    const dropdownItemStyle = "w-full text-left px-4 py-2.5 text-sm transition-all duration-75 hover:bg-orange-600 hover:text-white text-gray-700 font-medium";

    const [columns, setColumns] = useState([]);
    const isFetchingColumns = useRef(false);

    const MAX_FILE_SIZE = 10 * 1024 * 1024;

    const [attachmentFile, setAttachmentFile] = useState(null);
    const [attachmentError, setAttachmentError] = useState("");

    const selectedFieldData = customFields.find(
        (f) => f.id === selectedField
    );

    useEffect(() => {
        fetchColumns();
    }, []);

    useEffect(() => {
        if (!selectedFieldId) return;

        const selectedField = customFields.find(
            (f) => f.id === selectedFieldId
        );

        if (selectedField) {
            setLabel(selectedField.label || "");
            setValue(selectedField.value || "");
            setIsDefault(!!selectedField.isDefault);
        }
    }, [selectedFieldId, customFields]);

    useEffect(() => {
        if (id) {
            fetchPO();
        }
    }, [id]);

    const fetchPO = async () => {
        try {
            const res = await api.get(`/procurement/purchase-orders/${id}`);

            const data = res.data.poData; // ✅ IMPORTANT

            setFormData({
                prId: data.prId,
                orderDate: data.orderDate,
                expectedDeliveryDate: data.expectedDeliveryDate,
            });

            setSelectedPR(Number(data.prId));

            // Load PO items
            setItems(data.items || []);
        } catch (err) {
            console.error(err);
        }
    };

    const handleSelectChange = (e) => {
        setSelectedFieldId(e.target.value);
        setOpenDialog(true);
    };

    const fetchColumns = useCallback(async () => {
        if (isFetchingColumns.current) return;
        isFetchingColumns.current = true;
        try {
            const res = await api.get("/purchaseOrderField/get_columns");
            setColumns(res.data.columns || []);
        } catch (err) {
            console.error("Error fetching columns:", err);
        } finally {
            isFetchingColumns.current = false;
        }
    }, []);

    const calculateRowWithFormulas = (item, columns) => {
        const context = {
            ...item,
            gst: Number(item.gst) || 0,
            quantity: Number(item.quantity) || 0,
            unit_price: Number(item.unit_price) || 0,
            subtotal: Number(item.subtotal) || 0,
        };

        // Fixed column refs (A1=quantity, B1=unit_price, C1=gst)
        const FIXED_REFS = {
            A1: "quantity",
            B1: "unit_price",
            C1: "gst",
        };

        // Build ref map including dynamic columns (D1, E1, ...)
        const refMap = { ...FIXED_REFS };
        columns.forEach((col, i) => {
            const letter = String.fromCharCode(68 + i); // D=68
            refMap[`${letter}1`] = col.column_name;
        });

        // Translate cell refs in formula to field names
        const translateFormula = (formula) => {
            const refs = Object.keys(refMap).sort((a, b) => b.length - a.length);
            let out = formula;
            refs.forEach(ref => {
                out = out.replace(new RegExp(ref, "g"), refMap[ref]);
            });
            return out;
        };

        // CSP-safe formula evaluator (NO new Function / eval)
        // Supports: +, -, *, / with parentheses and context variable references
        const safeEval = (formula, ctx) => {
            try {
                // Replace context variable names with their numeric values
                let expr = formula;
                // Sort keys by length descending to avoid partial replacements (e.g. unit_price before unit)
                const keys = Object.keys(ctx).sort((a, b) => b.length - a.length);
                keys.forEach(key => {
                    const regex = new RegExp(`\\b${key}\\b`, 'g');
                    expr = expr.replace(regex, Number(ctx[key]) || 0);
                });
                // Only allow numbers, operators, parens and whitespace
                if (!/^[\d\s+\-*/().]+$/.test(expr)) return 0;
                // Use Function constructor replacement via a manually parsed approach
                // We use an iterative numeric evaluator using a stack
                const tokens = expr.match(/\d+\.?\d*|[+\-*/()]/g) || [];
                const output = [];
                const ops = [];
                const precedence = { '+': 1, '-': 1, '*': 2, '/': 2 };
                const applyOp = () => {
                    const op = ops.pop();
                    const b = output.pop();
                    const a = output.pop();
                    if (op === '+') output.push(a + b);
                    else if (op === '-') output.push(a - b);
                    else if (op === '*') output.push(a * b);
                    else if (op === '/') output.push(b !== 0 ? a / b : 0);
                };
                tokens.forEach(token => {
                    if (!isNaN(token)) {
                        output.push(parseFloat(token));
                    } else if (token === '(') {
                        ops.push(token);
                    } else if (token === ')') {
                        while (ops.length && ops[ops.length - 1] !== '(') applyOp();
                        ops.pop();
                    } else if (precedence[token]) {
                        while (ops.length && precedence[ops[ops.length - 1]] >= precedence[token]) applyOp();
                        ops.push(token);
                    }
                });
                while (ops.length) applyOp();
                return output[0] || 0;
            } catch (e) {
                return 0;
            }
        };

        columns.forEach(col => {
            if (col.column_type === "Formula" && col.formula) {
                try {
                    const resolvedFormula = translateFormula(col.formula);
                    const value = safeEval(resolvedFormula, context);
                    // Store the result back in context so subsequent formulas can use it
                    context[col.column_name] = Number(value) || 0;
                } catch (err) {
                    console.error(`Error calculating formula for column "${col.column_name}":`, err);
                    context[col.column_name] = 0;
                }
            }
        });

        return context;
    };

    const open = Boolean(anchorEl);
    const {
        purchaseOrders = [],
        approvers = [],
    } = useSelector((state) => state.procurement);
    const [editingCell, setEditingCell] = useState({
        rowIndex: null,
        field: null,
    });
    const { user } = useSelector((state) => state.auth);
    const visiblePurchaseOrders = purchaseOrders.filter(
        (po) => po.status !== 'APPROVED'
    );

    const itemsWithCalculations = items.map((item) => {
        const qty = Number(item.quantity) || 0;
        const price = Number(item.unit_price) || 0;
        const gst = Number(item.gst) || 18;
        const subtotal = qty * price;

        let discount = 0;
        if (discountType === "item") {
            const rawDiscountValue = Number(itemDiscountValue.value) || 0;
            if (itemDiscountValue.type === "percentage") {
                discount = (subtotal * rawDiscountValue) / 100;
            } else {
                discount = rawDiscountValue;
            }
        }

        const discountedSubtotal = subtotal - discount;
        const gstAmount = (discountedSubtotal * gst) / 100;
        const totalAmount = discountedSubtotal + gstAmount;

        return {
            ...item,
            quantity: qty,
            unit_price: price,
            gst: gst,
            subtotal,
            discount,
            discountedSubtotal,
            gstAmount,
            totalAmount,
        };
    });

    const [terms, setTerms] = useState([
        { id: "1", text: "WALL MOUNT FREE" },
        { id: "2", text: "3 Years REPLACEMENT Warranty" },
        { id: "3", text: "Delivery To 3 TO 4 Days" },
        { id: "4", text: "Courier Charges - First time Ninja will pay during replacement, return charges Eye Plus will bear the cost" }
    ]);

    const [paymentTerms, setPaymentTerms] = useState([]);

    const handleTermChange = (index, value) => {
        const updatedTerms = [...terms];
        updatedTerms[index] = value;
        setTerms(updatedTerms);
    };

    const addTerm = () => {
        setTerms([
            ...terms,
            { id: Date.now().toString(), text: "" }
        ]);
    };

    const addPaymentTerm = () => {
        setPaymentTerms([
            ...paymentTerms,
            { id: Date.now().toString(), text: "" }
        ]);
    };

    const removeTerm = (id) => {
        setTerms((prev) => prev.filter((t) => t.id !== id));
    };

    const removePaymentTerm = (id) => {
        setPaymentTerms((prev) => prev.filter((t) => t.id !== id));
    };

    const handleClick = (event) => {
        setAnchorEl(event.currentTarget);
    };

    const handleClose = () => {
        setAnchorEl(null);
    };

    const getTodayDate = () => {
        return new Date().toISOString().split("T")[0];
    };

    const isStateSelected = orderByState && orderToState;

    const normalizeState = (stateStr) => (stateStr || "").trim().toLowerCase();

    const isSameState =
        isStateSelected && normalizeState(orderByState) === normalizeState(orderToState);

    const isInterState =
        !isStateSelected || normalizeState(orderByState) !== normalizeState(orderToState);


    const visibleColumns = columns.filter(col => {

        // user-hidden
        if (col.hidden_status) return false;

        // InterState (default) → hide CGST & SGST
        if (isInterState && ["CGST", "SGST"].includes(col.column_name)) {
            return false;
        }

        // SameState → hide IGST
        if (isSameState && col.column_name === "IGST") {
            return false;
        }

        return true;
    });

    const formatCellValue = (value, col) => {
        const num = Number(value ?? 0);

        const type = (col.column_type || "").toLowerCase();

        if (type === "currency") {
            return `${effectiveSymbol} ${num.toFixed(2)}`;
        }

        return num.toFixed(2);
    };



    const [numberFormat, setNumberFormat] = useState({
        format: "india",          // "india" | "us" | "custom"
        locale: "en-IN",
        currency: "INR",
        decimalOption: "99.00",
        customSymbol: "₹",
        currencySymbol: "₹",
    });

    // ---------- ITEM TOTALS ----------
    const itemsBaseAmount = itemsWithCalculations.reduce(
        (sum, item) => sum + item.subtotal,
        0
    );

    const itemsGstAmount = itemsWithCalculations.reduce(
        (sum, item) => sum + item.gstAmount,
        0
    );


    // ---------- FINAL TOTALS ----------
    const totalAmount = itemsWithCalculations.reduce(
        (sum, item) => sum + item.subtotal,
        0
    );

    const totalDiscountValue = parseFloat(discountValue) || 0;

    const totalDiscount = itemsWithCalculations.reduce(
        (sum, item) => sum + (item.subtotal - item.discountedSubtotal),
        0
    );

    // Ensure everything has a proper number fallback
    // const discountAmount = parseFloat(discountValue) || 0;
    // ---------- TAXABLE ----------
    const discountedAmount = itemsWithCalculations.reduce(
        (sum, item) => sum + item.discountedSubtotal,
        0
    );

    // ---------- GST ----------
    const totalGstAmount = itemsGstAmount;

    // ---------- TOTAL BEFORE FINAL DISCOUNT ----------
    const grossAmount = discountedAmount + totalGstAmount;

    // ---------- APPLY TOTAL DISCOUNT ----------
    const finalDiscount =
        discountType === "total" ? totalDiscountValue : 0;

    // ---------- FINAL NET AMOUNT ----------
    const netAmount = grossAmount - finalDiscount;
    // const netAmount =
    //     totalAmount + totalGstAmount - discountAmount;

    useEffect(() => {
        setAmountWords(amountInWords(netAmount));
    }, [netAmount]);


    const [formData, setFormData] = useState({
        poNumber: '',
        supplierId: '',
        prId: '',
        order_by: '',
        order_to: '',
        orderDate: getTodayDate(),
        approvedByIds: [],
        order_name: '',
        expectedDeliveryDate: '',
        refId: '',
        paymentTerms: '',
        specialInstructions: ''
    });

    const dispatch = useDispatch();

    const [actionSuccess, setActionSuccess] = useState(null);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => {
            const updated = { ...prev, [name]: value };
            // Validate: expectedDeliveryDate must be after orderDate
            if (name === 'expectedDeliveryDate' || name === 'orderDate') {
                const orderDate = name === 'orderDate' ? value : prev.orderDate;
                const deliveryDate = name === 'expectedDeliveryDate' ? value : prev.expectedDeliveryDate;
                if (orderDate && deliveryDate && deliveryDate <= orderDate) {
                    setSnackbar({
                        open: true,
                        message: 'Expected Delivery Date must be a future date after the Release Order Date.',
                        severity: 'error'
                    });
                    // Don't update the invalid date
                    if (name === 'expectedDeliveryDate') return prev;
                }
            }
            return updated;
        });
    };

    const handleTermsChange = (id, value) => {
        setTerms((prev) =>
            prev.map((t) => (t.id === id ? { ...t, text: value } : t))
        );
    };

    const handlePaymentsTermsChange = (id, value) => {
        setPaymentTerms((prev) =>
            prev.map((t) => (t.id === id ? { ...t, text: value } : t))
        );
    };

    const {
        loading = false,
        error = null,
    } = useSelector((state) => state.procurement);

    useEffect(() => {
        const fetchPurchaseRequestApprovers = async () => {
            try {
                const res = await api.get('/procurement/purchaseReqID');
                setPurchaseReqID(res.data); // ✅ Axios response data
            } catch (error) {
                console.error('Failed to fetch Purchase Request', error);
            }
        };
        fetchPurchaseRequestApprovers();
    }, []);

    useEffect(() => {
        const fetchSupplierName = async () => {
            try {
                const res = await api.get('/suppliers/supplier_id');
                setSupplierName(res.data); // ✅ Axios response data
            } catch (error) {
                console.error('Failed to fetch Supplier', error);
            }
        };

        fetchSupplierName();
    }, []);

    const EditableCell = ({
        value,
        rowIndex,
        field,
        onChange,
        numberFormat,
    }) => {
        const isEditing =
            editingCell.rowIndex === rowIndex &&
            editingCell.field === field;

        return (
            <TableCell align="right" onClick={() =>
                setEditingCell({ rowIndex, field })
            }>
                {isEditing ? (
                    <TextField
                        variant="standard"
                        type="number"
                        autoFocus
                        value={value}
                        onChange={(e) =>
                            onChange(rowIndex, field, e.target.value)
                        }
                        onBlur={() =>
                            setEditingCell({ rowIndex: null, field: null })
                        }
                        inputProps={{ style: { textAlign: "right" } }}
                    />
                ) : (
                    field === "gst" ? `${Number(value)}%` : formatWithSymbol({
                        value: Number(value),
                        locale: numberFormat.locale,
                        decimalOption: numberFormat.decimalOption,
                        symbol: numberFormat.currencySymbol,
                    })
                )}
            </TableCell>
        );
    };

    const effectiveSymbol =
        numberFormat.customSymbol?.trim()
            ? numberFormat.customSymbol
            : numberFormat.currencySymbol;

    const effectiveLocale = numberFormat.locale || "en-IN";

    const handleApprovedBySelection = (event) => {
        const { value } = event.target;
        setFormData((prev) => ({
            ...prev,
            approvedByIds: Array.isArray(value) ? value : [],
        }));
    };

    useEffect(() => {
        if (actionSuccess) {
            const timer = setTimeout(() => setActionSuccess(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [actionSuccess]);



    const amount = Number(items.quantity) * Number(items.unit_price);
    const totalGST = (amount * Number(items.gst)) / 100;
    const igst = (amount * items.gst) / 100;

    const cgst = items.isIGST ? 0 : totalGST / 2;
    const sgst = items.isIGST ? 0 : totalGST / 2;


    const handleItemChange = (index, field, value) => {
        const updated = [...items];
        updated[index][field] = value;
        setItems(updated);
    };

    const resolveUserName = (userLike) => {
        if (!userLike) {
            return 'Unknown';
        }

        if (typeof userLike === 'string') {
            return userLike;
        }

        if (typeof userLike === 'number') {
            return `User #${userLike}`;
        }

        const { firstName, lastName, email, id } = userLike;
        const nameParts = [firstName, lastName].filter(Boolean);
        if (nameParts.length) {
            return nameParts.join(' ');
        }
        if (email) {
            return email;
        }
        return id ? `User #${id}` : 'Unknown';
    };

    // const handleOpenDialog = () => {
    //     setDialogOpen(true);
    //     setFormError(null);
    // };

    // const handleCloseDialog = () => {
    //     setDialogOpen(false);
    // };

    const handlePRChange = (event) => {
        const prId = Number(event.target.value);

        setSelectedPR(prId);

        setFormData((prev) => ({
            ...prev,
            prId: prId,
        }));

        const selectedRequest = purchaseRequests.find(
            (pr) => pr.id === prId
        );

        if (selectedRequest) {
            // Find Final Approver (CEO) Name
            let finalApproverName = "CEO";
            if (selectedRequest.approvals && selectedRequest.approvals.length > 0) {
                const sortedApprovals = [...selectedRequest.approvals].sort((a, b) => b.approvalLevel - a.approvalLevel);
                const lastApproval = sortedApprovals.find(a => a.status === 'APPROVED');
                if (lastApproval && lastApproval.approver) {
                    const { firstName, lastName, first_name, last_name } = lastApproval.approver;
                    finalApproverName = [firstName || first_name, lastName || last_name].filter(Boolean).join(' ') || "CEO";
                }
            }
            setCeoName(finalApproverName);

            const transformedItems = (selectedRequest.items || []).map(item => ({
                ...item,
                unit_price: Number(item.finalQuotePrice) || 0
            }));
            setItems(transformedItems);
            fetchPRQuotes(prId);
            fetchRecommendations(prId);

            // ====== AUTO-POPULATE FROM CATALOG PRODUCT ======
            // Find the first item that has a matched catalog product
            const itemsWithCatalog = (selectedRequest.items || []).filter(i => i.catalogProduct);
            const firstCatalog = itemsWithCatalog.length > 0 ? itemsWithCatalog[0].catalogProduct : null;

            if (firstCatalog) {
                // 1. Auto-compute Expected Delivery Date from product's expectedDeliveryDays
                if (firstCatalog.expectedDeliveryDays) {
                    const deliveryDate = new Date();
                    deliveryDate.setDate(deliveryDate.getDate() + Number(firstCatalog.expectedDeliveryDays));
                    const deliveryDateStr = deliveryDate.toISOString().split('T')[0];
                    setFormData(prev => ({ ...prev, expectedDeliveryDate: deliveryDateStr }));
                }

                // 2. Auto-populate Terms & Conditions from catalog product
                const catalogTerms = Array.isArray(firstCatalog.termsAndConditions)
                    ? firstCatalog.termsAndConditions
                    : [];
                if (catalogTerms.length > 0) {
                    setTerms(catalogTerms.map((text, idx) => ({
                        id: `cat-${firstCatalog.id}-${idx}`,
                        text: typeof text === 'string' ? text : (text.text || '')
                    })));
                }
                // (else: keep existing default terms)

                // 3. Auto-populate Payment Terms from catalog product, then supplier profile
                const catalogPaymentTerms = Array.isArray(firstCatalog.paymentTerms)
                    ? firstCatalog.paymentTerms.filter(t => t && (typeof t === 'string' ? t.trim() : t.text?.trim()))
                    : [];
                const supplierPaymentTerms = Array.isArray(firstCatalog.supplier?.paymentTerms)
                    ? firstCatalog.supplier.paymentTerms.filter(t => t && (typeof t === 'string' ? t.trim() : t.text?.trim()))
                    : [];

                const resolvedPaymentTerms = catalogPaymentTerms.length > 0 ? catalogPaymentTerms : supplierPaymentTerms;
                if (resolvedPaymentTerms.length > 0) {
                    setPaymentTerms(resolvedPaymentTerms.map((text, idx) => ({
                        id: `cpay-${firstCatalog.id}-${idx}-${Date.now()}`,
                        text: typeof text === 'string' ? text : (text.text || '')
                    })));
                }

                // 4. Store catalog info for display (warranty, return, COD)
                setCatalogProductInfo({
                    productName: firstCatalog.productName,
                    warranty: firstCatalog.warranty,
                    warrantyValue: firstCatalog.warrantyValue,
                    warrantyUnit: firstCatalog.warrantyUnit,
                    returnPolicy: firstCatalog.returnPolicy,
                    returnPolicyDays: firstCatalog.returnPolicyDays,
                    cashOnDelivery: firstCatalog.cashOnDelivery,
                    expectedDeliveryDays: firstCatalog.expectedDeliveryDays,
                    supplierName: firstCatalog.supplier?.name || '',
                });
            } else {
                setCatalogProductInfo(null);
            }
        } else {
            setItems([]);
            setSupplierQuotes([]);
            setCeoName("");
            setCatalogProductInfo(null);
        }
        setSelectedQuoteSupplierId("");
        setOrderToId("");
        setOrderToState("");
    };

    const fetchRecommendations = async (prId) => {
        if (!prId) return;
        setLoadingRecommendations(true);
        try {
            const res = await api.get(`/procurement/recommended-products?prId=${prId}`);
            setRecommendedProducts(res.data.data.products || []);
            setPreviousProducts(res.data.data.previousProducts || []);
        } catch (err) {
            console.error("Error fetching recommended products:", err);
        } finally {
            setLoadingRecommendations(false);
        }
    };

    const handleUsePreviousPrice = (prod, idx) => {
        setItems(prevItems => prevItems.map(item => {
            const desc = (item.itemDescription || item.item_description || "").toLowerCase();
            const prodName = (prod.poItem?.itemDescription || "").toLowerCase();
            
            if (desc && (prodName.includes(desc) || desc.includes(prodName))) {
                return {
                    ...item,
                    unit_price: Number(prod.poItem?.unitPrice || 0),
                    priceSource: `Historical: ${prod.purchaseOrder?.supplier?.name || 'Unknown'}`
                };
            }
            return item;
        }));

        setAppliedHistory(prev => ({ ...prev, [idx]: true }));

        setSnackbar({ 
            open: true, 
            message: `Applied historical price from ${prod.purchaseOrder?.supplier?.name || "Previous Order"}!`, 
            severity: 'success' 
        });
    };

    const handleRemovePreviousPrice = (prod, idx) => {
        setItems(prevItems => prevItems.map(item => {
            const desc = (item.itemDescription || item.item_description || "").toLowerCase();
            const prodName = (prod.poItem?.itemDescription || "").toLowerCase();
            
            if (desc && (prodName.includes(desc) || desc.includes(prodName))) {
                return {
                    ...item,
                    unit_price: Number(item.finalQuotePrice) || 0,
                    priceSource: ''
                };
            }
            return item;
        }));

        setAppliedHistory(prev => {
            const next = { ...prev };
            delete next[idx];
            return next;
        });

        setSnackbar({ 
            open: true, 
            message: 'Historical price removed. Original quote price restored.',
            severity: 'warning' 
        });
    };

    const handleUseRecommendation = (prod, idx) => {
        // 1. Select the supplier by matching them in Order To dropdown
        setOrderToId(prod.supplierId);
        
        // 2. Update the first matching item in the list
        setItems(prevItems => prevItems.map(item => {
            const desc = (item.itemDescription || item.item_description || "").toLowerCase();
            const prodName = (prod.productName || "").toLowerCase();
            
            if (desc && (prodName.includes(desc) || desc.includes(prodName))) {
                return {
                    ...item,
                    unit_price: Number(prod.totalPrice),
                    priceSource: `Recommended: ${prod.productName} (${prod.supplier?.name})`
                };
            }
            return item;
        }));

        // Mark this recommendation as applied
        setAppliedRecommendations(prev => ({ ...prev, [idx]: true }));

        setSnackbar({ 
            open: true, 
            message: `Price applied from ${prod.supplier?.name || "Recommended Supplier"}. Please select "${prod.supplier?.name || 'this supplier'}" in Order To Vendor Details.`, 
            severity: 'info' 
        });
    };

    const handleRemoveRecommendation = (prod, idx) => {
        // Revert matching items back to their original finalQuotePrice
        setItems(prevItems => prevItems.map(item => {
            const desc = (item.itemDescription || item.item_description || "").toLowerCase();
            const prodName = (prod.productName || "").toLowerCase();
            if (desc && (prodName.includes(desc) || desc.includes(prodName))) {
                return {
                    ...item,
                    unit_price: Number(item.finalQuotePrice) || 0,
                    priceSource: ''
                };
            }
            return item;
        }));

        // Remove the applied state for this index
        setAppliedRecommendations(prev => {
            const next = { ...prev };
            delete next[idx];
            return next;
        });

        setSnackbar({ 
            open: true, 
            message: 'Supplier pricing removed. Original quote price restored.',
            severity: 'warning' 
        });
    };

    const fetchPRQuotes = async (prId) => {
        console.log("🔍 Fetching quotes for PR ID:", prId);
        try {
            const response = await api.get(`/procurement/purchase-requests/${prId}/quotes`);
            console.log("✅ Quotes received:", response.data);
            setSupplierQuotes(response.data);
        } catch (err) {
            console.error("❌ Error fetching quotes:", err);
        }
    };

    const handleQuoteSupplierChange = async (event) => {
        const supplierId = event.target.value;
        setSelectedQuoteSupplierId(supplierId);

        if (!supplierId) return;

        // Filter quotes for this supplier
        const filteredQuotes = supplierQuotes.filter(q => q.supplierId === Number(supplierId));

        if (filteredQuotes.length === 0) return;

        // 1. Update items locally in the PO
        setItems(prevItems => prevItems.map(item => {
            const quoteForItem = filteredQuotes.find(q => q.prItemId === item.id);
            if (quoteForItem) {
                return {
                    ...item,
                    unit_price: quoteForItem.quotePrice,
                    gst: quoteForItem.gst
                };
            }
            return item;
        }));

        // 2. Update status in the database to 'SELECTED'
        try {
            await api.put(`/procurement/purchase-requests/${selectedPR}/quotes/select`, { supplierId });
            setSnackbar({ open: true, message: 'Supplier quotation formally selected!', severity: 'success' });
        } catch (err) {
            console.error("Error selecting quotation:", err);
            setSnackbar({ open: true, message: 'Failed to update quotation selection on server.', severity: 'error' });
        }
    };

    const handleCloseSnackbar = (event, reason) => {
        if (reason === 'clickaway') return;
        setSnackbar({ ...snackbar, open: false });
    };

    const handleItemPriceSourceChange = (index, event) => {
        const newValue = event.target.value;
        const [source, price, gst] = newValue.split('|');

        setItems(prevItems => {
            const updatedItems = [...prevItems];
            updatedItems[index] = {
                ...updatedItems[index],
                unit_price: Number(price),
                gst: gst !== "undefined" ? Number(gst) : updatedItems[index].gst,
                priceSource: source
            };
            return updatedItems;
        });
    };



    const handleStatusUpdate = async (id, actionType) => {
        if (!id) return;

        setActionError(null);
        setActionSuccess(null);

        try {
            let response;

            if (actionType === 'submit') {
                response = await dispatch(submitPurchaseOrder({ id })).unwrap();
                setActionSuccess(response?.message || 'Purchase order submitted successfully');
                setSnackbar({ open: true, message: 'Purchase Order Submitted Successfully', severity: 'success' });
            }
            else if (actionType === 'approve') {
                response = await dispatch(approvePurchaseOrder(id)).unwrap();
                setActionSuccess(response?.message || 'Purchase order approved successfully');
                setSnackbar({ open: true, message: 'Purchase Order Approved successfully, Email Sent to the Admin', severity: 'success' });
                
                // Refresh local data automatically
                dispatch(fetchPurchaseRequestApprovers());
            }
            else if (actionType === 'reject') {
                const reason = window.prompt('Provide a rejection reason (minimum 10 characters).');

                if (!reason || reason.trim().length < 10) {
                    setActionError('Rejection reason must be at least 10 characters.');
                    return;
                }

                response = await dispatch(
                    rejectPurchaseOrder({
                        id,
                        reason: { rejectionReason: reason.trim() }
                    })
                ).unwrap();

                setActionSuccess(response?.message || 'Purchase order rejected successfully');
                setSnackbar({ open: true, message: 'Purchase order rejected successfully', severity: 'success' });
                
                // Refresh local data automatically
                dispatch(fetchPurchaseRequestApprovers());
            }
        } catch (updateError) {
            setActionError(
                updateError?.message || 'Unable to update the request status right now.'
            );
        }
    };


    useEffect(() => {
        dispatch(fetchPurchaseRequestApprovers());
    }, [dispatch]);


    const handleSubmit = async () => {
        if (!orderToID) {
            setSnackbar({ open: true, message: "Your PR quote Supplier is not here.. please create the vendor's in OrderTo", severity: "error" });
            return;
        }

        try {
            const formDataToSend = new FormData();

            // ---------------- Prepare Items ----------------
            const processedItems = await Promise.all(
                itemsWithCalculations.map(async (item, index) => {

                    const calculatedItem = calculateRowWithFormulas(item, columns);

                    const dynamicData = {};
                    visibleColumns.forEach(col => {
                        dynamicData[col.column_name] = calculatedItem[col.column_name];
                    });

                    let discountAmt = Number(item.discountedAmount || 0);

                    const normalizeState = (stateStr) => (stateStr || "").trim().toLowerCase();
                    const isSameState = normalizeState(orderByState) === normalizeState(orderToState);

                    if (discountType === "item") {
                        const rawDiscountValue = Number(itemDiscountValue.value || 0);
                        const subtotal = Number(item.quantity || 0) * Number(item.unit_price || 0);

                        if (itemDiscountValue.type === "percentage") {
                            discountAmt = (subtotal * rawDiscountValue) / 100;
                        } else {
                            discountAmt = rawDiscountValue;
                        }
                    }

                    const baseGst = Number(item.gstAmount || 0);

                    const cgst = isSameState ? baseGst / 2 : 0;
                    const sgst = isSameState ? baseGst / 2 : 0;
                    const igst = !isSameState ? baseGst : 0;

                    // ---------------- PURCHASE IMAGE HANDLING ----------------
                    let purchaseImagePath = "";

                    // Case 1: Already uploaded → string path
                    if (typeof item.purchaseImage === "string") {
                        purchaseImagePath = item.purchaseImage;
                    }

                    // Case 2: New File → upload via FormData
                    if (item.purchaseImage instanceof File) {
                        formDataToSend.append(
                            `purchaseImage_${index}`,
                            item.purchaseImage
                        );

                        // backend will assign correct path
                        purchaseImagePath = `purchaseImage_${index}`;
                    }

                    return {
                        itemId: item.item_id,
                        itemDescription: item.item_description,
                        quantity: item.quantity,
                        unitPrice: item.unit_price,
                        gstRate: item.gst,
                        amount: item.discountedSubtotal,
                        cgst: cgst,
                        sgst: sgst,
                        igst: igst,
                        dynamicFields: dynamicData,
                        purchaseImage: purchaseImagePath,
                        discountAmount: discountAmt || 0,
                        netAmount: Number(item.totalAmount || 0),
                        remarks: item.remarks || "",
                        imgUrl: item.imgUrl || "",
                    };
                })
            );

            // ---------------- Main Payload ----------------
            const payload = {
                ...formData,
                approvedBy: formData.approvedByIds,
                order_by: orderByID,
                order_to: orderToID,
                items: processedItems,

                totalDiscountAmount:
                    discountType === "total"
                        ? Number(discountValue || 0)
                        : 0,

                signatureTitle,
                notesTitle: NotesTitle,
                notesContent: notes,
                attachmentTitle: AttachmentTitle,
                additionalInfoTitle: AdditionInfoTitle,
                additionalInfo,

                termsAndConditions: {
                    title: ConditionsTitle,
                    items: terms.map((t, index) => ({
                        order: index + 1,
                        text: t.text,
                    })),
                },

                paymentTermsData: {
                    title: PaymentsTermsTitle,
                    items: paymentTerms.map((t, index) => ({
                        order: index + 1,
                        text: t.text,
                    })),
                },

                totalInWords: {
                    show: showTotalAmount,
                    title: amountWordsTitle,
                    value: amountWords,
                },

                advancedOptions,
                currency: numberFormat,
                catalogProductInfo: catalogProductInfo || null,
            };

            // ---------------- Append JSON Fields ----------------
            const jsonFields = [
                "items",
                "approvedBy",
                "additionalInfo",
                "totalInWords",
                "termsAndConditions",
                "paymentTermsData",
                "advancedOptions",
                "currency",
                "catalogProductInfo",
            ];

            jsonFields.forEach(key => {
                if (payload[key] !== undefined) {
                    formDataToSend.append(
                        key,
                        JSON.stringify(payload[key])
                    );
                }
            });

            // ---------------- Append Primitive Fields ----------------
            [
                "prId",
                "order_by",
                "order_to",
                "expectedDeliveryDate",
                "signatureTitle",
                "notesTitle",
                "notesContent",
                "attachmentTitle",
                "additionalInfoTitle",
                "totalDiscountAmount",
                "totalExtraChargeAmount",
            ].forEach(key => {
                if (payload[key] !== undefined) {
                    formDataToSend.append(key, payload[key]);
                }
            });

            // ---------------- Signature ----------------
            let sigBase64 = signatureData || signatureImage;
            if (sigBase64) {
                const byteString = atob(sigBase64.split(",")[1]);
                const ab = new ArrayBuffer(byteString.length);
                const ia = new Uint8Array(ab);
                for (let i = 0; i < byteString.length; i++) {
                    ia[i] = byteString.charCodeAt(i);
                }
                const blob = new Blob([ab], { type: "image/png" });
                formDataToSend.append("signatureFile", blob, "signature.png");
            }

            // ---------------- Attachment ----------------
            if (attachmentFile) {
                formDataToSend.append("attachmentFile", attachmentFile);
            }

            // ---------------- API Call ----------------
            const response = await api.post(
                "/procurement/purchase-orders",
                formDataToSend,
                { headers: { "Content-Type": "multipart/form-data" } }
            );

            const poId = response.data.data.id;
            setSnackbar({ open: true, message: 'Purchase Order Created Successfully', severity: 'success' });

            navigate(`/procurement?tab=orders`);

            if (response.data?.data?.pdfUrl) {
                window.open(
                    `${API_BASE}${response.data.data.pdfUrl}`,
                    "_blank"
                );
            }

        } catch (err) {
            console.error("Error creating Purchase Order:", err);
            setSnackbar({ open: true, message: 'Error creating Purchase Order. Check console.', severity: 'error' });
        }
    };

    const canUserTakeAction = (po) => {
        if (!user || !po?.approvals) return false;

        return po.approvals.some(
            (approval) =>
                approval.approverId === user.id &&
                approval.status === 'PENDING'
        );
    };

    // const handlePDF = async () => {
    //     try {
    //         const poId = 4; // 👈 existing PO id for testing

    //         const res = await api.get(`/procurement/purchase-orders/${poId}`);

    //         generatePurchaseOrderPDF(res.data.data);
    //     } catch (err) {
    //         console.error("PDF generation failed", err);
    //     }
    // };


    // Admin-only guard — non-admin users should not access Create PO
    if (user && user.department?.toUpperCase() !== 'ADMINISTRATION' && user.role?.toUpperCase() !== 'CEO') {
        return (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', flexDirection: 'column', gap: 2 }}>
                <Typography variant="h5" sx={{ fontWeight: 700, color: '#991b1b' }}>Access Restricted</Typography>
                <Typography variant="body1" color="text.secondary">Only Admins can create Purchase Orders.</Typography>
            </Box>
        );
    }

    return (
        <Box
            className="mesh-surface"
            sx={{
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column'
            }}
        >
            <Box
                sx={{
                    p: { xs: 2, sm: 3, md: 4 },
                    maxWidth: '1400px',
                    margin: '0 auto',
                    width: '100%'
                }}
            >
                {/* <Button onClick={handlePDF}>Click PDF View </Button> */}
                {/* <Typography variant='h4' gutterBottom fontSize="1.6rem">
                    Purchase Orders
                </Typography> */}

                {loading ? <LinearProgress sx={{ mb: 2 }} /> : null}
                {error ? (
                    <Alert severity='error' sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                ) : null}
                {actionError ? (
                    <Alert severity='warning' sx={{ mb: 2 }}>
                        {actionError}
                    </Alert>
                ) : null}
                {actionSuccess && (
                    <Alert severity="success" sx={{ mb: 2 }}>
                        {actionSuccess}
                    </Alert>
                )}


                {/* <Dialog open={dialogOpen} onClose={onDialogClose} maxWidth="md" fullWidth>
                    <DialogTitle>New Purchase Orders</DialogTitle>
                    <DialogContent dividers>
                        {formError ? (
                            <Alert severity='error' sx={{ mb: 2 }}>
                                {formError}
                            </Alert>
                        ) : null} */}

                <Box
                    sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        mb: 3
                    }}
                >
                    {/* LEFT */}
                    <Box>
                        <Typography variant="h5" sx={{ mb: 1, fontWeight: 700 }}>Create Purchase Order</Typography>
                        <StepHeader />
                    </Box>
                    {/* RIGHT */}
                    {selectedBusiness?.logoFile && (
                        <Avatar
                            src={`${API_BASE}/${selectedBusiness.logoFile}`}
                            variant="rounded"
                            sx={{
                                width: 80,
                                height: 80,
                                border: "1px solid #ddd",
                                p: 1,
                                bgcolor: "#fff"
                            }}
                        />
                    )}
                </Box>



                <Grid container spacing={2}>

                    <Grid item xs={12} md={6}>
                        <Box sx={{ position: 'relative' }} className="custom-dropdown">
                            <Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
                                Purchase Request *
                            </Typography>
                            <button
                                type="button"
                                onClick={() => setOpenDropdown(openDropdown === 'pr' ? null : 'pr')}
                                className={dropdownTriggerStyle}
                            >
                                <span>
                                    {selectedPR
                                        ? (purchaseRequests.find(pr => pr.id === selectedPR)?.pr_number || 'Select Purchase Request')
                                        : 'Select Purchase Request'}
                                </span>
                                <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown === 'pr' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>
                            {openDropdown === 'pr' && (
                                <div className={dropdownPanelStyle}>
                                    <div className="max-h-[250px] overflow-y-auto">
                                        <button
                                            type="button"
                                            className={dropdownItemStyle}
                                            onClick={() => {
                                                handlePRChange({ target: { value: '' } });
                                                setOpenDropdown(null);
                                            }}
                                        >
                                            Select Purchase Request
                                        </button>
                                        {purchaseRequests.map((pr) => {
                                            const isNew = pr.created_at && (Date.now() - new Date(pr.created_at).getTime()) < 48 * 60 * 60 * 1000;
                                            return (
                                                <button
                                                    key={pr.id}
                                                    type="button"
                                                    className={isNew ? '' : dropdownItemStyle}
                                                    style={isNew ? {
                                                        width: '100%',
                                                        textAlign: 'left',
                                                        padding: '10px 16px',
                                                        fontSize: '0.875rem',
                                                        fontWeight: 700,
                                                        color: '#9a3412',
                                                        backgroundColor: '#fff7ed',
                                                        borderLeft: '4px solid #f97316',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '8px',
                                                        cursor: 'pointer',
                                                        transition: 'background 0.15s',
                                                    } : {}}
                                                    onMouseEnter={isNew ? (e) => { e.currentTarget.style.backgroundColor = '#ffedd5'; } : undefined}
                                                    onMouseLeave={isNew ? (e) => { e.currentTarget.style.backgroundColor = '#fff7ed'; } : undefined}
                                                    onClick={() => {
                                                        handlePRChange({ target: { value: pr.id } });
                                                        setOpenDropdown(null);
                                                    }}
                                                >
                                                    {pr.pr_number}
                                                    {isNew && (
                                                        <span style={{
                                                            fontSize: '0.6rem',
                                                            fontWeight: 800,
                                                            backgroundColor: '#f97316',
                                                            color: '#fff',
                                                            borderRadius: '4px',
                                                            padding: '1px 5px',
                                                            letterSpacing: '0.05em',
                                                            flexShrink: 0
                                                        }}>NEW</span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </Box>
                    </Grid>

                    {/* ====== CATALOG PRODUCT INFO BANNER ====== */}
                    {catalogProductInfo && (
                        <Grid item xs={12}>
                            <Box sx={{
                                p: 2,
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #EFF6FF 0%, #F0FDF4 100%)',
                                border: '1px solid #BFDBFE',
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: 1.5,
                                alignItems: 'center',
                            }}>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#1E40AF', fontSize: '0.78rem', mr: 1 }}>
                                    📦 Product Info from Supplier Catalog:
                                </Typography>

                                {/* Warranty */}
                                <Chip
                                    label={
                                        catalogProductInfo.warranty
                                            ? `🛡️ Warranty: ${catalogProductInfo.warrantyValue} ${catalogProductInfo.warrantyUnit?.toLowerCase() || ''}`
                                            : '🛡️ No Warranty'
                                    }
                                    size="small"
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                        bgcolor: catalogProductInfo.warranty ? '#DCFCE7' : '#FEE2E2',
                                        color: catalogProductInfo.warranty ? '#15803D' : '#B91C1C',
                                        border: '1px solid',
                                        borderColor: catalogProductInfo.warranty ? '#86EFAC' : '#FCA5A5',
                                    }}
                                />

                                {/* Cash on Delivery */}
                                <Chip
                                    label={catalogProductInfo.cashOnDelivery ? '💵 Cash on Delivery' : '💳 No COD'}
                                    size="small"
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                        bgcolor: catalogProductInfo.cashOnDelivery ? '#FEF9C3' : '#F3F4F6',
                                        color: catalogProductInfo.cashOnDelivery ? '#92400E' : '#6B7280',
                                        border: '1px solid',
                                        borderColor: catalogProductInfo.cashOnDelivery ? '#FDE68A' : '#E5E7EB',
                                    }}
                                />

                                {/* Return Policy */}
                                <Chip
                                    label={
                                        catalogProductInfo.returnPolicy
                                            ? `↩️ Return: ${catalogProductInfo.returnPolicyDays} days`
                                            : '↩️ No Returns'
                                    }
                                    size="small"
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                        bgcolor: catalogProductInfo.returnPolicy ? '#EDE9FE' : '#F3F4F6',
                                        color: catalogProductInfo.returnPolicy ? '#6D28D9' : '#6B7280',
                                        border: '1px solid',
                                        borderColor: catalogProductInfo.returnPolicy ? '#C4B5FD' : '#E5E7EB',
                                    }}
                                />

                                {/* Expected Delivery */}
                                {catalogProductInfo.expectedDeliveryDays && (
                                    <Chip
                                        label={`🚚 Delivery: ${catalogProductInfo.expectedDeliveryDays} days`}
                                        size="small"
                                        sx={{
                                            fontWeight: 600,
                                            fontSize: '0.72rem',
                                            bgcolor: '#E0F2FE',
                                            color: '#0369A1',
                                            border: '1px solid #BAE6FD',
                                        }}
                                    />
                                )}

                                {catalogProductInfo.supplierName && (
                                    <Typography variant="caption" sx={{ color: '#64748B', ml: 'auto', fontStyle: 'italic' }}>
                                        via {catalogProductInfo.supplierName}
                                    </Typography>
                                )}
                            </Box>
                        </Grid>
                    )}

                    <Grid item xs={12} md={6}>
                        <Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
                            Release Order Date
                        </Typography>
                        <TextField
                            fullWidth
                            name="orderDate"
                            type="date"
                            value={formData.orderDate}
                            onChange={handleChange}
                            sx={{
                                '& .MuiInputBase-root': {
                                    height: '56px',
                                    borderRadius: '4px',
                                }
                            }}
                        />
                    </Grid>

                    <Grid item xs={12} md={6}>
                        <Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
                            Expected Delivery Date
                            {catalogProductInfo?.expectedDeliveryDays && (
                                <Typography component="span" variant="caption" sx={{
                                    ml: 1, px: 0.8, py: 0.2, borderRadius: '4px',
                                    bgcolor: '#D1FAE5', color: '#065F46', fontWeight: 600
                                }}>
                                    🤖 Auto-filled ({catalogProductInfo.expectedDeliveryDays} days)
                                </Typography>
                            )}
                        </Typography>
                        <TextField
                            fullWidth
                            name="expectedDeliveryDate"
                            type="date"
                            value={formData.expectedDeliveryDate}
                            onChange={handleChange}
                            sx={{
                                '& .MuiInputBase-root': {
                                    height: '56px',
                                    borderRadius: '4px',
                                    ...(catalogProductInfo?.expectedDeliveryDays && {
                                        bgcolor: '#F0FDF4',
                                        '& fieldset': { borderColor: '#86EFAC' }
                                    })
                                }
                            }}
                        />
                    </Grid>

                    {/* <Grid item xs={12}>
                        {!showRefId && (
                            <Box
                                sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 1,
                                    cursor: "pointer",
                                    color: "primary.main",
                                    width: "fit-content"
                                }}
                                onClick={() => setShowRefId(true)}
                            >
                                <AddCircleOutlineIcon fontSize="small" />
                                <Typography variant="body2" fontWeight={500}>
                                    Add custom field
                                </Typography>
                            </Box>
                        )}
                    </Grid>

                    {showRefId && (
                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="Ref ID"
                                name="refId"
                                value={formData.refId || ""}
                                placeholder='PO-A0011'
                                onChange={handleChange}
                            />
                        </Grid>
                    )} */}

                    <Grid item xs={12} md={6}>
                        <Box sx={{ position: 'relative' }} className="custom-dropdown">
                            <Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
                                Send for approval
                            </Typography>
                            <button
                                type="button"
                                onClick={() => setOpenDropdown(openDropdown === 'approvers' ? null : 'approvers')}
                                className={dropdownTriggerStyle}
                            >
                                <span className="truncate">
                                    {Array.isArray(formData.approvedByIds) && formData.approvedByIds.length > 0
                                        ? formData.approvedByIds.map((id) => {
                                            const approver = approvers.find((u) => u.id === id);
                                            return resolveUserName(approver || id);
                                        }).join(', ')
                                        : 'Select users'}
                                </span>
                                <svg className={`w-4 h-4 text-gray-400 min-w-4 transition-transform ${openDropdown === 'approvers' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>
                            {openDropdown === 'approvers' && (
                                <div className={dropdownPanelStyle}>
                                    <div className="max-h-[250px] overflow-y-auto py-1">
                                        {approvers.length === 0 ? (
                                            <div className="px-4 py-3 text-sm text-gray-500">No users available</div>
                                        ) : null}
                                        {approvers.map((approver) => {
                                            const isChecked = Array.isArray(formData.approvedByIds) && formData.approvedByIds.includes(approver.id);
                                            return (
                                                <button
                                                    key={approver.id}
                                                    type="button"
                                                    className="w-full text-left px-4 py-2 hover:bg-gray-50 flex items-start gap-3 border-b border-gray-100 last:border-0"
                                                    onClick={() => {
                                                        const currentIds = Array.isArray(formData.approvedByIds) ? formData.approvedByIds : [];
                                                        const newIds = isChecked
                                                            ? currentIds.filter(id => id !== approver.id)
                                                            : [...currentIds, approver.id];

                                                        handleApprovedBySelection({ target: { value: newIds } });
                                                    }}
                                                >
                                                    <Checkbox checked={isChecked} size="small" sx={{ p: 0, mt: 0.5 }} />
                                                    <div>
                                                        <Typography variant="body2" fontWeight={500}>{resolveUserName(approver)}</Typography>
                                                        <Typography variant="caption" color="textSecondary">
                                                            {approver.role || approver.department || 'Approver'}
                                                        </Typography>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </Box>
                    </Grid>

                    {/* <Grid item xs={6}>
                        <TextField
                            fullWidth
                            label="Payment Terms"
                            name="paymentTerms"
                            value={formData.paymentTerms}
                            onChange={handleChange}
                        />
                    </Grid> */}

                    {/* <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Special Instructions"
                            name="specialInstructions"
                            multiline
                            rows={3}
                            value={formData.specialInstructions}
                            onChange={handleChange}
                        />
                    </Grid> */}

                    <Grid container spacing={3} sx={{ mt: 3 }}>
                        {/* Order By */}
                        <Grid item xs={12} md={6}>
                            <OrderByCard
                                onBusinessSelect={(biz) => {
                                    setSelectedBusiness(biz);
                                    setOrderByState(biz?.state || "");
                                    setOrderByID(biz?.id || "");
                                }}
                            />
                        </Grid>

                        {/* Order To */}
                        <Grid item xs={12} md={6}>
                            <OrderToCard
                                onBusinessSelect={(supplier) => {
                                    setOrderToState(supplier?.state || "");
                                    setOrderToId(supplier?.id || "");

                                    // 🔥 Auto-populate Payment Terms from Supplier Profile
                                    // Only apply supplier profile terms if catalog product hasn't already set payment terms
                                    const hasCatalogPaymentTerms = catalogProductInfo !== null;
                                    if (!hasCatalogPaymentTerms && supplier && Array.isArray(supplier.paymentTerms) && supplier.paymentTerms.length > 0) {
                                        const supplierTerms = supplier.paymentTerms
                                            .filter(t => t && t.trim() !== "")
                                            .map((text, idx) => ({
                                                id: `sup-${supplier.id}-${idx}-${Date.now()}`,
                                                text: text
                                            }));

                                        if (supplierTerms.length > 0) {
                                            setPaymentTerms(supplierTerms);
                                        }
                                    }
                                }}
                                initialId={orderToID}
                                approvedSupplierName={getApprovedSupplierNameValue(selectedPR)}
                            />
                        </Grid>
                    </Grid>

                    <Grid container spacing={2} sx={{ marginTop: "30px", marginX: "20px" }}>
                        <FormateSection
                            numberFormat={numberFormat}
                            setNumberFormat={setNumberFormat}
                            onColumnsUpdate={fetchColumns}
                            initialColumns={columns}
                        />

                        
                    </Grid>

                    <Divider sx={{ mb: 2, mx: 2 }} />


                    {/* --- SMART PRICING REFERENCE SECTION (TABBED & COLLAPSIBLE) --- */}
                    {(recommendedProducts.length > 0 || previousProducts.length > 0) && (
                        <Box sx={{ mx: 2, mb: 4 }}>
                            <Accordion 
                                expanded={isRefExpanded} 
                                onChange={() => setIsRefExpanded(!isRefExpanded)}
                                sx={{ 
                                    borderRadius: '16px !important', 
                                    overflow: 'hidden',
                                    border: '1px solid #E2E8F0',
                                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                                    '&:before': { display: 'none' }
                                }}
                            >
                                <AccordionSummary 
                                    expandIcon={<ExpandMoreIcon />}
                                    sx={{ 
                                        bgcolor: '#F8FAFC',
                                        '& .MuiAccordionSummary-content': { alignItems: 'center', gap: 1 }
                                    }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <LocalOfferOutlinedIcon sx={{ color: '#1A335E', fontSize: 20 }} />
                                        <Typography sx={{ fontWeight: 700, color: '#1A335E' }}>
                                            Smart Pricing & History Reference
                                        </Typography>
                                    </Box>
                                    {loadingRecommendations && <LinearProgress sx={{ width: 60, ml: 2 }} />}
                                </AccordionSummary>
                                
                                <AccordionDetails sx={{ p: 0 }}>
                                    <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2, pt: 1 }}>
                                        <Tabs value={refTab} onChange={handleRefTabChange} sx={{
                                            '& .MuiTab-root': { fontWeight: 600, fontSize: '0.85rem' }
                                        }}>
                                            <Tab label={`Recommends (${recommendedProducts.length})`} />
                                            <Tab label={`Purchase History (${previousProducts.length})`} />
                                        </Tabs>
                                    </Box>

                                    {/* Tab 0: RECOMMENDED PRODUCTS */}
                                    {refTab === 0 && (
                                        <Box sx={{ p: 2 }}>
                                            {recommendedProducts.length > 0 ? (
                                                <TableContainer component={Paper} elevation={0} sx={{ 
                                                    borderRadius: '12px', 
                                                    border: '1px solid #E2E8F0',
                                                    bgcolor: '#F8FAFC',
                                                    maxHeight: '300px',
                                                    overflow: 'auto'
                                                }}>
                                                    <Table size="small" stickyHeader>
                                                        <TableHead>
                                                            <TableRow>
                                                                <TableCell sx={{ fontWeight: 700, color: '#64748B', py: 1.5, bgcolor: '#F8FAFC' }}>Sup Name</TableCell>
                                                                <TableCell sx={{ fontWeight: 700, color: '#64748B', py: 1.5, bgcolor: '#F8FAFC' }}>Prd Name</TableCell>
                                                                <TableCell align="right" sx={{ fontWeight: 700, color: '#64748B', py: 1.5, bgcolor: '#F8FAFC' }}>MRP Price</TableCell>
                                                                <TableCell align="right" sx={{ fontWeight: 700, color: '#64748B', py: 1.5, bgcolor: '#F8FAFC' }}>Total Price</TableCell>
                                                                <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, bgcolor: '#F8FAFC', width: 34 }} />
                                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#64748B', py: 1.5, bgcolor: '#F8FAFC' }}>Offer Price</TableCell>
                                                                <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#64748B', py: 1.5, bgcolor: '#F8FAFC' }}>Offer Type</TableCell>
                                                                <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#64748B', py: 1.5, bgcolor: '#F8FAFC' }}>Action</TableCell>
                                                            </TableRow>
                                                        </TableHead>
                                                        <TableBody>
                                                            {recommendedProducts.map((prod, idx) => (
                                                                <React.Fragment key={idx}>
                                                                <TableRow sx={{ '&:hover': { bgcolor: '#fff' } }}>
                                                                    <TableCell sx={{ fontWeight: 600, color: '#1E293B' }}>{prod.supplier?.name || "N/A"}</TableCell>
                                                                    <TableCell>{prod.productName}</TableCell>
                                                                    <TableCell align="right">{effectiveSymbol} {Number(prod.mrpPrice || 0).toFixed(2)}</TableCell>
                                                                    <TableCell align="right" sx={{ fontWeight: 700 }}>{effectiveSymbol} {Number(prod.totalPrice || 0).toFixed(2)}</TableCell>
                                                                    <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 0.5 }}>
                                                                        <IconButton size="small" onClick={() => setExpandedRecommendedIndex(expandedRecommendedIndex === idx ? null : idx)}>
                                                                            {expandedRecommendedIndex === idx ? <KeyboardArrowUp fontSize="small" /> : <KeyboardArrowDown fontSize="small" />}
                                                                        </IconButton>
                                                                    </TableCell>
                                                                    <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, color: '#059669', fontWeight: 600 }}>
                                                                        {effectiveSymbol} {Number(prod.offerPrice || 0).toFixed(2)}
                                                                    </TableCell>
                                                                    <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                        <Chip 
                                                                            label={prod.offerType} 
                                                                            size="small" 
                                                                            sx={{ 
                                                                                fontSize: '0.65rem', 
                                                                                fontWeight: 800,
                                                                                bgcolor: prod.offerType === 'PERCENTAGE' ? '#E0F2FE' : '#F0FDF4',
                                                                                color: prod.offerType === 'PERCENTAGE' ? '#0369A1' : '#15803D'
                                                                            }} 
                                                                        />
                                                                    </TableCell>
                                                                    <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                        {appliedRecommendations[idx] ? (
                                                                            <Button 
                                                                                variant="outlined" 
                                                                                size="small"
                                                                                onClick={() => handleRemoveRecommendation(prod, idx)}
                                                                                sx={{ 
                                                                                    fontSize: '0.65rem', 
                                                                                    py: 0,
                                                                                    color: '#DC2626',
                                                                                    borderColor: '#DC2626',
                                                                                    '&:hover': { bgcolor: '#FEF2F2', borderColor: '#DC2626' }
                                                                                }}
                                                                            >
                                                                                Remove Price
                                                                            </Button>
                                                                        ) : (
                                                                            <Button 
                                                                                variant="contained" 
                                                                                size="small"
                                                                                onClick={() => handleUseRecommendation(prod, idx)}
                                                                                sx={{ 
                                                                                    fontSize: '0.65rem', 
                                                                                    py: 0,
                                                                                    bgcolor: '#1A335E',
                                                                                    '&:hover': { bgcolor: '#11223E' }
                                                                                }}
                                                                            >
                                                                                Use Pricing
                                                                            </Button>
                                                                        )}
                                                                    </TableCell>
                                                                </TableRow>
                                                                <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                                                    <TableCell colSpan={8} sx={{ py: 0 }}>
                                                                        <Collapse in={expandedRecommendedIndex === idx} timeout="auto" unmountOnExit>
                                                                            <Box sx={{ p: 1.5, mb: 1, border: '1px solid #e2e8f0', borderRadius: '8px', bgcolor: '#f8fafc' }}>
                                                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                                                                                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569' }}>Offer Price</Typography>
                                                                                    <Typography variant="caption" sx={{ fontWeight: 600 }}>{effectiveSymbol} {Number(prod.offerPrice || 0).toFixed(2)}</Typography>
                                                                                </Box>
                                                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, alignItems: 'center' }}>
                                                                                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569' }}>Offer Type</Typography>
                                                                                    <Chip 
                                                                                        label={prod.offerType} 
                                                                                        size="small" 
                                                                                        sx={{ fontSize: '0.65rem', fontWeight: 800 }}
                                                                                    />
                                                                                </Box>
                                                                                <Box sx={{ mt: 1 }}>
                                                                                    {appliedRecommendations[idx] ? (
                                                                                        <Button fullWidth variant="outlined" size="small" onClick={() => handleRemoveRecommendation(prod, idx)} sx={{ fontSize: '0.72rem', color: '#DC2626', borderColor: '#DC2626' }}>
                                                                                            Remove Price
                                                                                        </Button>
                                                                                    ) : (
                                                                                        <Button fullWidth variant="contained" size="small" onClick={() => handleUseRecommendation(prod, idx)} sx={{ fontSize: '0.72rem', bgcolor: '#1A335E', '&:hover': { bgcolor: '#11223E' } }}>
                                                                                            Use Pricing
                                                                                        </Button>
                                                                                    )}
                                                                                </Box>
                                                                            </Box>
                                                                        </Collapse>
                                                                    </TableCell>
                                                                </TableRow>
                                                                </React.Fragment>
                                                            ))}
                                                        </TableBody>
                                                    </Table>
                                                </TableContainer>
                                            ) : (
                                                <Box sx={{ p: 4, textAlign: 'center', opacity: 0.6 }}>
                                                    <Typography variant="body2">No recommendations found for this item.</Typography>
                                                </Box>
                                            )}
                                        </Box>
                                    )}

                                    {/* Tab 1: PREVIOUS PURCHASES HISTORY */}
                                    {refTab === 1 && (
                                        <Box sx={{ p: 2 }}>
                                            {previousProducts.length > 0 ? (
                                                <TableContainer component={Paper} elevation={0} sx={{ 
                                                    borderRadius: '12px', 
                                                    border: '1px solid #E2E8F0',
                                                    bgcolor: '#F0FDF4',
                                                    maxHeight: '300px',
                                                    overflow: 'auto'
                                                }}>
                                                    <Table size="small" stickyHeader>
                                                        <TableHead>
                                                            <TableRow>
                                                                <TableCell sx={{ fontWeight: 700, color: '#134E4A', py: 1.5, bgcolor: '#F0FDF4' }}>S.no</TableCell>
                                                                <TableCell sx={{ fontWeight: 700, color: '#134E4A', py: 1.5, bgcolor: '#F0FDF4' }}>Date</TableCell>
                                                                <TableCell sx={{ fontWeight: 700, color: '#134E4A', py: 1.5, bgcolor: '#F0FDF4' }}>Prd Name</TableCell>
                                                                <TableCell sx={{ fontWeight: 700, color: '#134E4A', py: 1.5, bgcolor: '#F0FDF4' }}>Supplier</TableCell>
                                                                <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, bgcolor: '#F0FDF4', width: 34 }} />
                                                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#134E4A', py: 1.5, textAlign: 'center', bgcolor: '#F0FDF4' }}>Img</TableCell>
                                                                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#134E4A', py: 1.5, bgcolor: '#F0FDF4' }}>PO Number</TableCell>
                                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#134E4A', py: 1.5, bgcolor: '#F0FDF4' }}>Quote Price</TableCell>
                                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#134E4A', py: 1.5, bgcolor: '#F0FDF4' }}>PO Price</TableCell>
                                                                <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#134E4A', py: 1.5, bgcolor: '#F0FDF4' }}>Total</TableCell>
                                                                <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700, color: '#134E4A', py: 1.5, bgcolor: '#F0FDF4' }}>Action</TableCell>
                                                            </TableRow>
                                                        </TableHead>
                                                        <TableBody>
                                                            {previousProducts.map((prod, idx) => {
                                                                const rawImg = prod.poItem?.purchaseImage || prod.poItem?.itemImage || prod.poItem?.imgUrl || prod.product_image || '';
                                                                const imgUrl = rawImg 
                                                                    ? (rawImg.startsWith('http') || rawImg.startsWith('data:') ? rawImg : `${API_BASE}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`)
                                                                    : '';

                                                                return (
                                                                    <React.Fragment key={idx}>
                                                                    <TableRow sx={{ '&:hover': { bgcolor: '#fff' } }}>
                                                                        <TableCell>{idx + 1}</TableCell>
                                                                        <TableCell>{prod.purchaseOrder?.orderDate ? new Date(prod.purchaseOrder.orderDate).toLocaleDateString() : 'N/A'}</TableCell>
                                                                        <TableCell>{prod.poItem?.itemDescription || "N/A"}</TableCell>
                                                                        <TableCell sx={{ fontWeight: 600 }}>{prod.purchaseOrder?.supplier?.name || "N/A"}</TableCell>
                                                                        <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 0.5 }}>
                                                                            <IconButton size="small" onClick={() => setExpandedHistoryIndex(expandedHistoryIndex === idx ? null : idx)}>
                                                                                {expandedHistoryIndex === idx ? <KeyboardArrowUp fontSize="small" /> : <KeyboardArrowDown fontSize="small" />}
                                                                            </IconButton>
                                                                        </TableCell>
                                                                        <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                            {imgUrl ? (
                                                                                <img src={imgUrl} alt="Product" style={{ width: '30px', height: '30px', objectFit: 'cover', borderRadius: '4px' }} />
                                                                            ) : <Typography variant="caption">-</Typography>}
                                                                        </TableCell>
                                                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{prod.purchaseOrder?.poNumber || "N/A"}</TableCell>
                                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{effectiveSymbol} {Number(prod.poItem?.unitPrice || 0).toFixed(2)}</TableCell>
                                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>{effectiveSymbol} {Number(prod.poItem?.unitPrice || 0).toFixed(2)}</TableCell>
                                                                        <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' }, fontWeight: 700 }}>{effectiveSymbol} {Number(prod.poItem?.totalAmount || 0).toFixed(2)}</TableCell>
                                                                        <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                                            {appliedHistory[idx] ? (
                                                                                <Button 
                                                                                    variant="outlined" 
                                                                                    size="small"
                                                                                    onClick={() => handleRemovePreviousPrice(prod, idx)}
                                                                                    sx={{ 
                                                                                        fontSize: '0.65rem', 
                                                                                        py: 0, 
                                                                                        color: '#DC2626', 
                                                                                        borderColor: '#DC2626',
                                                                                        '&:hover': { bgcolor: '#FEF2F2', borderColor: '#DC2626' }
                                                                                    }}
                                                                                >
                                                                                    Remove Price
                                                                                </Button>
                                                                            ) : (
                                                                                <Button 
                                                                                    variant="outlined" 
                                                                                    size="small"
                                                                                    onClick={() => handleUsePreviousPrice(prod, idx)}
                                                                                    sx={{ 
                                                                                        fontSize: '0.65rem', 
                                                                                        py: 0, 
                                                                                        color: '#0F766E', 
                                                                                        borderColor: '#0F766E',
                                                                                        '&:hover': { bgcolor: '#CCFBF1', borderColor: '#0F766E' }
                                                                                    }}
                                                                                >
                                                                                    Use Price
                                                                                </Button>
                                                                            )}
                                                                        </TableCell>
                                                                    </TableRow>
                                                                    <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                                                        <TableCell colSpan={10} sx={{ py: 0 }}>
                                                                            <Collapse in={expandedHistoryIndex === idx} timeout="auto" unmountOnExit>
                                                                                <Box sx={{ p: 1.5, mb: 1, border: '1px solid #d1fae5', borderRadius: '8px', bgcolor: '#f0fdf4' }}>
                                                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>PO Number</Typography><Typography variant="caption">{prod.purchaseOrder?.poNumber || 'N/A'}</Typography></Box>
                                                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>Quote Price</Typography><Typography variant="caption">{effectiveSymbol} {Number(prod.poItem?.unitPrice || 0).toFixed(2)}</Typography></Box>
                                                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>PO Price</Typography><Typography variant="caption">{effectiveSymbol} {Number(prod.poItem?.unitPrice || 0).toFixed(2)}</Typography></Box>
                                                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}><Typography variant="caption" sx={{ fontWeight: 700 }}>Total</Typography><Typography variant="caption" sx={{ fontWeight: 700 }}>{effectiveSymbol} {Number(prod.poItem?.totalAmount || 0).toFixed(2)}</Typography></Box>
                                                                                    {imgUrl ? <Box sx={{ mt: 1, textAlign: 'center' }}><img src={imgUrl} alt="Product" style={{ width: '54px', height: '54px', objectFit: 'cover', borderRadius: '6px' }} /></Box> : null}
                                                                                    <Box sx={{ mt: 1 }}>
                                                                                        {appliedHistory[idx] ? (
                                                                                            <Button fullWidth variant="outlined" size="small" onClick={() => handleRemovePreviousPrice(prod, idx)} sx={{ fontSize: '0.72rem', color: '#DC2626', borderColor: '#DC2626' }}>
                                                                                                Remove Price
                                                                                            </Button>
                                                                                        ) : (
                                                                                            <Button fullWidth variant="outlined" size="small" onClick={() => handleUsePreviousPrice(prod, idx)} sx={{ fontSize: '0.72rem', color: '#0F766E', borderColor: '#0F766E' }}>
                                                                                                Use Price
                                                                                            </Button>
                                                                                        )}
                                                                                    </Box>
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
                                                <Box sx={{ p: 4, textAlign: 'center', opacity: 0.6 }}>
                                                    <Typography variant="body2">No previous purchase history for this item.</Typography>
                                                </Box>
                                            )}
                                        </Box>
                                    )}
                                </AccordionDetails>
                            </Accordion>
                        </Box>
                    )}


                    <TableContainer sx={{ overflowX: { xs: 'hidden', md: 'auto' } }}>
                        <Table sx={{ tableLayout: { xs: 'fixed', md: 'auto' } }}>

                            {/* ================= TABLE HEAD ================= */}
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ width: { xs: '38%', md: 'auto' } }}>Item Name</TableCell>
                                    <TableCell align="right" sx={{ width: { xs: '14%', md: 'auto' } }}>Quantity</TableCell>
                                    <TableCell align="right" sx={{ width: { xs: '28%', md: 'auto' } }}>Unit Price</TableCell>
                                    <TableCell align="right" sx={{ width: { xs: '12%', md: 'auto' } }}>GST</TableCell>

                                    {/* 🔥 Dynamic visible headers */}
                                    {visibleColumns.map(col => (
                                        <TableCell key={col.column_name} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                            {col.column_name}
                                        </TableCell>
                                    ))}
                                    <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, width: '8%' }}></TableCell>

                                </TableRow>
                            </TableHead>


                            {/* ================= TABLE BODY ================= */}
                            <TableBody>
                                {itemsWithCalculations.map((item, index) => {
                                    const calculatedItem = calculateRowWithFormulas(item, columns);
                                    const totalColumns = 4 + visibleColumns.length;
                                    const isItemExpanded = expandedPoItemIndex === index;

                                    return (
                                        <React.Fragment key={index}>
                                            {/* Main row */}
                                            <TableRow>
                                                <TableCell sx={{ wordBreak: 'break-word' }}>{item.item_description}</TableCell>
                                                <TableCell align="right">{item.quantity}</TableCell>
                                                <TableCell align="right" sx={{ minWidth: { xs: 92, md: 200 } }}>
                                                    {(() => {
                                                        // Find quotes for this specific PR item
                                                        const itemQuotes = supplierQuotes.filter(q => q.prItemId === item.id);
                                                        if (itemQuotes.length === 0) {
                                                            // No quotes — plain display
                                                            return (
                                                                <Typography variant="body2" fontWeight={500}>
                                                                    {effectiveSymbol} {Number(item.unit_price || 0).toFixed(2)}
                                                                </Typography>
                                                            );
                                                        }
                                                        // Has quotes — show selection dropdown
                                                        // prOriginalPrice = original PR unit price (before CEO approval)
                                                        const prOriginalPrice = Number(item.unitPrice) || 0;
                                                        // finalQPrice = CEO-approved final quote price
                                                        const finalQPrice = Number(item.finalQuotePrice) || 0;
                                                        return (
                                                            <Select
                                                                size="small"
                                                                value={Number(item.unit_price)}
                                                                onChange={(e) => {
                                                                    const selected = Number(e.target.value);
                                                                    const matchedQuote = itemQuotes.find(q => Number(q.quotePrice) === selected);
                                                                    // update both unit_price and gst atomically
                                                                    const updated = [...items];
                                                                    updated[index] = {
                                                                        ...updated[index],
                                                                        unit_price: selected,
                                                                        ...(matchedQuote ? { gst: Number(matchedQuote.gst) } : {})
                                                                    };
                                                                    setItems(updated);
                                                                }}
                                                                renderValue={(val) => (
                                                                    <Typography variant="body2" fontWeight={600}>
                                                                        {effectiveSymbol} {Number(val).toFixed(2)}
                                                                    </Typography>
                                                                )}
                                                                sx={{ minWidth: { xs: 100, md: 210 }, borderRadius: '6px', backgroundColor: '#fff', fontSize: { xs: '0.72rem', md: '0.82rem' } }}
                                                            >
                                                                {/* ── PR Request Unit Price ── */}
                                                                {prOriginalPrice > 0 && (
                                                                    <MenuItem value={prOriginalPrice}>
                                                                        <Box sx={{ py: 0.25 }}>
                                                                            <Typography variant="caption" color="text.secondary" display="block">
                                                                                📋 PR Request Unit Price
                                                                            </Typography>
                                                                            <Typography variant="body2" fontWeight={600}>
                                                                                {effectiveSymbol} {prOriginalPrice.toFixed(2)}
                                                                            </Typography>
                                                                        </Box>
                                                                    </MenuItem>
                                                                )}
                                                                {/* ── CEO Approved Final Quote Price ── */}
                                                                {finalQPrice > 0 && (
                                                                    <MenuItem value={finalQPrice}>
                                                                        <Box sx={{ py: 0.25 }}>
                                                                            <Typography variant="caption" color="text.secondary" display="block">
                                                                                ✅ Approved by {ceoName || 'CEO'}
                                                                            </Typography>
                                                                            <Typography variant="body2" fontWeight={700} color="success.main">
                                                                                {effectiveSymbol} {finalQPrice.toFixed(2)}
                                                                            </Typography>
                                                                        </Box>
                                                                    </MenuItem>
                                                                )}
                                                                {/* ── Per-Supplier Quotes ── */}
                                                                {itemQuotes.map((q, qi) => (
                                                                    <MenuItem key={qi} value={Number(q.quotePrice)}>
                                                                        <Box sx={{ py: 0.25 }}>
                                                                            <Typography variant="caption" color="text.secondary" display="block">
                                                                                🏷️ {q.supplier?.name || `Supplier #${q.supplierId}`}
                                                                            </Typography>
                                                                            <Typography variant="body2" fontWeight={600} color="primary.main">
                                                                                {effectiveSymbol} {Number(q.quotePrice).toFixed(2)}
                                                                                &nbsp;| GST: {q.gst}%
                                                                                &nbsp;| Total: {effectiveSymbol} {Number(q.totalAmount).toFixed(2)}
                                                                            </Typography>
                                                                        </Box>
                                                                    </MenuItem>
                                                                ))}
                                                                {/* ── Recommended Product Pricing ── */}
                                                                {item.unit_price > 0 && 
                                                                 item.unit_price !== prOriginalPrice && 
                                                                 item.unit_price !== finalQPrice && 
                                                                 !itemQuotes.some(q => Number(q.quotePrice) === Number(item.unit_price)) && (
                                                                    <MenuItem value={Number(item.unit_price)}>
                                                                        <Box sx={{ py: 0.25 }}>
                                                                            <Typography variant="caption" color="text.secondary" display="block">
                                                                                🌟 Recommended Pricing
                                                                            </Typography>
                                                                            <Typography variant="body2" fontWeight={700} color="#1A335E">
                                                                                {effectiveSymbol} {Number(item.unit_price).toFixed(2)}
                                                                            </Typography>
                                                                        </Box>
                                                                    </MenuItem>
                                                                )}
                                                            </Select>
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* GST editable */}
                                                <EditableCell
                                                    value={item.gst || "18"}
                                                    rowIndex={index}
                                                    field="gst"
                                                    onChange={handleItemChange}
                                                    numberFormat={{
                                                        ...numberFormat,
                                                        locale: effectiveLocale,
                                                        currencySymbol: effectiveSymbol,
                                                    }}
                                                />

                                                {/* Formula columns */}
                                                {visibleColumns.map(col => (
                                                    <TableCell key={col.column_name} align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                                                        {formatCellValue(calculatedItem[col.column_name], col)}
                                                    </TableCell>
                                                ))}

                                                <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 0.5 }}>
                                                    <IconButton size="small" onClick={() => setExpandedPoItemIndex(isItemExpanded ? null : index)}>
                                                        {isItemExpanded ? <KeyboardArrowUp fontSize="small" /> : <KeyboardArrowDown fontSize="small" />}
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>

                                            {/* Description + Image row */}
                                            <TableRow sx={{ display: { xs: 'none', md: 'table-row' } }}>
                                                <TableCell colSpan={totalColumns}>
                                                    <Box
                                                        sx={{
                                                            display: "flex",
                                                            alignItems: "center",
                                                            flexWrap: "wrap",
                                                            gap: 3
                                                        }}
                                                    >
                                                        {/* Description */}
                                                        {item.remarks && (
                                                            <Box sx={{ display: "flex", gap: 1 }}>
                                                                <Typography fontWeight={600}>Description:</Typography>
                                                                <Typography variant="body2" sx={{ fontStyle: "italic" }}>
                                                                    {item.remarks}
                                                                </Typography>
                                                            </Box>
                                                        )}

                                                        {/* Item Image URL */}
                                                        {item.imgUrl && (
                                                            <Box sx={{ display: "flex", gap: 1 }}>
                                                                <Typography fontWeight={600}>Image URL:</Typography>
                                                                <a
                                                                    href={item.imgUrl}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    style={{ color: "blue", textDecoration: "underline" }}
                                                                >
                                                                    View Image
                                                                </a>
                                                            </Box>
                                                        )}

                                                        {/* Item Image */}
                                                        {item.purchaseImage && (
                                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                                                <Typography fontWeight={600}>Image:</Typography>
                                                                <img
                                                                    src={`${API_BASE}/${item.purchaseImage}`}
                                                                    alt={item.item_description || "Item Image"}
                                                                    style={{
                                                                        maxWidth: "100px",
                                                                        maxHeight: "100px",
                                                                        borderRadius: "4px",
                                                                        boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                                                                        cursor: "pointer"
                                                                    }}
                                                                    onClick={() =>
                                                                        window.open(
                                                                            `${API_BASE}/${item.purchaseImage}`,
                                                                            "_blank"
                                                                        )
                                                                    }
                                                                />
                                                            </Box>
                                                        )}
                                                    </Box>
                                                </TableCell>
                                            </TableRow>

                                            {/* Mobile expandable details row */}
                                            <TableRow sx={{ display: { xs: 'table-row', md: 'none' } }}>
                                                <TableCell colSpan={5} sx={{ py: 0 }}>
                                                    <Collapse in={isItemExpanded} timeout="auto" unmountOnExit>
                                                        <Box sx={{ p: 1.5, mb: 1, border: '1px solid #e2e8f0', borderRadius: '8px', bgcolor: '#f8fafc' }}>
                                                            {visibleColumns.map(col => (
                                                                <Box key={col.column_name} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                                                                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569' }}>{col.column_name}</Typography>
                                                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#1e293b' }}>
                                                                        {formatCellValue(calculatedItem[col.column_name], col)}
                                                                    </Typography>
                                                                </Box>
                                                            ))}

                                                            {item.remarks && (
                                                                <Box sx={{ mt: 1 }}>
                                                                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569' }}>Description</Typography>
                                                                    <Typography variant="body2" sx={{ fontStyle: 'italic' }}>{item.remarks}</Typography>
                                                                </Box>
                                                            )}

                                                            {item.imgUrl && (
                                                                <Box sx={{ mt: 1 }}>
                                                                    <a href={item.imgUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'blue', textDecoration: 'underline' }}>
                                                                        View Image URL
                                                                    </a>
                                                                </Box>
                                                            )}

                                                            {item.purchaseImage && (
                                                                <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                    <img
                                                                        src={`${API_BASE}/${item.purchaseImage}`}
                                                                        alt={item.item_description || 'Item Image'}
                                                                        style={{ maxWidth: '80px', maxHeight: '80px', borderRadius: '4px', cursor: 'pointer' }}
                                                                        onClick={() => window.open(`${API_BASE}/${item.purchaseImage}`, '_blank')}
                                                                    />
                                                                </Box>
                                                            )}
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

                </Grid>


                <Grid
                    container
                    justifyContent="flex-end">

                    <Grid
                        container
                        display="flex"
                        flexDirection="column"
                        justifyContent="flex-end"
                        sx={{ mt: 5 }}
                        item xs={12} md={6}
                    >
                        {/* RIGHT-ALIGNED BLOCK */}
                        <Grid
                            item
                            sx={{
                                minWidth: { xs: '100%', md: 350 },
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                px: { xs: 1, md: 2 },
                            }}
                        >
                            {/* LEFT: Title */}
                            <Typography variant="h6">
                                Show Total in PDF
                            </Typography>

                            {/* RIGHT: Eye Icon */}
                            <IconButton onClick={() => setShowPdfTotal((prev) => !prev)}>
                                {showPdfTotal ? <VisibilityIcon /> : <VisibilityOffIcon />}
                            </IconButton>
                        </Grid>
                        {showPdfTotal && (
                            <>

                                <Box sx={{ mt: 2, display: "flex", justifyContent: "space-between", px: 2 }}>
                                    <Typography variant="body2">
                                        Amount
                                    </Typography>

                                    <Typography variant="h6" fontWeight={600}>
                                        {formatWithSymbol({
                                            value: totalAmount,
                                            locale: numberFormat.locale,
                                            decimalOption: numberFormat.decimalOption,
                                            symbol: effectiveSymbol,
                                        })}
                                    </Typography>

                                </Box>


                                {discountType === "item" && (

                                    <Grid
                                        container
                                        spacing={2}
                                        alignItems="center"
                                        sx={{
                                            mb: 2,
                                            p: 2,
                                            borderRadius: "10px",
                                        }}
                                    >
                                        {/* Column 1: Label */}
                                        <Grid item xs={6}>
                                            <Typography fontWeight={500}>
                                                Discount
                                            </Typography>
                                        </Grid>

                                        {/* Column 2: Input */}
                                        <Grid item xs={3}>
                                            <TextField
                                                size="small"
                                                fullWidth
                                                value={itemDiscountValue.value}
                                                onChange={(e) => setItemDiscountValue({ ...itemDiscountValue, value: e.target.value })}
                                                placeholder="Enter discount"
                                                type="number"
                                            />
                                        </Grid>

                                        {/* Column 3: Type Dropdown */}
                                        <Grid item xs={2}>
                                            <CustomTailwindSelect
                                                value={itemDiscountValue.type}
                                                options={[
                                                    { value: "amount", label: effectiveSymbol },
                                                    { value: "percentage", label: "%" }
                                                ]}
                                                onChange={(e) => setItemDiscountValue({ ...itemDiscountValue, type: e.target.value })}
                                            />
                                        </Grid>
                                        <Grid item xs={1}>
                                            <IconButton onClick={() => {
                                                setDiscountType("");
                                                setItemDiscountValue({ type: "amount", value: 0 });
                                            }}>
                                                <RejectIcon fontSize="small" />
                                            </IconButton>
                                        </Grid>
                                    </Grid>
                                )}

                                {totalDiscount > 0 && (
                                    <Box sx={{ mt: 1, display: "flex", justifyContent: "space-between", px: 2 }}>
                                        <Typography variant="body2" color="text.secondary">
                                            Discount
                                        </Typography>

                                        <Typography variant="body2" color="error">
                                            − {itemDiscountValue.value}
                                            {itemDiscountValue.type === "percentage" ? "%" : ` ${effectiveSymbol}`} × {items.length}
                                            {" = "}
                                            {formatWithSymbol({
                                                value: totalDiscount,
                                                locale: numberFormat.locale,
                                                decimalOption: numberFormat.decimalOption,
                                                symbol: effectiveSymbol,
                                            })}
                                        </Typography>
                                    </Box>
                                )}

                                <Box sx={{ mt: 1, display: "flex", justifyContent: "space-between", px: 2 }}>
                                    <Typography variant="body2">
                                        Taxable Amount
                                    </Typography>

                                    <Typography variant="h6" fontWeight={600}>
                                        {formatWithSymbol({
                                            value: discountedAmount,
                                            locale: numberFormat.locale,
                                            decimalOption: numberFormat.decimalOption,
                                            symbol: effectiveSymbol,
                                        })}
                                    </Typography>
                                </Box>

                                {isSameState && (
                                    <>
                                        <Box sx={{ mt: 2, display: "flex", justifyContent: "space-between", px: 2 }}>
                                            <Typography variant="body2">CGST</Typography>

                                            <Typography variant="h6" fontWeight={600}>
                                                {formatWithSymbol({
                                                    value: itemsGstAmount / 2,
                                                    locale: numberFormat.locale,
                                                    decimalOption: numberFormat.decimalOption,
                                                    symbol: effectiveSymbol,
                                                })}
                                            </Typography>
                                        </Box>

                                        <Box sx={{ mt: 2, display: "flex", justifyContent: "space-between", px: 2 }}>
                                            <Typography variant="body2">SGST</Typography>

                                            <Typography variant="h6" fontWeight={600}>
                                                {formatWithSymbol({
                                                    value: itemsGstAmount / 2,
                                                    locale: numberFormat.locale,
                                                    decimalOption: numberFormat.decimalOption,
                                                    symbol: effectiveSymbol,
                                                })}
                                            </Typography>
                                        </Box>
                                    </>
                                )}

                                {isInterState && (
                                    <Box sx={{ mt: 2, display: "flex", justifyContent: "space-between", px: 2 }}>
                                        <Typography variant="body2">
                                            IGST
                                        </Typography>

                                        <Typography variant="h6" fontWeight={600}>
                                            {formatWithSymbol({
                                                value: itemsGstAmount,
                                                locale: numberFormat.locale,
                                                decimalOption: numberFormat.decimalOption,
                                                symbol: effectiveSymbol,
                                            })}
                                        </Typography>
                                    </Box>
                                )}

                                {discountType === "total" && (

                                    <Grid
                                        container
                                        spacing={2}
                                        alignItems="center"
                                        sx={{
                                            mb: 2,
                                            p: 2,
                                            borderRadius: "10px",
                                        }}
                                    >
                                        {/* Column 1: Label */}
                                        <Grid item xs={6}>
                                            <Typography fontWeight={500}>
                                                Discount
                                            </Typography>
                                        </Grid>

                                        {/* Column 2: Input */}
                                        <Grid item xs={4}>
                                            <TextField
                                                size="small"
                                                fullWidth
                                                value={discountValue}
                                                onChange={(e) => setDiscountValue(e.target.value)}
                                                placeholder="Enter amount"
                                                type="number"
                                            />
                                        </Grid>

                                        {/* Column 3: Symbol only */}
                                        <Grid item xs={1}>
                                            <Typography fontWeight={600}>
                                                {effectiveSymbol}
                                            </Typography>
                                        </Grid>
                                        <Grid item xs={1}>
                                            <IconButton onClick={() => {
                                                setDiscountType("");
                                                setDiscountValue(0);
                                            }}>
                                                <RejectIcon fontSize="small" />
                                            </IconButton>
                                        </Grid>
                                    </Grid>
                                )}

                                <Button
                                    startIcon={<LocalOfferOutlinedIcon />}
                                    onClick={handleClick}
                                    sx={{
                                        textTransform: "none",
                                        fontWeight: 500,
                                        color: "#7c3aed",
                                        maxWidth: "300px",
                                        textAlign: "left",
                                        justifyContent: "flex-start",

                                    }}

                                >
                                    Add Discounts
                                </Button>
                                {/* Dropdown Menu */}
                                <Menu
                                    anchorEl={anchorEl}
                                    open={open}
                                    onClose={handleClose}
                                    PaperProps={{
                                        sx: {
                                            borderRadius: "12px",
                                            mt: 1,
                                            boxShadow: "0px 8px 30px rgba(0,0,0,0.12)",
                                            minWidth: 260,
                                        },
                                    }}
                                >
                                    <MenuItem onClick={() => {
                                        setDiscountType("total");
                                        handleClose();
                                    }}>
                                        <Typography fontSize="14px">
                                            Give Discount on Total
                                        </Typography>
                                    </MenuItem>

                                    <MenuItem onClick={() => {
                                        setDiscountType("item");
                                        handleClose();
                                    }}>
                                        <Typography fontSize="14px">
                                            Give Item Wise Discount
                                        </Typography>
                                    </MenuItem>
                                </Menu>

                                {discountType === "total" && totalDiscountValue > 0 && (
                                    <Box sx={{ mt: 1, display: "flex", justifyContent: "space-between", px: 2 }}>
                                        <Typography variant="body2" color="text.secondary">
                                            Discount
                                        </Typography>

                                        <Typography variant="body2" color="error">
                                            − {formatWithSymbol({
                                                value: totalDiscountValue,
                                                locale: numberFormat.locale,
                                                decimalOption: numberFormat.decimalOption,
                                                symbol: effectiveSymbol,
                                            })}
                                        </Typography>
                                    </Box>
                                )}


                                <Divider sx={{ my: 2 }} />
                                {/* Net Total */}
                                <Box sx={{ mt: 2, display: "flex", justifyContent: "space-between", px: 2 }}>
                                    <Typography variant="h6">
                                        Total ({numberFormat.currency})
                                    </Typography>
                                    <Typography variant="h6" fontWeight={600}>
                                        {formatWithSymbol({
                                            value: netAmount,
                                            locale: numberFormat.locale,
                                            decimalOption: numberFormat.decimalOption,
                                            symbol: effectiveSymbol,
                                        })}
                                    </Typography>
                                </Box>

                                <Divider sx={{ my: 2 }} />

                                <Box sx={{ mt: 1, px: 2 }}>
                                    <Grid
                                        item
                                        sx={{
                                            minWidth: { xs: '100%', md: 350 },
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            px: { xs: 1, md: 2 },
                                        }}
                                    >
                                        <Typography variant='h6'>
                                            Show Total in Words
                                        </Typography>
                                        <IconButton onClick={() => setShowTotalAmount((prev) => !prev)}>
                                            {showTotalAmount ? <VisibilityIcon /> : <VisibilityOffIcon />}
                                        </IconButton>
                                    </Grid>

                                    {/* Editable Title */}
                                    {showTotalAmount && (
                                        <>
                                            <TextField
                                                variant="standard"
                                                value={amountWordsTitle}
                                                onChange={(e) => setAmountWordsTitle(e.target.value)}
                                                sx={{
                                                    mb: 0.5,
                                                    "& input": {
                                                        fontSize: "16px",
                                                        borderBottom: "1px dotted #000"
                                                    },
                                                }}
                                            />

                                            {/* Editable Amount in Words */}
                                            <TextField
                                                fullWidth
                                                variant="standard"
                                                value={amountWords}
                                                onChange={(e) => setAmountWords(e.target.value)}
                                                sx={{
                                                    "& input": {
                                                        fontWeight: 500,
                                                        borderBottom: "1px dotted #000"
                                                    },
                                                }}
                                            />
                                        </>
                                    )}
                                </Box>



                            </>
                        )}
                    </Grid>
                </Grid>


                <Dialog
                    open={openSignDialog}
                    onClose={() => setOpenSignDialog(false)}
                    maxWidth="sm"
                    fullWidth
                    PaperProps={{
                        className: 'mesh-surface',
                        sx: { backgroundColor: 'transparent', borderRadius: '16px' }
                    }}
                >
                    <TextField
                        variant="standard"
                        value={signatureTitle}
                        onChange={(e) => setSignatureTitle(e.target.value)}
                        sx={{
                            "& input": {
                                fontSize: "16px",
                                borderBottom: "1px dotted #000",
                                fontWeight: '600'
                            },
                            margin: "10px"
                        }}
                    />

                    <DialogContent>
                        <Tabs value={tab} onChange={(e, val) => setTab(val)}>
                            <Tab label="Upload Image" />
                            <Tab label="Draw Signature" />
                        </Tabs>

                        {/* UPLOAD */}
                        {tab === 0 && (
                            <Box mt={2}>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                        const file = e.target.files[0];
                                        if (!file) return;

                                        const reader = new FileReader();
                                        reader.onloadend = () => {
                                            setSignatureData(reader.result); // 🔥 base64
                                        };
                                        reader.readAsDataURL(file);
                                    }}
                                />

                                {signatureData && (
                                    <img
                                        src={signatureData}
                                        alt="signature"
                                        style={{ marginTop: 16, maxWidth: "100%", height: 120 }}
                                    />
                                )}
                            </Box>
                        )}

                        {/* DRAW */}
                        {tab === 1 && (
                            <Box mt={2}>
                                <SignatureCanvas
                                    ref={sigCanvasRef}
                                    penColor="black"
                                    canvasProps={{
                                        width: 500,
                                        height: 200,
                                        className: "sigCanvas",
                                        style: { border: "1px solid #ccc" }
                                    }}
                                />

                                <Button
                                    size="small"
                                    onClick={() => sigCanvasRef.current.clear()}
                                    sx={{ mt: 1 }}
                                >
                                    Clear
                                </Button>
                            </Box>
                        )}
                    </DialogContent>

                    <DialogActions>
                        <Button onClick={() => setOpenSignDialog(false)}>Cancel</Button>

                        <Button
                            variant="contained"
                            onClick={() => {
                                if (tab === 1) {
                                    const dataUrl = sigCanvasRef.current.toDataURL();
                                    setSignatureImage(dataUrl);
                                }
                                setOpenSignDialog(false);
                            }}
                        >
                            Save
                        </Button>
                    </DialogActions>
                </Dialog>


                <Grid container spacing={2} my={3}>
                    <Grid item md={3} xs={12}>
                        <Button
                            startIcon={<DrawOutlinedIcon />}
                            fullWidth
                            variant="outlined"
                            onClick={() => setOpenSignDialog(true)}
                        >
                            {(signatureData || signatureImage) ? 'Change Signature' : 'Add Signature'}
                        </Button>

                        {/* Signature Preview with Authorized Signature label */}
                        {(signatureData || signatureImage) && (
                            <Box
                                sx={{
                                    mt: 2,
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '8px',
                                    p: 1.5,
                                    display: 'inline-flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 1,
                                    bgcolor: '#fafafa',
                                    width: '100%'
                                }}
                            >
                                <img
                                    src={signatureData || signatureImage}
                                    alt="Authorized Signature"
                                    style={{
                                        maxWidth: '100%',
                                        maxHeight: '80px',
                                        objectFit: 'contain'
                                    }}
                                />
                                <Box sx={{ borderTop: '1px solid #cbd5e1', width: '100%', pt: 0.5 }}>
                                    <Typography
                                        variant="caption"
                                        sx={{ fontWeight: 600, color: '#475569', display: 'block', textAlign: 'center' }}
                                    >
                                        Authorized Signature
                                    </Typography>
                                </Box>
                            </Box>
                        )}
                    </Grid>

                    <Grid item md={3} xs={12}>
                        <Button startIcon={<NotesOutlinedIcon />} fullWidth variant="outlined" onClick={() => setOpenNotes(true)} >
                            Add Notes
                        </Button>
                    </Grid>

                    <Grid item md={3} xs={12}>
                        <Button startIcon={<AttachFileOutlinedIcon />} fullWidth variant="outlined" onClick={() => setAttachment(true)}>
                            Add Attachment
                        </Button>
                    </Grid>

                    <Grid item md={3} xs={12}>
                        <Button startIcon={<InfoOutlinedIcon />} fullWidth variant="outlined" onClick={() => setAdditionInfo(true)}>
                            Add Additional Info
                        </Button>
                    </Grid>
                </Grid>

                <Grid>
                    {/* Terms and Condition  */}
                    <Grid container alignItems="center" >
                        <Grid item xs={10} md={11} >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.5 }}>
                                <TextField
                                    variant="standard"
                                    value={ConditionsTitle}
                                    onChange={(e) => setConditionTitle(e.target.value)}
                                    sx={{
                                        "& input": {
                                            fontSize: "16px",
                                            borderBottom: "1px dotted #000",
                                            fontWeight: '600'
                                        },
                                    }}
                                />
                                {catalogProductInfo && (
                                    <Typography component="span" variant="caption" sx={{
                                        px: 0.8, py: 0.2, borderRadius: '4px',
                                        bgcolor: '#E0F2FE', color: '#0369A1',
                                        fontWeight: 600, fontSize: '0.68rem',
                                        whiteSpace: 'nowrap'
                                    }}>
                                         From Supplier Product
                                    </Typography>
                                )}
                            </Box>
                        </Grid>

                        <Grid item xs={2} md={1}>
                            <IconButton>
                                <CloseOutlined />
                            </IconButton>
                        </Grid>
                    </Grid>

                    <DndContext
                        collisionDetection={closestCenter}
                        onDragEnd={(event) => {
                            const { active, over } = event;
                            if (over && active.id !== over.id) {
                                setTerms((items) => {
                                    const oldIndex = items.findIndex(i => i.id === active.id);
                                    const newIndex = items.findIndex(i => i.id === over.id);
                                    return arrayMove(items, oldIndex, newIndex);
                                });
                            }
                        }}
                    >
                        <SortableContext
                            items={terms.map(t => t.id)}
                            strategy={verticalListSortingStrategy}
                        >
                            {terms.map((term, index) => (
                                <SortableTerm
                                    key={term.id}
                                    term={term}
                                    index={index}
                                    onChange={handleTermsChange}
                                    onRemove={removeTerm}
                                    
                                />
                            ))}
                        </SortableContext>
                    </DndContext>

                    <Button
                        onClick={addTerm}
                        sx={{ mt: 1, textTransform: "none" }}
                    >
                        ➕ Add New Term
                    </Button>

                    {openNotes && (
                        <Box
                            sx={{
                                mt: 2,
                                p: 2,
                                border: "1px solid #e0e0e0",
                                borderRadius: 2,
                                backgroundColor: "#fff"
                            }}
                        >
                            {/* Header */}
                            <Box
                                sx={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    mb: 1
                                }}
                            >
                                <TextField
                                    variant="standard"
                                    value={NotesTitle}
                                    onChange={(e) => setNotesTitle(e.target.value)}
                                    sx={{
                                        mb: 0.5,
                                        "& input": {
                                            fontSize: "16px",
                                            borderBottom: "1px dotted #000",
                                            fontWeight: '600'
                                        },
                                    }}
                                />

                                <IconButton size="small" onClick={() => setOpenNotes(false)}>
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Box>

                            {/* Editor */}
                            <Box sx={{
                                "& .ql-container": { borderBottomLeftRadius: "8px", borderBottomRightRadius: "8px" },
                                "& .ql-toolbar": { borderTopLeftRadius: "8px", borderTopRightRadius: "8px" }
                            }}>
                                <ReactQuill
                                    theme="snow"
                                    value={notes}
                                    onChange={setNotes}
                                    placeholder="Write your notes here..."
                                    modules={{
                                        toolbar: [
                                            ["bold", "italic", "strike"],
                                            [{ list: "bullet" }, { list: "ordered" }],
                                            ["link"],
                                            ["clean"]
                                        ]
                                    }}
                                    style={{ height: '200px', marginBottom: '40px' }} // Added bottom margin to account for toolbar/border issues
                                />
                            </Box>
                        </Box>
                    )}

                    {Attachment && (
                        <>
                            <Grid my={3}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                                    <TextField
                                        variant="standard"
                                        value={AttachmentTitle}
                                        onChange={(e) => setAttachmentTitle(e.target.value)}
                                        sx={{
                                            mb: 0.5,
                                            "& input": {
                                                fontSize: "16px",
                                                borderBottom: "1px dotted #000",
                                                fontWeight: '600'
                                            },
                                        }}
                                    />
                                    <IconButton size="small" onClick={() => setAttachment(false)}>
                                        <CloseIcon fontSize="small" />
                                    </IconButton>
                                </Box>

                                <Typography sx={{ mb: 1 }}>
                                    Attachments will not appear as separate documents; instead, they will be available as clickable links within the purchase order.
                                    The maximum file size is 10 MB.
                                </Typography>

                                {/* Upload */}
                                <Button
                                    variant="outlined"
                                    component="label"
                                >
                                    Upload Attachment
                                    <input
                                        type="file"
                                        hidden
                                        onChange={(e) => {
                                            const file = e.target.files[0];
                                            if (!file) return;

                                            if (file.size > MAX_FILE_SIZE) {
                                                setAttachmentError("File size must be 10 MB or less");
                                                setAttachmentFile(null);
                                                e.target.value = null;
                                                return;
                                            }

                                            setAttachmentError("");
                                            setAttachmentFile(file);
                                        }}
                                    />

                                    {/* File name */}
                                    {attachmentFile && (
                                        <Typography sx={{ mt: 1 }}>
                                            📎 {attachmentFile.name}
                                        </Typography>
                                    )}

                                    {/* Error */}
                                    {attachmentError && (
                                        <Typography color="error" sx={{ mt: 1 }}>
                                            {attachmentError}
                                        </Typography>
                                    )}
                                </Button>
                            </Grid>
                        </>

                    )}

                    {AdditonalInfo && (
                        <>
                            <Box sx={{ my: 4 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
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
                                    <IconButton size="small" onClick={() => setAdditionInfo(false)}>
                                        <CloseIcon fontSize="small" />
                                    </IconButton>
                                </Box>

                                <Box sx={{ mt: 2, maxWidth: { xs: '100%', sm: 350 } }}>
                                    {showSelect && (
                                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                            <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 500 }}>
                                                Select Field
                                            </Typography>
                                            <CustomTailwindSelect
                                                value={selectedField}
                                                label="Select Field"
                                                options={customFields.map((field) => ({
                                                    value: field.id,
                                                    label: field.label
                                                }))}
                                                onChange={(e) => {
                                                    const fieldId = e.target.value;
                                                    const field = customFields.find(f => f.id === fieldId);

                                                    setSelectedField(fieldId);
                                                    setShowSelect(false);

                                                    // 🔥 STORE label + value
                                                    setAdditionalInfo(prev => ([
                                                        ...prev,
                                                        {
                                                            title: AdditionInfoTitle,
                                                            label: field.label,
                                                            value: field.value
                                                        }
                                                    ]));
                                                }}
                                            />
                                        </Box>
                                    )}

                                    {selectedFieldData && (
                                        <Grid container spacing={2} sx={{ mt: 2 }}>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Label"
                                                    value={selectedFieldData.label}
                                                    InputProps={{ readOnly: true }}
                                                />
                                            </Grid>

                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Value"
                                                    value={selectedFieldData.value}
                                                    InputProps={{ readOnly: true }}
                                                />
                                            </Grid>
                                        </Grid>
                                    )}

                                    <Button
                                        sx={{ mt: 2 }}
                                        variant="outlined"
                                        onClick={() => {
                                            setShowSelect(true);
                                            setSelectedField("");
                                            setOpenCustomFieldDialog(true)
                                        }}
                                    >
                                        Add Custom Field
                                    </Button>
                                </Box>
                            </Box>
                        </>
                    )}

                    <Dialog open={OpenCustomFieldDialog} onClose={() => setOpenCustomFieldDialog(false)} fullWidth maxWidth="sm">
                        <DialogTitle>Add Custom Field</DialogTitle>

                        <DialogContent>
                            <TextField
                                label="Label"
                                fullWidth
                                sx={{ mt: 1 }}
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                            />

                            <TextField
                                label="Value"
                                fullWidth
                                sx={{ mt: 2 }}
                                value={value}
                                onChange={(e) => setValue(e.target.value)}
                            />

                            <FormControlLabel
                                sx={{ mt: 2 }}
                                control={
                                    <Checkbox
                                        checked={isDefault}
                                        onChange={(e) => setIsDefault(e.target.checked)}
                                    />
                                }
                                label="Set as default value"
                            />
                        </DialogContent>


                        <DialogActions>
                            <Button onClick={() => setOpenDialog(false)}>Cancel</Button>

                            <Button
                                variant="contained"
                                onClick={() => {
                                    dispatch(
                                        addCustomField({
                                            label,
                                            value,
                                            isDefault
                                        })
                                    );

                                    // reset
                                    setLabel("");
                                    setValue("");
                                    setIsDefault(false);
                                    setOpenDialog(false);
                                }}
                            >
                                Save
                            </Button>
                        </DialogActions>
                    </Dialog>


                    {/* Payments Terms */}
                    < Grid container alignItems="center">
                        <Grid item xs={10} md={11}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.5 }}>
                                <TextField
                                    variant="standard"
                                    value={PaymentsTermsTitle}
                                    onChange={(e) => setPaymentsTermsTitle(e.target.value)}
                                    sx={{
                                        "& input": {
                                            fontSize: "16px",
                                            borderBottom: "1px dotted #000",
                                            fontWeight: '600'
                                        },
                                    }}
                                />
                                {catalogProductInfo && (
                                    <Typography component="span" variant="caption" sx={{
                                        px: 0.8, py: 0.2, borderRadius: '4px',
                                        bgcolor: '#FEF9C3', color: '#92400E',
                                        fontWeight: 600, fontSize: '0.68rem',
                                        whiteSpace: 'nowrap'
                                    }}>
                                         From Supplier Product
                                    </Typography>
                                )}
                            </Box>
                        </Grid>

                        <Grid item xs={2} md={1}>
                            <IconButton>
                                <CloseOutlined />
                            </IconButton>
                        </Grid>

                        <DndContext
                            collisionDetection={closestCenter}
                            onDragEnd={(event) => {
                                const { active, over } = event;
                                if (over && active.id !== over.id) {
                                    setPaymentTerms((items) => {
                                        const oldIndex = items.findIndex(i => i.id === active.id);
                                        const newIndex = items.findIndex(i => i.id === over.id);
                                        return arrayMove(items, oldIndex, newIndex);
                                    });
                                }
                            }}
                        >
                            <SortableContext
                                items={paymentTerms.map(t => t.id)}
                                strategy={verticalListSortingStrategy}
                            >
                                {paymentTerms.map((paymentTerm, index) => (
                                    <SortablePaymentTems
                                        key={paymentTerm.id}
                                        term={paymentTerm}
                                        index={index}
                                        onChange={handlePaymentsTermsChange}
                                        onRemove={removePaymentTerm}
                                    />
                                ))}
                            </SortableContext>
                        </DndContext>

                        <Button
                            onClick={addPaymentTerm}
                            sx={{ mt: 1, textTransform: "none" }}
                        >
                            ➕ Add New Payment Term
                        </Button>

                    </Grid>

                </Grid>

                {/* <Advancedoption options={advancedOptions} setOptions={setAdvancedOptions} /> */}

                {/* <DialogActions> */}
                <Grid item xs={12}>
                    <Button
                        variant="contained"
                        onClick={handleSubmit}
                        style={{ marginRight: "15px" }}
                        sx={{
                            backgroundColor: '#0085db',
                            '&:hover': { backgroundColor: '#006bbd' }
                        }}
                    >
                        Save & Continue
                    </Button>
                    <Button variant="contained" color="error">
                        Cancel
                    </Button>
                </Grid>
                {/* </DialogActions>
                </Dialog> */}


            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%', borderRadius: '12px' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
        </Box>
    );
};

export default PurchaseOrder;
