import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { fetchHoAssets } from '../store/slices/hoAssetsSlice';
import { updateHOAssets } from '../store/slices/assetSlice';
import api from '../services/api';
import {
    Box,
    Paper,
    Typography,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    IconButton,
    CircularProgress,
    Alert,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Grid,
    Button,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    RadioGroup,
    FormControlLabel,
    Radio,
    Snackbar,
} from '@mui/material';
import {
    Visibility as VisibilityIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Download as DownloadIcon
} from '@mui/icons-material';
import jsPDF from 'jspdf';
import NinjaLogo from '../assets/images/Ninja_media_logo.png';
import LocationIcon from '@mui/icons-material/LocationOn';
import AddIcon from '@mui/icons-material/Add';

const SalesAssetsDetails = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { Hoassets, loading, error } = useSelector((state) => state.hoAssets);

    // Local state for filtered assets
    const [salesAssets, setSalesAssets] = useState([]);
    const [openViewDialog, setOpenViewDialog] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [openEditDialog, setOpenEditDialog] = useState(false); // Edit Dialog State
    const [files, setFiles] = useState(null); // File upload state
    const [assetUsers, setAssetUsers] = useState([]);
    const [allDepartments, setAllDepartments] = useState([]);
    const [hasWarranty, setHasWarranty] = useState('yes');
    const [formData, setFormData] = useState({
        assets_type: '',
        department: '',
        assets_code: '',
        assets_name: '',
        users: '',
        mobile_number: '',
        sim_name: '',
        model: '',
        brand: '',
        location: '',
        status: '',
        assigned_by: '',
        purchase_date: '',
        purchase_cost: '',
        vendor_supplier: '',
        warranty_details: '',
        warranty_end_date: '',
        warranty_start_date: '',
        daysDifference: ''
    });

    const [selectMenuWidth, setSelectMenuWidth] = useState(null);
    const [selectAnchorEl, setSelectAnchorEl] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const API_BASE = process.env.REACT_APP_IMAGE_URL|| 'https://api.inventory.indianrailwayads.com';

    const handleSelectOpen = (event) => {
        const target = event.currentTarget;
        if (target) {
            const anchor = target.closest('.MuiInputBase-root') || target.closest('.MuiFormControl-root') || target;
            setSelectMenuWidth(anchor.offsetWidth);
        }
    };

    const [uniqueAssetTypes, setUniqueAssetTypes] = useState([]); // To store unique asset types for dropdown

    // Fetch unique asset types from all assets (derived from Hoassets)
    useEffect(() => {
        if (Hoassets && Hoassets.length > 0) {
            const types = [...new Set(Hoassets.map(item => item.assets_type))];
            setUniqueAssetTypes(types);
        }
    }, [Hoassets]);

    // Fetch users and departments
    useEffect(() => {
        const fetchDependencies = async () => {
            try {
                const [usersRes, deptsRes] = await Promise.all([
                    api.get('/hoAssets/assetsUsers'),
                    api.get('/hoAssets/departments')
                ]);
                setAssetUsers(usersRes.data);
                setAllDepartments(deptsRes.data);
            } catch (err) {
                console.error("Error fetching dependencies:", err);
            }
        };
        fetchDependencies();
    }, []);

    // Fetch assets on mount
    useEffect(() => {
        dispatch(fetchHoAssets());
    }, [dispatch]);

    const selectMenuProps = {
        PaperProps: {
            sx: {
                mt: 1,
                boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
                borderRadius: '4px',
                maxHeight: 300,
                width: selectMenuWidth ? `${selectMenuWidth}px` : 'auto',
                '& .MuiList-root': {
                    padding: '8px 0',
                },
                '& .MuiMenuItem-root': {
                    fontSize: '0.875rem',
                    borderRadius: '4px',
                    mx: 1,
                    my: 0.5,
                    px: 1.5,
                    transition: 'all 0.2s',
                    '&:hover': {
                        backgroundColor: '#ECF2FF',
                        color: '#5D87FF',
                    },
                    '&.Mui-selected': {
                        backgroundColor: '#5D87FF !important',
                        color: 'white',
                        '&:hover': {
                            backgroundColor: '#4570EA',
                        }
                    }
                }
            }
        },
        anchorOrigin: {
            vertical: 'bottom',
            horizontal: 'left',
        },
        transformOrigin: {
            vertical: 'top',
            horizontal: 'left',
        },
        disableScrollLock: true,
        disablePortal: true,
        getContentAnchorEl: null,
    };

    // Filter for Sales department
    useEffect(() => {
        if (Hoassets) {
            const filtered = Hoassets.filter(asset => {
                const dept = asset.department ? String(asset.department).toLowerCase() : '';
                const deptName = asset.departmentInfo?.name ? String(asset.departmentInfo.name).toLowerCase() : '';

                return dept.includes('sales') || deptName.includes('sales');
            });
            setSalesAssets(filtered);
        }
    }, [Hoassets]);



    const handleView = (asset) => {
        setSelectedAsset(asset);
        setOpenViewDialog(true);
    };

    const isImageFile = (filePath) => {
        if (!filePath) return false;
        return /\.(png|jpg|jpeg|webp)$/i.test(filePath);
    };

    const getFileName = (path) => path.split('/').pop();

    const downloadAssetPDF = async () => {
        if (!selectedAsset) return;

        const formatDate = (date) => {
            if (!date) return '-';

            const d = new Date(date);
            if (isNaN(d)) return '-';

            return d.toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
        };

        try {
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 15;
            const colWidth = (pageWidth - (margin * 3)) / 2; // Two column layout
            let yPosition = margin;

            // Load and add Ninja Media Logo in top right corner
            const logoPath = NinjaLogo;
            const logoSize = 25;
            const logoX = pageWidth - logoSize - margin;

            // Create an image element and load the logo
            const loadLogoImage = () => {
                return new Promise((resolve, reject) => {
                    const img = new Image();
                    img.crossOrigin = 'anonymous';
                    img.onload = () => {
                        try {
                            // Create a canvas to convert SVG to base64 PNG
                            const canvas = document.createElement('canvas');
                            canvas.width = 100;
                            canvas.height = 100;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, 100, 100);
                            const dataUrl = canvas.toDataURL('image/png');
                            resolve(dataUrl);
                        } catch (error) {
                            reject(error);
                        }
                    };
                    img.onerror = () => reject(new Error('Logo not found'));
                    img.src = logoPath;
                });
            };

            // Try to load and add logo
            try {
                const logoData = await loadLogoImage();
                doc.addImage(logoData, 'PNG', logoX, margin, logoSize, logoSize);
            } catch (logoError) {
                console.warn('Logo not loaded, using text fallback', logoError);
                // Fallback: Add text logo
                doc.setFontSize(10);
                doc.setTextColor(230, 57, 70);
                doc.setFont(undefined, 'bold');
                doc.text('NINJA', logoX + 2, margin + 8);
                doc.text('MEDIA', logoX + 2, margin + 13);
                doc.setDrawColor(230, 57, 70);
                doc.rect(logoX, margin, logoSize, 18);
            }

            // Title
            doc.setFontSize(18);
            doc.setTextColor(41, 128, 185);
            doc.text('Asset Details Report', margin, yPosition);
            yPosition += 10;

            // Company Name
            doc.setFontSize(11);
            doc.setTextColor(100, 100, 100);
            doc.text('Ninja Media Inventory Management System', margin, yPosition);
            yPosition += 8;

            // Divider line
            doc.setDrawColor(41, 128, 185);
            doc.line(margin, yPosition, pageWidth - margin, yPosition);
            yPosition += 10;

            // Asset Details Section
            doc.setFontSize(12);
            doc.setTextColor(0, 0, 0);
            doc.setFont(undefined, 'bold');
            doc.text('Asset Details', margin, yPosition);
            yPosition += 8;

            doc.setFontSize(10);
            doc.setFont(undefined, 'normal');

            // Left column details
            const leftColumnDetails = [
                ['Asset Type:', selectedAsset.assets_type || '-'],
                ['Asset Code:', selectedAsset.assets_code || '-'],
                ['Asset Name:', selectedAsset.assets_name || '-'],
                [
                    'Department:',
                    String(selectedAsset.departmentInfo?.name || '-')
                ],
                ['Model:', selectedAsset.model || '-'],

            ];
            // ✅ If asset type is SIM → add extra rows
            if (selectedAsset.assets_type === 'SIM') {
                leftColumnDetails.push(
                    ['Mobile Number:', selectedAsset.mobile_number || '-'],
                    ['SIM Name:', selectedAsset.sim_name || '-']
                );
            }

            // Right column details
            const rightColumnDetails = [
                ['Brand:', selectedAsset.brand || '-'],
                ['Status:', selectedAsset.status || '-'],
                [
                    'Assigned To:',
                    String(selectedAsset.assignedUser?.name || '-')
                ],
                ['Assigned By:', selectedAsset.assigned_by || '-'],
                ['Location:', selectedAsset.location || '-'],
            ];

            const startY = yPosition;

            // Draw left column
            leftColumnDetails.forEach(([label, value], index) => {
                const y = startY + (index * 7);
                doc.setFont(undefined, 'bold');
                doc.text(label, margin, y);
                doc.setFont(undefined, 'normal');
                doc.text(value, margin + 35, y, { maxWidth: colWidth - 35 });
            });

            // Draw right column
            const rightColX = margin + colWidth + margin;
            rightColumnDetails.forEach(([label, value], index) => {
                const y = startY + (index * 7);
                doc.setFont(undefined, 'bold');
                doc.text(label, rightColX, y);
                doc.setFont(undefined, 'normal');
                doc.text(value, rightColX + 35, y, { maxWidth: colWidth - 35 });
            });

            yPosition = startY + (Math.max(leftColumnDetails.length, rightColumnDetails.length) * 7) + 5;

            // Location Details Section

            // Purchasing Details Section
            doc.setFont(undefined, 'bold');
            doc.setFontSize(12);
            doc.text('Purchasing Details', margin, yPosition);
            yPosition += 8;

            doc.setFontSize(10);
            doc.setFont(undefined, 'normal');

            const purchasingLeft = [
                ['Purchase Date:', formatDate(selectedAsset.purchase_date)?.split('T')[0] || '-'],
                ['Purchase Cost:', `₹${selectedAsset.purchase_cost || '-'}`],
                ['Vendor & Suppliers:', selectedAsset.vendor_supplier || '-'],
            ];

            const purchasingRight = [
                ['Assets Have a Warranty ?', String(selectedAsset.warranty_details || '-')],
                ['Warranty Start Date:', formatDate(selectedAsset.warranty_start_date)],
                ['Warranty End Date:', formatDate(selectedAsset.warranty_end_date)],
                [
                    'Warranty Period',
                    String(selectedAsset.daysDifference ?? '-')
                ],
            ];

            const purchasingStartY = yPosition;

            // Draw left column
            purchasingLeft.forEach(([label, value], index) => {
                const y = purchasingStartY + (index * 7);
                doc.setFont(undefined, 'bold');
                doc.text(label, margin, y);
                doc.setFont(undefined, 'normal');
                doc.text(value, margin + 45, y, { maxWidth: colWidth - 45 });
            });

            // Draw right column
            purchasingRight.forEach(([label, value], index) => {
                const y = purchasingStartY + (index * 7);
                doc.setFont(undefined, 'bold');
                doc.text(label, rightColX, y);
                doc.setFont(undefined, 'normal');
                doc.text(value, rightColX + 45, y);
            });
            // 🔴 ADD THIS LINE (CRITICAL)
            yPosition = purchasingStartY +
                Math.max(purchasingLeft.length, purchasingRight.length) * 7 + 10;

            /* ---------------- ASSET DOCUMENT ---------------- */
            if (selectedAsset.assets_document) {

                const fileUrl = `${API_BASE}/${selectedAsset.assets_document}`;
                const fileName = getFileName(selectedAsset.assets_document);

                // Page break safety
                if (yPosition + 60 > pageHeight - 20) {
                    doc.addPage();
                    yPosition = margin;
                }

                // Section title
                doc.setFont(undefined, 'bold');
                doc.setFontSize(12);
                doc.text('Asset Document', margin, yPosition);
                yPosition += 8;

                // ✅ CASE 1: IMAGE FILE → SHOW IMAGE
                if (isImageFile(selectedAsset.assets_document)) {

                    const imgWidth = 50;
                    const imgHeight = 50;

                    doc.addImage(
                        fileUrl,
                        'PNG',            // jsPDF auto-detects for JPG/PNG
                        margin,
                        yPosition,
                        imgWidth,
                        imgHeight
                    );

                    yPosition += imgHeight + 10;

                }
                // ✅ CASE 2: NON-IMAGE FILE → SHOW LINK
                else {
                    doc.setFontSize(10);
                    doc.setFont(undefined, 'normal');
                    doc.setTextColor(41, 128, 185); // link blue

                    doc.textWithLink(
                        'View the asset document here',
                        margin,
                        yPosition,
                        { url: fileUrl }
                    );

                    doc.setTextColor(0, 0, 0);
                    yPosition += 10;
                }
            }

            // Footer
            doc.setFontSize(9);
            doc.setTextColor(150, 150, 150);
            doc.text(`Generated on: ${new Date().toLocaleString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`, margin, pageHeight - 10);

            // Save PDF
            doc.save(`Asset_${selectedAsset.assets_code}.pdf`);
        } catch (error) {
            console.error('Error generating PDF:', error);
            setSnackbar({ open: true, message: 'Failed to generate PDF', severity: 'error' });
        }
    };

    const formatDateForInput = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return '';
        return date.toISOString().split('T')[0];
    };

    const handleAssetsTypeChange = (e) => {
        setFormData({ ...formData, assets_type: e.target.value });
    };

    const handleEdit = (asset) => {
        setFiles(null); // Reset file input
        setOpenEditDialog(true);
        setSelectedAsset(asset);
        setFormData({
            id: asset.id,
            assets_type: asset.assets_type,
            department: asset.department,
            assets_code: asset.assets_code,
            assets_name: asset.assets_name,
            users: asset.users,
            mobile_number: asset.mobile_number,
            sim_name: asset.sim_name,
            model: asset.model,
            brand: asset.brand,
            location: asset.location,
            status: asset.status,
            assigned_by: asset.assigned_by,
            purchase_date: formatDateForInput(asset.purchase_date),
            purchase_cost: asset.purchase_cost,
            vendor_supplier: asset.vendor_supplier,
            warranty_details: asset.warranty_details,
            warranty_end_date: formatDateForInput(asset.warranty_end_date),
            warranty_start_date: formatDateForInput(asset.warranty_start_date),
            daysDifference: asset.daysDifference,
            assets_document: asset.assets_document // Keep existing document path
        });
        setHasWarranty(asset.warranty_details === 'Yes' ? 'yes' : 'no');
    };

    const handleUpdate = () => {
        if (!formData.assets_code || !formData.users) {
            setSnackbar({ open: true, message: 'Please fill required fields', severity: 'error' });
            return;
        }

        const data = new FormData();

        // append normal fields
        Object.entries(formData).forEach(([key, value]) => {
            if (key === 'assets_document') return; // Don't send existing path string
            if (value !== null && value !== undefined && value !== '') {
                data.append(key, value);
            }
        });

        // append file separately
        if (files) {
            data.append('assets_document', files);
        }

        dispatch(updateHOAssets({
            id: formData.id,
            assetsData: data
        }))
            .unwrap()
            .then(() => {
                setSnackbar({ open: true, message: 'Asset updated successfully', severity: 'success' });
                dispatch(fetchHoAssets());
                setOpenEditDialog(false);
                // setOpenViewDialog(true); // User code had this, but maybe better to just close
            })
            .catch((err) => {
                console.error(err);
                setSnackbar({ open: true, message: 'Update failed', severity: 'error' });
            });
    };

    const handleDelete = (asset) => {
        console.log("Delete asset:", asset);
        // Implement delete logic here
    };

    if (loading) {
        return (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Box m={2}>
                <Alert severity="error">{error}</Alert>
            </Box>
        );
    }

    return (
        <Box p={3} sx={{ backgroundColor: 'transparent' }}>
            <Paper elevation={3} sx={{ p: 1.5, mb: 1.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.3 }}>
                            <LocationIcon color="primary" />
                            Sales Person Assets Details
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            Manage and track organizational assets from Sales Person of Our Company
                        </Typography>
                    </Box>
                    <Box>
                        <Button
                            variant="contained"
                            color="primary"
                            startIcon={<AddIcon />}
                            onClick={() => navigate('/inventory/ho_assets', { state: { openAddDialog: true } })}
                        >
                            Add Assets
                        </Button>
                    </Box>
                </Box>
            </Paper>

            <TableContainer 
                component={Paper} 
                className="mesh-surface"
                sx={{ 
                    mt: 3, 
                    borderRadius: '4px', 
                    border: '1px solid rgba(255, 255, 255, 0.4)',
                    backgroundColor: 'transparent'
                }}
            >           <Table>
                    <TableHead sx={{
    background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
    '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
}}>
    <TableRow>
                            <TableCell>Asset Type</TableCell>
                            <TableCell>Asset Code</TableCell>
                            <TableCell>Asset Name</TableCell>
                            <TableCell>Department</TableCell>
                            <TableCell>Brand</TableCell>
                            <TableCell>Model</TableCell>
                            <TableCell>Status</TableCell>
                            <TableCell align="center">Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {salesAssets.length > 0 ? (
                            salesAssets.map((asset) => (
                                <TableRow key={asset.id || asset._id} hover>
                                    <TableCell>{asset.assets_type}</TableCell>
                                    <TableCell>{asset.assets_code}</TableCell>
                                    <TableCell>{asset.assets_name}</TableCell>
                                    <TableCell>{asset.departmentInfo?.name}</TableCell>
                                    <TableCell>{asset.brand}</TableCell>
                                    <TableCell>{asset.model}</TableCell>
                                    <TableCell>
                                        <Typography
                                            variant="body2"
                                            sx={{
                                                color: asset.status === 'Active' ? 'green' : 'text.secondary',
                                                fontWeight: 'bold'
                                            }}
                                        >
                                            {asset.status}
                                        </Typography>
                                    </TableCell>
                                    <TableCell align="center">
                                        <IconButton
                                            color="primary"
                                            onClick={() => handleView(asset)}
                                            title="View"
                                        >
                                            <VisibilityIcon />
                                        </IconButton>
                                        <IconButton
                                            color="secondary"
                                            onClick={() => handleEdit(asset)}
                                            title="Edit"
                                        >
                                            <EditIcon />
                                        </IconButton>
                                        <IconButton
                                            color="error"
                                            onClick={() => handleDelete(asset)}
                                            title="Delete"
                                        >
                                            <DeleteIcon />
                                        </IconButton>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={7} align="center">
                                    <Typography variant="body1" py={3}>
                                        No assets found for Sales department
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>

            {/* View Dialog */}
            <Dialog
                open={openViewDialog}
                onClose={() => setOpenViewDialog(false)}
                maxWidth="md"
                fullWidth
            >
                {selectedAsset && (
                    <>
                        <DialogTitle>View Asset Details</DialogTitle>
                        <DialogContent dividers>
                            <Typography variant="h6" fontWeight={600} sx={{ mb: 2 }}>
                                Asset Details
                            </Typography>
                            <Grid container spacing={1}>
                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Asset Type</Typography>
                                    <Typography>{selectedAsset.assets_type}</Typography>
                                </Grid>
                                {selectedAsset.assets_type === "SIM" && (
                                    <>
                                        <Grid item xs={6}>
                                            <Typography variant="subtitle2" color="textSecondary">Mobile Number</Typography>
                                            <Typography>{selectedAsset.mobile_number}</Typography>
                                        </Grid>
                                        <Grid item xs={6}>
                                            <Typography variant="subtitle2" color="textSecondary">SIM name</Typography>
                                            <Typography>{selectedAsset.sim_name}</Typography>
                                        </Grid>
                                    </>
                                )}
                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Asset Code</Typography>
                                    <Typography>{selectedAsset.assets_code}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Asset Name</Typography>
                                    <Typography>{selectedAsset.assets_name}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">
                                        Asset Document
                                    </Typography>
                                    <Typography>
                                        {selectedAsset.assets_document ? (
                                            <a href={`${API_BASE}/${selectedAsset.assets_document}`} target="_blank" rel="noopener noreferrer">
                                                View
                                            </a>
                                        ) : (
                                            'N/A'
                                        )}
                                    </Typography>
                                </Grid>
                                {selectedAsset.assets_type !== "SIM" && (
                                    <>
                                        <Grid item xs={6}>
                                            <Typography variant="subtitle2" color="textSecondary">Model</Typography>
                                            <Typography>{selectedAsset.model}</Typography>
                                        </Grid>
                                        <Grid item xs={6}>
                                            <Typography variant="subtitle2" color="textSecondary">Brand</Typography>
                                            <Typography>{selectedAsset.brand}</Typography>
                                        </Grid>
                                    </>
                                )}

                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Status</Typography>
                                    <Typography>{selectedAsset.status}</Typography>
                                </Grid>

                                <Grid item xs={12} sx={{ mt: 2 }}>
                                    <Typography variant="h6" fontWeight={600} sx={{ mb: 1 }}>Users Details</Typography>
                                </Grid>

                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Assigned To</Typography>
                                    <Typography> {selectedAsset.assignedUser?.name}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Department</Typography>
                                    <Typography>{selectedAsset.departmentInfo?.name}</Typography>
                                </Grid>

                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Assigned By</Typography>
                                    <Typography>{selectedAsset.assigned_by}</Typography>
                                </Grid>

                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Locations</Typography>
                                    <Typography>{selectedAsset.location}</Typography>
                                </Grid>

                                <Grid item xs={12} sx={{ mt: 2 }}>
                                    <Typography variant="h6" fontWeight={600} sx={{ mb: 1 }}>Purchasing Details</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Purchase Date</Typography>
                                    <Typography>{selectedAsset.purchase_date ? new Date(selectedAsset.purchase_date).toLocaleDateString('en-GB') : ''}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Purchase Cost</Typography>
                                    <Typography>{selectedAsset.purchase_cost}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Vendor & Suppliers</Typography>
                                    <Typography>{selectedAsset.vendor_supplier}</Typography>
                                </Grid>
                                <Grid item xs={6}>
                                    <Typography variant="subtitle2" color="textSecondary">Assets Have a Warranty ?</Typography>
                                    <Typography>{selectedAsset.warranty_details}</Typography>
                                </Grid>
                                {selectedAsset.warranty_details === "Yes" && (
                                    <>
                                        <Grid item xs={6}>
                                            <Typography variant="subtitle2" color="textSecondary">Warranty Start Date</Typography>
                                            <Typography>{selectedAsset.warranty_start_date ? new Date(selectedAsset.warranty_start_date).toLocaleDateString('en-GB') : 'NULL'}</Typography>
                                        </Grid>
                                        <Grid item xs={6}>
                                            <Typography variant="subtitle2" color="textSecondary">Warranty End Date</Typography>
                                            <Typography>{selectedAsset.warranty_end_date ? new Date(selectedAsset.warranty_end_date).toLocaleDateString('en-GB') : 'NULL'}</Typography>
                                        </Grid>
                                        <Grid item xs={6}>
                                            <Typography variant="subtitle2" color="textSecondary">Warranty Periods</Typography>
                                            <Typography>{selectedAsset.daysDifference}</Typography>
                                        </Grid>
                                    </>
                                )}
                            </Grid>
                        </DialogContent>
                        <DialogActions>
                            <Button
                                startIcon={<DownloadIcon />}
                                onClick={downloadAssetPDF}
                                variant="contained"
                                color="success"
                            >
                                Download PDF
                            </Button>
                            <Button
                                onClick={() => window.print()}
                                variant="contained"
                                color="primary"
                            >
                                Print
                            </Button>
                            <Button
                                onClick={() => setOpenViewDialog(false)}
                                variant="outlined"
                                color="secondary"
                            >
                                Close
                            </Button>
                        </DialogActions>
                    </>
                )}
            </Dialog>
            {/* Edit Assets Dialog */}
            <Dialog
                open={openEditDialog}
                onClose={() => setOpenEditDialog(false)}
                fullWidth
                maxWidth="lg"
            >{selectedAsset && (
                <>
                    <DialogTitle>
                        Edit {selectedAsset.assets_code}Assets
                    </DialogTitle>
                    <DialogContent>
                        <Grid container spacing={3}>
                            {/* LEFT : Purchase & Warranty */}
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
                                    Asset & Location Details
                                </Typography>

                                <Grid container spacing={2}>
                                    {/* Asset Basic Info */}
                                    <Grid item xs={6}>
                                        <FormControl fullWidth>
                                            <InputLabel>Asset Type</InputLabel>
                                            <Select
                                                value={formData.assets_type ?? ""}
                                                label="Asset Type"
                                                onChange={handleAssetsTypeChange}
                                                MenuProps={selectMenuProps}
                                                onOpen={handleSelectOpen}
                                            >
                                                {/* ✅ EMPTY OPTION */}
                                                <MenuItem value="">
                                                    <em>Select Asset Type</em>
                                                </MenuItem>
                                                {uniqueAssetTypes.map((type) => (

                                                    <MenuItem key={type} value={type}>
                                                        {type}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    {formData.assets_type === 'SIM' && (
                                        <>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Mobile Number"
                                                    placeholder="Enter Mobile Number"
                                                    value={formData.mobile_number || ''}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, mobile_number: e.target.value })
                                                    }
                                                    inputProps={{ maxLength: 10 }}
                                                />
                                            </Grid>

                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="SIM Name"
                                                    placeholder="e.g. Airtel / Jio / VI"
                                                    value={formData.sim_name || ''}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, sim_name: e.target.value })
                                                    }
                                                />
                                            </Grid>
                                        </>
                                    )}

                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Asset Name"
                                            value={formData.assets_name}
                                            onChange={(e) => setFormData({ ...formData, assets_type: e.target.value })}
                                            placeholder="e.g., Laptop, Desktop, Tablet"
                                        />
                                    </Grid>

                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Asset Code"
                                            value={formData.assets_code}
                                            onChange={(e) => setFormData({ ...formData, assets_code: e.target.value })}
                                        />
                                    </Grid>
                                    {formData.assets_type !== 'SIM' && (
                                        <>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Model"
                                                    value={formData.model}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, model: e.target.value })
                                                    }
                                                    placeholder="e.g., Dell Latitude, HP ProBook"
                                                    style={{ marginLeft: "6%" }}
                                                />
                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Brand"
                                                    value={formData.brand}
                                                    onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                                                />
                                            </Grid>
                                        </>
                                    )}

                                    <Grid item xs={6}>
                                        <FormControl fullWidth>
                                            <InputLabel>Assigned To</InputLabel>
                                            <Select
                                                value={formData.users ?? ""}
                                                label="Assigned To"
                                                MenuProps={selectMenuProps}
                                                onOpen={handleSelectOpen}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, users: e.target.value })
                                                }
                                            >
                                                <MenuItem value="">
                                                    <em>Select Users</em>
                                                </MenuItem>
                                                {assetUsers.map((user) => (
                                                    <MenuItem key={user.id} value={user.id}>
                                                        {user.name}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <FormControl fullWidth>
                                            <InputLabel>Department</InputLabel>
                                            <Select
                                                value={formData.department || ''}
                                                label="Department"
                                                MenuProps={selectMenuProps}
                                                onOpen={handleSelectOpen}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, department: e.target.value })
                                                }
                                            >
                                                <MenuItem value="">
                                                    <em>Select Department</em>
                                                </MenuItem>
                                                {allDepartments.map((dept) => (
                                                    <MenuItem key={dept.id} value={dept.id}>
                                                        {dept.name}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Location"
                                            value={formData.location}
                                            onChange={(e) =>
                                                setFormData({ ...formData, location: e.target.value })
                                            }
                                            style={{ marginLeft: "6%" }}
                                        />
                                    </Grid>

                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            type="file"
                                            label="Assets Document"
                                            InputLabelProps={{ shrink: true }}
                                            onChange={(e) => setFiles(e.target.files[0])}
                                        />

                                        {formData.assets_document === null && (
                                            <Typography variant="caption">
                                                Existing file will be kept
                                            </Typography>
                                        )}
                                    </Grid>
                                    <Grid item xs={6}>
                                        <FormControl fullWidth>
                                            <InputLabel>Status</InputLabel>
                                            <Select
                                                value={formData.status}
                                                label="Status"
                                                MenuProps={selectMenuProps}
                                                onOpen={handleSelectOpen}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, status: e.target.value })
                                                }
                                                required
                                            >
                                                <MenuItem value="Available">Available</MenuItem>
                                                <MenuItem value="Assigned">Assigned</MenuItem>
                                                <MenuItem value="In Repair">In Repair</MenuItem>
                                                <MenuItem value="Damaged">Damaged</MenuItem>
                                                <MenuItem value="Retired">Retired</MenuItem>
                                            </Select>
                                        </FormControl>
                                    </Grid>

                                    {/* Assignment */}

                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Assigned By"
                                            value={formData.assigned_by}
                                            onChange={(e) => setFormData({ ...formData, assigned_by: e.target.value })}
                                        />
                                    </Grid>

                                </Grid>
                            </Grid>
                            {/* RIGHT : Asset Basic Info + Location */}

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
                                    Purchase & Warranty
                                </Typography>

                                <Grid container spacing={2}>
                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            type="date"
                                            label="Purchase Date"
                                            InputLabelProps={{ shrink: true }}
                                            value={formData.purchase_date}
                                            onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                                        />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Purchase Cost"
                                            value={formData.purchase_cost}
                                            onChange={(e) => setFormData({ ...formData, purchase_cost: e.target.value })}
                                        />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Vendor/Supplier"
                                            value={formData.vendor_supplier}
                                            onChange={(e) => setFormData({ ...formData, vendor_supplier: e.target.value })}
                                        />
                                    </Grid>

                                    {/* Warranty Option */}
                                    <Grid item xs={12}>
                                        <FormControl>
                                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
                                                Warranty
                                            </Typography>
                                            <RadioGroup
                                                row
                                                value={hasWarranty}
                                                onChange={(e) => {
                                                    setHasWarranty(e.target.value);
                                                    // Clear warranty dates if "No" is selected
                                                    if (e.target.value === 'no') {
                                                        setFormData({
                                                            ...formData,
                                                            warranty_start_date: '',
                                                            warranty_end_date: ''
                                                        });
                                                    }
                                                }}
                                            >
                                                <FormControlLabel value="yes" control={<Radio />} label="Yes" />
                                                <FormControlLabel value="no" control={<Radio />} label="No" />
                                            </RadioGroup>
                                        </FormControl>
                                    </Grid>

                                    {/* Warranty Dates - Only show if warranty is Yes */}
                                    {hasWarranty === 'yes' && (
                                        <>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    type="date"
                                                    label="Warranty Start Date"
                                                    InputLabelProps={{ shrink: true }}
                                                    value={formData.warranty_start_date}
                                                    onChange={(e) => setFormData({ ...formData, warranty_start_date: e.target.value })}
                                                />
                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    type="date"
                                                    label="Warranty End Date"
                                                    InputLabelProps={{ shrink: true }}
                                                    value={formData.warranty_end_date}
                                                    onChange={(e) => setFormData({ ...formData, warranty_end_date: e.target.value })}
                                                />
                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Days Different"
                                                    value={formData.daysDifference}
                                                    onChange={(e) => setFormData({ ...formData, daysDifference: e.target.value })}
                                                />
                                            </Grid>
                                        </>
                                    )}
                                </Grid>
                            </Grid>
                        </Grid>

                    </DialogContent>
                    <DialogActions>
                        <Button
                            onClick={() => handleUpdate()}
                            variant="contained"
                            color="primary"
                        >Update</Button>
                        <Button
                            onClick={() => setOpenEditDialog(false)}
                            variant="outlined"
                            color="secondary"
                        >Cancel</Button>
                    </DialogActions>
                </>
            )}


            </Dialog>

            {/* Edit Assets Dialog */}
            <Dialog
                open={openEditDialog}
                onClose={() => setOpenEditDialog(false)}
                fullWidth
                maxWidth="lg"
            >{selectedAsset && (
                <>
                    <DialogTitle>
                        Edit {selectedAsset.assets_code} Assets
                    </DialogTitle>
                    <DialogContent>
                        <Grid container spacing={3} sx={{ mt: 1 }}>
                            {/* LEFT : Purchase & Warranty */}
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
                                    Asset & Location Details
                                </Typography>

                                <Grid container spacing={2}>
                                    {/* Asset Basic Info */}
                                    <Grid item xs={6}>
                                        <FormControl fullWidth>
                                            <InputLabel>Asset Type</InputLabel>
                                            <Select
                                                value={formData.assets_type ?? ""}
                                                label="Asset Type"
                                                onChange={handleAssetsTypeChange}
                                                MenuProps={selectMenuProps}
                                                onOpen={handleSelectOpen}
                                            >
                                                {/* ✅ EMPTY OPTION */}
                                                <MenuItem value="">
                                                    <em>Select Asset Type</em>
                                                </MenuItem>
                                                {uniqueAssetTypes.map((type) => (

                                                    <MenuItem key={type} value={type}>
                                                        {type}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    {formData.assets_type === 'SIM' && (
                                        <>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Mobile Number"
                                                    placeholder="Enter Mobile Number"
                                                    value={formData.mobile_number || ''}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, mobile_number: e.target.value })
                                                    }
                                                    inputProps={{ maxLength: 10 }}
                                                />
                                            </Grid>

                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="SIM Name"
                                                    placeholder="e.g. Airtel / Jio / VI"
                                                    value={formData.sim_name || ''}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, sim_name: e.target.value })
                                                    }
                                                />
                                            </Grid>
                                        </>
                                    )}

                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Asset Name"
                                            value={formData.assets_name}
                                            onChange={(e) => setFormData({ ...formData, assets_name: e.target.value })}
                                            placeholder="e.g., Laptop, Desktop, Tablet"
                                        />
                                    </Grid>

                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Asset Code"
                                            value={formData.assets_code}
                                            onChange={(e) => setFormData({ ...formData, assets_code: e.target.value })}
                                        />
                                    </Grid>
                                    {formData.assets_type !== 'SIM' && (
                                        <>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Model"
                                                    value={formData.model}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, model: e.target.value })
                                                    }
                                                    placeholder="e.g., Dell Latitude, HP ProBook"
                                                />
                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Brand"
                                                    value={formData.brand}
                                                    onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                                                />
                                            </Grid>
                                        </>
                                    )}

                                    <Grid item xs={6}>
                                        <FormControl fullWidth>
                                            <InputLabel>Assigned To</InputLabel>
                                            <Select
                                                value={formData.users ?? ""}
                                                label="Assigned To"
                                                MenuProps={selectMenuProps}
                                                onOpen={handleSelectOpen}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, users: e.target.value })
                                                }
                                            >
                                                <MenuItem value="">
                                                    <em>Select Users</em>
                                                </MenuItem>
                                                {assetUsers.map((user) => (
                                                    <MenuItem key={user.id} value={user.id}>
                                                        {user.name}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <FormControl fullWidth>
                                            <InputLabel>Department</InputLabel>
                                            <Select
                                                value={formData.department || ''}
                                                label="Department"
                                                MenuProps={selectMenuProps}
                                                onOpen={handleSelectOpen}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, department: e.target.value })
                                                }
                                            >
                                                <MenuItem value="">
                                                    <em>Select Department</em>
                                                </MenuItem>
                                                {allDepartments.map((dept) => (
                                                    <MenuItem key={dept.id} value={dept.id}>
                                                        {dept.name}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Location"
                                            value={formData.location}
                                            onChange={(e) =>
                                                setFormData({ ...formData, location: e.target.value })
                                            }
                                        />
                                    </Grid>

                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            type="file"
                                            label="Assets Document"
                                            InputLabelProps={{ shrink: true }}
                                            onChange={(e) => setFiles(e.target.files[0])}
                                        />

                                        {formData.assets_document && (
                                            <Typography variant="caption">
                                                Existing file will be kept
                                            </Typography>
                                        )}
                                    </Grid>
                                    <Grid item xs={6}>
                                        <FormControl fullWidth>
                                            <InputLabel>Status</InputLabel>
                                            <Select
                                                value={formData.status}
                                                label="Status"
                                                MenuProps={selectMenuProps}
                                                onOpen={handleSelectOpen}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, status: e.target.value })
                                                }
                                                required
                                            >
                                                <MenuItem value="Available">Available</MenuItem>
                                                <MenuItem value="Assigned">Assigned</MenuItem>
                                                <MenuItem value="In Repair">In Repair</MenuItem>
                                                <MenuItem value="Damaged">Damaged</MenuItem>
                                                <MenuItem value="Retired">Retired</MenuItem>
                                            </Select>
                                        </FormControl>
                                    </Grid>

                                    {/* Assignment */}

                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Assigned By"
                                            value={formData.assigned_by}
                                            onChange={(e) => setFormData({ ...formData, assigned_by: e.target.value })}
                                        />
                                    </Grid>

                                </Grid>
                            </Grid>
                            {/* RIGHT : Asset Basic Info + Location */}

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
                                    Purchase & Warranty
                                </Typography>

                                <Grid container spacing={2}>
                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            type="date"
                                            label="Purchase Date"
                                            InputLabelProps={{ shrink: true }}
                                            value={formData.purchase_date}
                                            onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                                        />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Purchase Cost"
                                            value={formData.purchase_cost}
                                            onChange={(e) => setFormData({ ...formData, purchase_cost: e.target.value })}
                                        />
                                    </Grid>
                                    <Grid item xs={6}>
                                        <TextField
                                            fullWidth
                                            label="Vendor/Supplier"
                                            value={formData.vendor_supplier}
                                            onChange={(e) => setFormData({ ...formData, vendor_supplier: e.target.value })}
                                        />
                                    </Grid>

                                    {/* Warranty Option */}
                                    <Grid item xs={6}>
                                        <FormControl>
                                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
                                                Warranty
                                            </Typography>
                                            <RadioGroup
                                                row
                                                value={hasWarranty}
                                                onChange={(e) => {
                                                    setHasWarranty(e.target.value);
                                                    setFormData({
                                                        ...formData,
                                                        warranty_details: e.target.value === 'yes' ? 'Yes' : 'No',
                                                        warranty_start_date: e.target.value === 'no' ? '' : formData.warranty_start_date,
                                                        warranty_end_date: e.target.value === 'no' ? '' : formData.warranty_end_date
                                                    });
                                                }}
                                            >
                                                <FormControlLabel value="yes" control={<Radio />} label="Yes" />
                                                <FormControlLabel value="no" control={<Radio />} label="No" />
                                            </RadioGroup>
                                        </FormControl>
                                    </Grid>

                                    {/* Warranty Dates - Only show if warranty is Yes */}
                                    {hasWarranty === 'yes' && (
                                        <>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    type="date"
                                                    label="Warranty Start Date"
                                                    InputLabelProps={{ shrink: true }}
                                                    value={formData.warranty_start_date || ''}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, warranty_start_date: e.target.value })
                                                    }
                                                />

                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    type="date"
                                                    label="Warranty End Date"
                                                    InputLabelProps={{ shrink: true }}
                                                    value={formData.warranty_end_date || ''}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, warranty_end_date: e.target.value })
                                                    }
                                                />

                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Days Different"
                                                    value={formData.daysDifference}
                                                    onChange={(e) => setFormData({ ...formData, daysDifference: e.target.value })}
                                                />
                                            </Grid>

                                            {/* Preview Image */}
                                            <Grid item xs={12}>
                                                <Typography variant="subtitle2" sx={{ mb: 1 }}>Document Preview:</Typography>
                                                {files ? (
                                                    <Box sx={{ mt: 1, border: '1px dashed grey', p: 1, borderRadius: 1, textAlign: 'center' }}>
                                                        <Typography variant="caption">New File Selected:</Typography>
                                                        <img
                                                            src={URL.createObjectURL(files)}
                                                            alt="New Upload"
                                                            style={{ maxWidth: '100%', maxHeight: '200px', display: 'block', margin: '10px auto' }}
                                                        />
                                                    </Box>
                                                ) : formData.assets_document ? (
                                                    <Box sx={{ mt: 1, border: '1px solid #eee', p: 1, borderRadius: 1, textAlign: 'center' }}>
                                                        <Typography variant="caption">Current Document:</Typography>
                                                        {isImageFile(formData.assets_document) ? (
                                                            <img
                                                                src={`${API_BASE}/${formData.assets_document}`}
                                                                alt="Current Asset"
                                                                style={{ maxWidth: '100%', maxHeight: '100px', display: 'block', margin: '10px auto' }}
                                                            />
                                                        ) : (
                                                            <Typography sx={{ mt: 1 }}>
                                                                <a href={`${API_BASE}/${formData.assets_document}`} target="_blank" rel="noopener noreferrer">
                                                                    View Document
                                                                </a>
                                                            </Typography>
                                                        )}
                                                    </Box>
                                                ) : (
                                                    <Typography variant="caption" color="textSecondary">No document attached.</Typography>
                                                )}
                                            </Grid>
                                        </>
                                    )}
                                </Grid>
                            </Grid>
                        </Grid>

                    </DialogContent>
                    <DialogActions>
                        <Button
                            onClick={() => handleUpdate()}
                            variant="contained"
                            color="primary"
                        >Update</Button>
                        <Button
                            onClick={() => setOpenEditDialog(false)}
                            variant="outlined"
                            color="secondary"
                        >Cancel</Button>
                    </DialogActions>
                </>
            )}
            </Dialog>
        </Box>
    );
};

export default SalesAssetsDetails;
