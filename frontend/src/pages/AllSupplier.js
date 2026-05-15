import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    Grid,
    IconButton,
    Paper,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    Stack, Snackbar, Collapse, Pagination, MenuItem, Select,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import {
    CheckCircle as CheckCircleIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
    Search as SearchIcon,
    FilterAlt as FilterAltIcon,
    Delete as DeleteIcon,
    Edit as EditIcon,
    Visibility as VisibilityIcon,
    Close as CloseIcon,
    CloudUpload as UploadIcon,
} from '@mui/icons-material';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import { ChevronDown } from 'lucide-react';
import { fetchSuppliers, deleteSupplier, permanentDeleteSupplier, approveSupplier, clearError, fetchPoItems, fetchSupplierCategories } from '../store/slices/supplierSlice';
import InputAdornment from '@mui/material/InputAdornment';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import AddIcon from '@mui/icons-material/Add';
import { useNavigate } from 'react-router-dom';

const AllSupplier = () => {
    const dispatch = useDispatch();
    const { suppliers, error, pagination, poItems, supplierCategories } = useSelector((state) => state.suppliers);
    const { user } = useSelector((state) => state.auth);
    const navigate = useNavigate();

    const supplierList = useMemo(() => (Array.isArray(suppliers) ? suppliers : []), [suppliers]);

    const [page, setPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [searchTerm, setSearchTerm] = useState('');
    const [showInactive, setShowInactive] = useState(false);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [formError, setFormError] = useState(null);
    const [open, setOpen] = useState(false);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [selectedItemId, setSelectedItemId] = useState('');
    const [selectedCategoryId, setSelectedCategoryId] = useState('');
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
    const [expandedId, setExpandedId] = useState(null);
    const [permanentDeleteDialogOpen, setPermanentDeleteDialogOpen] = useState(false);
    const [supplierToDelete, setSupplierToDelete] = useState(null);
    const dropdownRef = React.useRef(null);
    const categoryDropdownRef = React.useRef(null);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const buildQuery = useCallback(() => {
        const params = {
            page: page,
            limit: itemsPerPage,
            active: showInactive ? 'false' : 'true',
            sortBy: 'name',
            sortOrder: 'ASC'
        };
        const trimmedSearch = searchTerm.trim();
        if (trimmedSearch) {
            params.search = trimmedSearch;
        }
        if (selectedItemId) {
            params.itemId = selectedItemId;
        }
        if (selectedCategoryId) {
            params.categoryId = selectedCategoryId;
        }
        return params;
    }, [page, rowsPerPage, showInactive, searchTerm, selectedItemId, selectedCategoryId]);

    const refreshSuppliers = useCallback(() => {
        dispatch(fetchSuppliers(buildQuery()));
    }, [dispatch, buildQuery]);

    useEffect(() => {
        refreshSuppliers();
    }, [refreshSuppliers]);

    useEffect(() => {
        dispatch(fetchPoItems());
        dispatch(fetchSupplierCategories());
    }, [dispatch]);

    useEffect(() => () => {
        dispatch(clearError());
    }, [dispatch]);

    const CEOuser = user && user.role === 'CEO';
    const canApprove = CEOuser || (user && user.role === 'FinanceManager');
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };

    const handleChangeRowsPerPage = (event) => {
        setItemsPerPage(parseInt(event.target.value, 10));
        setPage(1);
    };

    const handleSearchChange = (event) => {
        setSearchTerm(event.target.value);
        setPage(1);
    };

    const handleToggleInactive = (event) => {
        setShowInactive(event.target.checked);
        setPage(1);
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
            if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
                setIsCategoryDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleItemSelect = (itemId) => {
        setSelectedItemId(itemId);
        setIsDropdownOpen(false);
        setPage(1);
    };

    const handleCategorySelect = (categoryId) => {
        setSelectedCategoryId(categoryId);
        setIsCategoryDropdownOpen(false);
        setPage(1);
    };

    const handleViewSupplier = (supplier) => {
        setSelectedSupplier(supplier);
        setOpen(true);
    };

    /* ==============================
       Convert Image URL → Base64
    ================================ */
    const getImageBase64 = (url) => {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "Anonymous";

            img.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;

                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0);

                const dataURL = canvas.toDataURL("image/png");
                resolve(dataURL);
            };

            img.onerror = (error) => {
                console.error("Image loading failed:", url);
                reject(error);
            };

            img.src = url;
        });
    };

    /* ==============================
            Generate Supplier PDF
    ================================ */
    const generatePDF = async (supplier) => {
        if (!supplier) return;

        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.getWidth();

        /* ---------- Company Name ---------- */
        doc.setFontSize(20);
        doc.setFont(undefined, "bold");
        doc.text(supplier.name || "Supplier", 15, 20);

        /* ---------- Supplier Profile Image ---------- */
        try {
            if (supplier.profileImage) {
                const imageUrl = `${API_BASE}/${supplier.profileImage}`;
                console.log("Loading image:", imageUrl);

                const base64Image = await getImageBase64(imageUrl);

                doc.addImage(
                    base64Image,
                    "PNG",
                    pageWidth - 40,
                    10,
                    25,
                    25
                );
            }
        } catch (err) {
            console.log("Profile image not loaded:", err);
        }

        /* ---------- Divider ---------- */
        doc.setDrawColor(0);
        doc.setLineWidth(0.5);
        doc.line(15, 40, pageWidth - 15, 40);

        /* ---------- Table Data ---------- */
        const tableData = [
            ["Owner Name", supplier.ownerName || "N/A", "Email", supplier.email || "N/A"],
            ["Category", supplier.category || "N/A", "Department", supplier.department || "N/A"],
            ["Contact Person", supplier.contactPerson || "N/A", "Phone", supplier.phone || "N/A"],
            [
                "Alt Contact Person",
                supplier.alternateContactPerson || "N/A",
                "Alt Phone",
                supplier.temporaryPhone || "N/A"
            ],
            ["Address", supplier.address || "N/A", "Location", supplier.location || "N/A"],
            ["Pincode", supplier.pincode || "N/A", "City", supplier.city || "N/A"],
            ["State", supplier.state || "N/A", "Country", supplier.country || "India"],
            ["GST Number", supplier.gstNumber || "N/A", "PAN Number", supplier.panNumber || "N/A"],
            ["Payment Terms", supplier.paymentTerms || "N/A", "Credit Limit", supplier.creditLimit || "0"]
        ];

        /* ---------- Supplier Table ---------- */
        autoTable(doc, {
            startY: 50,
            body: tableData,
            theme: "plain",
            styles: {
                fontSize: 10,
                cellPadding: 5
            },
            columnStyles: {
                0: { fontStyle: "bold", cellWidth: 40 },
                1: { cellWidth: 55 },
                2: { fontStyle: "bold", cellWidth: 40 },
                3: { cellWidth: "auto" }
            }
        });

        /* ---------- Save PDF ---------- */
        const fileName = `Supplier_${(supplier.name || "details").replace(/\s+/g, "_")}.pdf`;
        doc.save(fileName);
    };

    const handlePermanentDeleteClick = (supplier) => {
        setSupplierToDelete(supplier);
        setPermanentDeleteDialogOpen(true);
    };

    const handleConfirmPermanentDelete = async () => {
        if (!supplierToDelete) return;
        try {
            await dispatch(permanentDeleteSupplier(supplierToDelete.id || supplierToDelete._id)).unwrap();
            setSnackbar({ open: true, message: 'Supplier permanently deleted successfully!', severity: 'success' });
            refreshSuppliers();
        } catch (err) {
            setFormError(typeof err === 'string' ? err : 'Failed to permanently delete supplier.');
            setSnackbar({ open: true, message: 'Failed to permanently delete supplier.', severity: 'error' });
        } finally {
            setPermanentDeleteDialogOpen(false);
            setSupplierToDelete(null);
        }
    };

    const handleDeleteSupplier = async (id) => {
        const confirmDelete = window.confirm('Deactivate this supplier? They will no longer appear in active lists.');
        if (!confirmDelete) {
            return;
        }

        try {
            await dispatch(deleteSupplier(id)).unwrap();
            setSnackbar({ open: true, message: 'Supplier deactivated successfully!', severity: 'success' });
            refreshSuppliers();
        } catch (err) {
            setFormError(typeof err === 'string' ? err : 'Failed to deactivate supplier.');
            setSnackbar({ open: true, message: 'Failed to deactivate supplier.', severity: 'error' });
        }
    };

    const handleApproveSupplier = async (id) => {
        try {
            await dispatch(approveSupplier(id)).unwrap();
            refreshSuppliers();
            setSnackbar({ open: true, message: 'Supplier approved successfully!', severity: 'success' });
            dispatch(fetchSuppliers());
        } catch (err) {
            setFormError(typeof err === 'string' ? err : 'Failed to approve supplier.');
            setSnackbar({ open: true, message: typeof err === 'string' ? err : 'Failed to approve supplier.', severity: 'error' });
        }
    };

    const handleCloseSnackbar = (event, reason) => {
        if (reason === 'clickaway') return;
        setSnackbar({ ...snackbar, open: false });
    };

    return (
        <Box sx={{ p: 2, bgcolor: '#F1F5F9', minHeight: '100vh', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <Box sx={{ 
                mb: 3, 
                display: 'flex', 
                flexDirection: { xs: 'row', md: 'row' },
                justifyContent: 'space-between', 
                alignItems: 'center',
                gap: 2
            }}>
                <Box sx={{ 
                    display: 'flex', 
                    flexDirection: 'row',
                    alignItems: 'center', 
                    gap: { xs: 2.5, sm: 4 } 
                }}>
                    <Box sx={{ 
                        width: { xs: 80, sm: 100, md: 120 }, 
                        height: { xs: 80, sm: 100, md: 120 },
                        display: 'flex',
                        alignItems: 'center'
                    }}>
                        <img src="/assets/supplier.svg" alt="Supplier" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    </Box>
                    <Box>
                        <Typography variant="h4" sx={{ 
                            fontWeight: 800, 
                            color: '#1A335E', 
                            mb: 0.5, 
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            textTransform: 'uppercase',
                            letterSpacing: '0.02em',
                            fontSize: { xs: '1.25rem', sm: '1.75rem', md: '2.125rem' }
                        }}>
                            All Suppliers
                        </Typography>
                        <Typography variant="body1" sx={{ 
                            color: '#64748B', 
                            fontWeight: 500, 
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                            display: { xs: '-webkit-box', sm: 'block' },
                            overflow: 'hidden',
                            WebkitBoxOrient: 'vertical',
                            WebkitLineClamp: 1
                        }}>
                            Manage and monitor your trusted supplier network
                        </Typography>
                    </Box>
                </Box>
                <Box sx={{ display: 'none', md: 'flex', alignItems: 'center', gap: 2 }}>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => navigate('/add-supplier')}
                        sx={{
                            textTransform: 'none',
                            borderRadius: '12px',
                            fontWeight: 700,
                            height: '48px',
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            backgroundColor: '#1E96FF',
                            color: 'white',
                            '&:hover': {
                                backgroundColor: '#007FFF',
                                boxShadow: '0 8px 25px rgba(30,150,255,0.25)'
                            }
                        }}
                    >
                        Add Supplier
                    </Button>
                </Box>
            </Box>

            {error && (
                <Alert severity="error" sx={{ mb: 2 }} onClose={() => dispatch(clearError())}>
                    {error}
                </Alert>
            )}

            <Box sx={{ 
                bgcolor: 'white', 
                p: 2.5, 
                borderRadius: '16px', 
                mb: 3, 
                boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)',
                display: 'flex',
                alignItems: 'center',
                gap: 3,
                flexWrap: 'wrap'
            }}>
                <TextField
                    placeholder="Search suppliers..."
                    value={searchTerm}
                    onChange={handleSearchChange}
                    sx={{ 
                        flexGrow: 1,
                        maxWidth: '400px',
                        '& .MuiOutlinedInput-root': {
                            borderRadius: '12px',
                            bgcolor: '#F8FAFC',
                            '& fieldset': { borderColor: '#E2E8F0' },
                            '&:hover fieldset': { borderColor: '#CBD5E1' },
                        }
                    }}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchIcon sx={{ color: '#64748B' }} />
                            </InputAdornment>
                        ),
                    }}
                />

                <FormControlLabel
                    control={
                        <Switch 
                            checked={showInactive} 
                            onChange={handleToggleInactive}
                            sx={{
                                '& .MuiSwitch-switchBase.Mui-checked': { color: '#1E96FF' },
                                '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#1E96FF' }
                            }}
                        />
                    }
                    label={
                        <Typography sx={{ fontWeight: 700, color: '#1A335E', fontSize: '0.9rem' }}>
                            {showInactive ? "Viewing: Pending Approval" : "Viewing: Active Suppliers"}
                        </Typography>
                    }
                />

                <div className="relative" ref={dropdownRef}>
                    <button 
                        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                        className="flex items-center justify-between min-w-[220px] px-4 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm font-semibold text-[#475569] hover:border-[#CBD5E1] transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                        <div className="flex items-center gap-2 truncate">
                            <FilterAltIcon sx={{ fontSize: 18, color: '#94A3B8' }} />
                            <span className="truncate">
                                {selectedItemId ? poItems.find(i => i.id === selectedItemId)?.itemDescription || 'Selected Item' : 'Filter by Item'}
                            </span>
                        </div>
                        <ChevronDown size={16} className={`ml-2 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                    
                    {isDropdownOpen && (
                        <div className="absolute top-full left-0 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-80 overflow-y-auto py-2">
                            <div 
                                onClick={() => handleItemSelect('')}
                                className={`px-4 py-2.5 text-sm cursor-pointer transition-colors ${!selectedItemId ? 'bg-blue-50 text-blue-600 font-bold' : 'text-[#64748B] hover:bg-[#F8FAFC]'}`}
                            >
                                All Items
                            </div>
                            <div className="h-[1px] bg-[#F1F5F9] my-1" />
                            {poItems.map((item) => (
                                <div 
                                    key={item.id}
                                    onClick={() => handleItemSelect(item.id)}
                                    className={`px-4 py-2.5 text-sm cursor-pointer transition-colors ${selectedItemId === item.id ? 'bg-blue-50 text-blue-600 font-bold' : 'text-[#1E293B] hover:bg-[#F8FAFC]'}`}
                                >
                                    {item.itemDescription} <span className="text-[11px] text-[#94A3B8] font-normal ml-1">(PO #{item.purchaseOrder?.poNumber})</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <div className="relative" ref={categoryDropdownRef}>
                    <button 
                        onClick={() => setIsCategoryDropdownOpen(!isCategoryDropdownOpen)}
                        className="flex items-center justify-between min-w-[220px] px-4 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-sm font-semibold text-[#475569] hover:border-[#CBD5E1] transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                        <div className="flex items-center gap-2 truncate">
                            <FilterAltIcon sx={{ fontSize: 18, color: '#94A3B8' }} />
                            <span className="truncate">
                                {selectedCategoryId ? supplierCategories.find(i => String(i.id) === String(selectedCategoryId))?.name || 'Selected Category' : 'Filter by Category'}
                            </span>
                        </div>
                        <ChevronDown size={16} className={`ml-2 transition-transform duration-200 ${isCategoryDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isCategoryDropdownOpen && (
                        <div className="absolute top-full left-0 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-80 overflow-y-auto py-2">
                            <div 
                                onClick={() => handleCategorySelect('')}
                                className={`px-4 py-2.5 text-sm cursor-pointer transition-colors ${!selectedCategoryId ? 'bg-blue-50 text-blue-600 font-bold' : 'text-[#64748B] hover:bg-[#F8FAFC]'}`}
                            >
                                All Categories
                            </div>
                            <div className="h-[1px] bg-[#F1F5F9] my-1" />
                            {supplierCategories.map((cat) => (
                                <div 
                                    key={cat.id}
                                    onClick={() => handleCategorySelect(cat.id)}
                                    className={`px-4 py-2.5 text-sm cursor-pointer transition-colors ${String(selectedCategoryId) === String(cat.id) ? 'bg-blue-50 text-blue-600 font-bold' : 'text-[#1E293B] hover:bg-[#F8FAFC]'}`}
                                >
                                    {cat.name} 
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </Box>            <TableContainer component={Paper} elevation={0} sx={{ 
                borderRadius: '16px', 
                overflow: 'auto', 
                boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
                border: '1px solid #E2E8F0',
                bgcolor: '#fff'
            }}>
                <Table size="small" sx={{ minWidth: { xs: 300, md: 900 } }}>
                    <TableHead>
                        <TableRow>
                            <TableCell align="center" sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '0.65rem', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', width: { xs: 40, md: 60 } }}>S.No.</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '0.65rem', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', minWidth: { xs: 100, md: 130 } }}>Name</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', minWidth: { xs: 120, md: 180 } }}>Category</TableCell>
                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', minWidth: 130 }}>Contact Person</TableCell>
                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', minWidth: 110 }}>Phone</TableCell>
                            <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', minWidth: 160 }}>Email</TableCell>
                            <TableCell sx={{ bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: { xs: '0.65rem', md: '0.75rem' }, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', minWidth: { xs: 80, md: 90 } }}>Status</TableCell>
                            <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' }, bgcolor: '#0085db !important', color: 'white !important', fontWeight: '800 !important', py: 2.5, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: 'none', minWidth: 130 }}>Actions</TableCell>
                            <TableCell sx={{ display: { xs: 'table-cell', md: 'none' }, bgcolor: '#0085db !important', color: 'white !important', py: 2.5, borderBottom: 'none', width: 40 }}></TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>                        {supplierList.map((supplier, index) => {
                            const isExpanded = expandedId === (supplier.id || supplier._id);
                            return (
                                <React.Fragment key={supplier.id || supplier._id}>
                                    <TableRow 
                                        sx={{ 
                                            '&:hover': { bgcolor: '#F8FAFC' }, 
                                            transition: 'all 0.2s ease',
                                            borderBottom: '1px solid #F1F5F9',
                                            '&:last-child': { borderBottom: 'none' }
                                        }}
                                    >
                                        <TableCell align="center" sx={{ py: 2.5, fontWeight: 600, color: '#64748B', fontSize: { xs: '0.75rem', md: '0.875rem' } }}>{(page - 1) * itemsPerPage + index + 1}</TableCell>
                                        <TableCell sx={{ py: 2.5, fontWeight: 700, color: '#1E293B', fontSize: { xs: '0.8rem', md: '0.9rem' } }}>{supplier.name}</TableCell>
                                        <TableCell sx={{ py: 2.5 }}>
                                            {(() => {
                                                const cats = supplier.category ? supplier.category.split(',').map(c => c.trim()).filter(Boolean) : [];
                                                const visible = cats.slice(0, 2);
                                                const extra = cats.length - 2;
                                                return (
                                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                                        {visible.map((cat, i) => (
                                                            <Chip key={i} label={cat} size="small" sx={{ bgcolor: '#EEF2FF', color: '#4F46E5', fontWeight: 700, borderRadius: '6px', fontSize: '0.68rem' }} />
                                                        ))}
                                                        {extra > 0 && (
                                                            <Chip label={`+${extra} more`} size="small" sx={{ bgcolor: '#F1F5F9', color: '#64748B', fontWeight: 700, borderRadius: '6px', fontSize: '0.68rem' }} />
                                                        )}
                                                    </Box>
                                                );
                                            })()}
                                        </TableCell>
                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2.5, color: '#475569', fontWeight: 500 }}>{supplier.ownerName}</TableCell>
                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2.5, color: '#475569', fontWeight: 500 }}>{supplier.phone}</TableCell>
                                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2.5, color: '#475569', fontWeight: 500 }}>{supplier.email}</TableCell>
                                        <TableCell sx={{ py: 2.5 }}>
                                            <Chip
                                                label={supplier.isActive ? 'Active' : 'Pending'}
                                                sx={{ 
                                                    bgcolor: supplier.isActive ? '#DCFCE7' : '#FEF3C7',
                                                    color: supplier.isActive ? '#166534' : '#92400E',
                                                    fontWeight: 800,
                                                    fontSize: { xs: '0.6rem', md: '0.7rem' },
                                                    borderRadius: '8px',
                                                    textTransform: 'uppercase',
                                                    height: '24px'
                                                }}
                                                size="small"
                                            />
                                        </TableCell>
                                        <TableCell align="center" sx={{ display: { xs: 'none', md: 'table-cell' }, py: 2.5 }}>
                                            <Stack direction="row" spacing={1} justifyContent="center">
                                                {!supplier.isActive && canApprove && (
                                                    <IconButton
                                                        size="small"
                                                        sx={{ bgcolor: '#DCFCE7', color: '#166534', '&:hover': { bgcolor: '#BBF7D0' } }}
                                                        onClick={() => handleApproveSupplier(supplier.id || supplier._id)}
                                                    >
                                                        <CheckCircleIcon fontSize="small" />
                                                    </IconButton>
                                                )}
                                                
                                                {CEOuser && (
                                                    <IconButton
                                                        size="small"
                                                        sx={{ bgcolor: '#FEE2E2', color: '#991B1B', '&:hover': { bgcolor: '#FECACA' } }}
                                                        onClick={() => handleDeleteSupplier(supplier.id || supplier._id)}
                                                        disabled={!supplier.isActive}
                                                    >
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                )}

                                                {CEOuser && (
                                                    <IconButton
                                                        size="small"
                                                        sx={{ bgcolor: '#4B0000', color: '#fff', '&:hover': { bgcolor: '#7F0000' } }}
                                                        onClick={() => handlePermanentDeleteClick(supplier)}
                                                    >
                                                        <DeleteForeverIcon fontSize="small" />
                                                    </IconButton>
                                                )}

                                                <IconButton
                                                    size="small"
                                                    sx={{ bgcolor: '#DBEAFE', color: '#1E40AF', '&:hover': { bgcolor: '#BFDBFE' } }}
                                                    onClick={() => handleViewSupplier(supplier)}
                                                >
                                                    <VisibilityIcon fontSize="small" />
                                                </IconButton>
                                            </Stack>
                                        </TableCell>
                                        <TableCell align="center" sx={{ display: { xs: 'table-cell', md: 'none' }, px: 1 }}>
                                            <IconButton size="small" onClick={() => setExpandedId(isExpanded ? null : (supplier.id || supplier._id))}>
                                                {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                            </IconButton>
                                        </TableCell>
                                    </TableRow>
                                    <TableRow>
                                        <TableCell sx={{ p: 0, borderBottom: 'none' }} colSpan={8}>
                                            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                <Box sx={{ p: 2, bgcolor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: { xs: 'block', md: 'none' } }}>
                                                    <Grid container spacing={2}>
                                                        <Grid item xs={12}>
                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Category</Typography>
                                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                                                {supplier.category?.split(',').map((cat, i) => (
                                                                    <Chip key={i} label={cat.trim()} size="small" sx={{ bgcolor: '#EEF2FF', color: '#4F46E5', fontWeight: 700, borderRadius: '6px', fontSize: '0.68rem' }} />
                                                                ))}
                                                            </Box>
                                                        </Grid>
                                                        <Grid item xs={6}>
                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Owner</Typography>
                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{supplier.ownerName || 'N/A'}</Typography>
                                                        </Grid>
                                                        <Grid item xs={6}>
                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Phone</Typography>
                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{supplier.phone || 'N/A'}</Typography>
                                                        </Grid>
                                                        <Grid item xs={12}>
                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 0.5, fontWeight: 600, textTransform: 'uppercase' }}>Email</Typography>
                                                            <Typography sx={{ fontSize: '13px', fontWeight: 700 }}>{supplier.email || 'N/A'}</Typography>
                                                        </Grid>
                                                        <Grid item xs={12}>
                                                            <Typography sx={{ fontSize: '11px', color: '#64748b', mb: 1, fontWeight: 600, textTransform: 'uppercase' }}>Actions</Typography>
                                                            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                                                {!supplier.isActive && canApprove && (
                                                                    <Button size="small" variant="contained" color="success" onClick={() => handleApproveSupplier(supplier.id || supplier._id)} startIcon={<CheckCircleIcon fontSize="small"/>}>Approve</Button>
                                                                )}
                                                                <Button size="small" variant="outlined" onClick={() => handleViewSupplier(supplier)} startIcon={<VisibilityIcon fontSize="small"/>}>View</Button>
                                                                {CEOuser && (
                                                                    <>
                                                                        <Button size="small" variant="outlined" color="error" onClick={() => handleDeleteSupplier(supplier.id || supplier._id)} disabled={!supplier.isActive} startIcon={<DeleteIcon fontSize="small"/>}>Deactivate</Button>
                                                                        <Button size="small" variant="contained" color="error" onClick={() => handlePermanentDeleteClick(supplier)} startIcon={<DeleteForeverIcon fontSize="small"/>}>Permanent Delete</Button>
                                                                    </>
                                                                )}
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
                border: '1px solid #E2E8F0',
                borderTop: 'none',
                borderRadius: '0 0 16px 16px',
                mt: -0.1
            }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 600 }}>Rows per page:</Typography>
                    <Select
                        value={itemsPerPage}
                        onChange={handleChangeRowsPerPage}
                        variant="outlined"
                        size="small"
                        sx={{ borderRadius: '8px', minWidth: '70px', fontWeight: 600 }}
                    >
                        {[5, 10, 50, 100].map(val => <MenuItem key={val} value={val}>{val}</MenuItem>)}
                    </Select>
                </Box>
                <Pagination
                    count={Math.ceil((pagination?.totalSuppliers ?? supplierList.length) / itemsPerPage)}
                    page={page}
                    onChange={handleChangePage}
                    color="primary"
                    shape="rounded"
                    sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 } }}
                />
            </Box>


            <Dialog 
                open={open} 
                onClose={() => setOpen(false)} 
                maxWidth="md" 
                fullWidth
                PaperProps={{
                    sx: { borderRadius: '16px', p: 1 }
                }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1 }}>
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#1A335E', textTransform: 'uppercase' }}>
                        Supplier Details
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        {selectedSupplier?.profileImage && (
                            <Box
                                component="img"
                                src={`${API_BASE}/${selectedSupplier.profileImage}`}
                                alt="Profile"
                                sx={{ width: 60, height: 60, borderRadius: '12px', objectFit: 'cover', border: '2px solid #E2E8F0' }}
                            />
                        )}
                        <IconButton onClick={() => setOpen(false)} sx={{ color: '#64748B' }}>
                            <CloseIcon />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent dividers>
                    {selectedSupplier && (
                        <Grid container spacing={3} sx={{ py: 1 }}>
                            {[
                                { label: 'Company Name', value: selectedSupplier.name },
                                { label: 'Owner Name', value: selectedSupplier.ownerName },
                                { label: 'Category', value: selectedSupplier.category },
                                { label: 'Department', value: selectedSupplier.department },
                                { label: 'Email', value: selectedSupplier.email },
                                { label: 'Phone', value: selectedSupplier.phone },
                                { label: 'Contact Person', value: selectedSupplier.contactPerson },
                                { label: 'Location', value: selectedSupplier.location },
                                { label: 'Address', value: selectedSupplier.address },
                                { label: 'City', value: selectedSupplier.city },
                                { label: 'State', value: selectedSupplier.state },
                                { label: 'Pincode', value: selectedSupplier.pincode },
                                { label: 'GST Number', value: selectedSupplier.gstNumber },
                                { label: 'PAN Number', value: selectedSupplier.panNumber },
                                { label: 'Payment Terms', value: selectedSupplier.paymentTerms },
                                { label: 'Credit Limit', value: selectedSupplier.creditLimit },
                            ].map((item, idx) => (
                                <Grid item xs={12} sm={6} key={idx}>
                                    <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, textTransform: 'uppercase', mb: 0.5, display: 'block' }}>
                                        {item.label}
                                    </Typography>
                                    <Typography variant="body1" sx={{ color: '#1E293B', fontWeight: 600 }}>
                                        {item.value || 'N/A'}
                                    </Typography>
                                </Grid>
                            ))}
                            
                            <Grid item xs={12} sm={6}>
                                <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, textTransform: 'uppercase', mb: 0.5, display: 'block' }}>
                                    Status
                                </Typography>
                                <Chip
                                    label={selectedSupplier.isActive ? 'Active' : 'Pending Approval'}
                                    sx={{ 
                                        bgcolor: selectedSupplier.isActive ? '#DCFCE7' : '#FEF3C7',
                                        color: selectedSupplier.isActive ? '#166534' : '#92400E',
                                        fontWeight: 700
                                    }}
                                    size="small"
                                />
                            </Grid>
                        </Grid>
                    )}
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    <Button 
                        variant="contained" 
                        color="secondary" 
                        onClick={() => generatePDF(selectedSupplier)}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                    >
                        Download PDF
                    </Button>
                    <Button 
                        onClick={() => setOpen(false)}
                        sx={{ color: '#64748B', fontWeight: 700 }}
                    >
                        Close
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Permanent Delete Confirmation Dialog */}
            <Dialog
                open={permanentDeleteDialogOpen}
                onClose={() => { setPermanentDeleteDialogOpen(false); setSupplierToDelete(null); }}
                maxWidth="xs"
                fullWidth
                PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
            >
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
                    <DeleteForeverIcon sx={{ color: '#DC2626' }} />
                    <Typography variant="h6" sx={{ fontWeight: 800, color: '#DC2626' }}>
                        Permanent Delete
                    </Typography>
                </DialogTitle>
                <DialogContent>
                    <Typography sx={{ color: '#475569', fontWeight: 500 }}>
                        Are you sure you want to <strong>permanently delete</strong> supplier{' '}
                        <strong>"{supplierToDelete?.name}"</strong>? This action cannot be undone.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2, gap: 1 }}>
                    <Button
                        onClick={() => { setPermanentDeleteDialogOpen(false); setSupplierToDelete(null); }}
                        sx={{ color: '#64748B', fontWeight: 700, textTransform: 'none' }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleConfirmPermanentDelete}
                        sx={{ bgcolor: '#DC2626', '&:hover': { bgcolor: '#B91C1C' }, borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                    >
                        Delete Permanently
                    </Button>
                </DialogActions>
            </Dialog>
            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={handleCloseSnackbar}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
            >
                <Alert
                    onClose={handleCloseSnackbar}
                    severity={snackbar.severity}
                    variant="filled"
                    sx={{
                        width: '100%',
                        fontWeight: 600,
                        borderRadius: '12px',
                        boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
                        '& .MuiAlert-icon': { fontSize: '1.5rem' }
                    }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>

        </Box>
    );
};

export default React.memo(AllSupplier);
