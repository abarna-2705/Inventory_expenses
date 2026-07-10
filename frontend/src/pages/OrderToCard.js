import {
    Box,
    Typography,
    Paper,
    Divider,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Grid,
    Snackbar,
    Alert,
    Button,
    useMediaQuery
} from "@mui/material";
import { useEffect, useState } from "react";
import EditOutlinedIcon from "@mui/icons-material/Edit";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import { useNavigate } from "react-router-dom";

import api from "../services/api"; // your axios instance

const OrderToCard = ({ onBusinessSelect, initialId, approvedSupplierName }) => {
    const [suppliers, setSuppliers] = useState([]);
    const [selectedSupplierId, setSelectedSupplierId] = useState("");
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [supplierState, setSupplierState] = useState("");
    const isIphoneCompact = useMediaQuery('(max-width:301px)');
    // NEW STATES for Add/Edit Supplier Dialog
    const [openAddDialog, setOpenAddDialog] = useState(false);
    const [dialogMode, setDialogMode] = useState("ADD"); // "ADD" or "EDIT"
    const [newSupplier, setNewSupplier] = useState({
        id: null,
        name: "",
        ownerName: "",
        category: "",
        email: "",
        phone: "",
        address: "",
        city: ""
    });
    const [dialogError, setDialogError] = useState(null);
    const [dialogLoading, setDialogLoading] = useState(false);

    const [categories, setCategories] = useState([]);
    const [openDropdown, setOpenDropdown] = useState(false);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!event.target.closest('.custom-dropdown')) {
                setOpenDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const dropdownPanelStyle = "absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-[8px] flex flex-col shadow-2xl z-[100] overflow-hidden";
    const dropdownTriggerStyle = "w-full flex items-center justify-between px-3.5 py-3.5 border border-[#c4c4c4] hover:border-gray-800 rounded-[4px] bg-transparent text-gray-900 focus:outline-none focus:border-[#1976d2] focus:ring-1 focus:ring-[#1976d2] transition-all duration-100 h-[56px] shadow-sm";
    const dropdownItemStyle = "w-full text-left px-4 py-2.5 text-sm transition-all duration-75 hover:bg-orange-600 hover:text-white text-gray-700 font-medium";


    // Fetch suppliers once on mount
    const fetchSuppliers = async () => {
        try {
            const res = await api.get("/suppliers?isPoSupplier=all&limit=1000");
            if (res.data && res.data.success) {
                setSuppliers(res.data.data.suppliers || []);
            } else {
                setSuppliers([]);
            }
        } catch (error) {
            console.error("Failed to fetch suppliers:", error);
            setSuppliers([]);
        }
    };

    const fetchCategories = async () => {
        try {
            const res = await api.get("/suppliers/supplier-category");
            if (res.data && res.data.success) {
                setCategories(res.data.data.supplierCategories || []);
            } else {
                setCategories([]);
            }
        } catch (error) {
            console.error("Failed to fetch supplier categories:", error);
            setCategories([]);
        }
    };

    useEffect(() => {
        fetchSuppliers();
        fetchCategories();
    }, []);

    const filteredSuppliers = !approvedSupplierName ? [] : suppliers.filter(s => {
        const dbName = (s.name || "").trim().toLowerCase();
        const filterName = (approvedSupplierName || "").trim().toLowerCase();
        return dbName === filterName;
    });

    // Handle initialId updates from parent and auto-selection logic
    useEffect(() => {
        // Option 1: Parent explicitly passed an ID (editing existing PO)
        if (suppliers.length > 0 && initialId) {
            const target = suppliers.find(s => s.id === Number(initialId));
            if (target && target.id !== selectedSupplierId) {
                setSelectedSupplierId(target.id);
                setSelectedSupplier(target);
                setSupplierState(target.state || "");
                // No need to call onBusinessSelect here as it's from parent
            }
        } 
        // Option 2: No parent ID, but we have a filtered list (New PO / PR change)
        else if (suppliers.length > 0 && !initialId) {
            // Case A: No PR selected yet -> Reset state
            if (!approvedSupplierName) {
                setSelectedSupplierId("");
                setSelectedSupplier(null);
                setSupplierState("");
                if (onBusinessSelect) onBusinessSelect(null);
                return;
            }

            // Case B: PR selected -> Check if current selection matches
            const dbName = (selectedSupplier?.name || "").trim().toLowerCase();
            const filterName = (approvedSupplierName || "").trim().toLowerCase();
            const isCurrentValid = selectedSupplier && dbName === filterName;

            if (!isCurrentValid) {
                if (filteredSuppliers.length > 0) {
                    // Automatically pick the first matching supplier
                    const first = filteredSuppliers[0];
                    setSelectedSupplierId(first.id);
                    setSelectedSupplier(first);
                    setSupplierState(first.state || "");
                    if (onBusinessSelect) onBusinessSelect(first);
                } else {
                    // Filter narrowed to nothing, clear selection so warning shows
                    setSelectedSupplierId("");
                    setSelectedSupplier(null);
                    setSupplierState("");
                    if (onBusinessSelect) onBusinessSelect(null);
                }
            }
        }
    }, [initialId, suppliers, filteredSuppliers, approvedSupplierName, onBusinessSelect]); // Removed selectedSupplierId to avoid loops, using selectedSupplier instead

    // Handle selection change
    const handleSelectChange = (event) => {
        const id = event.target.value;
        setSelectedSupplierId(id);
        const supplier = suppliers.find((s) => s.id === id);
        setSelectedSupplier(supplier);
        setSupplierState(supplier?.state || "");

        // 🔥 Send selected supplier to parent
        if (onBusinessSelect) {
            onBusinessSelect(supplier);
        }
    };

    const handleAddVendor = () => {
        setDialogMode("ADD");
        setNewSupplier({
            id: null,
            name: approvedSupplierName || "",
            ownerName: "",
            category: "",
            email: "",
            phone: "",
            address: "",
            city: ""
        });
        setOpenAddDialog(true);
    };

    const handleEditVendor = () => {
        if (!selectedSupplier) return;
        setDialogMode("EDIT");
        setNewSupplier({
            id: selectedSupplier.id,
            name: selectedSupplier.name || "",
            ownerName: selectedSupplier.ownerName || "",
            category: selectedSupplier.category || "",
            email: selectedSupplier.email || "",
            phone: selectedSupplier.phone || "",
            address: selectedSupplier.address || "",
            city: selectedSupplier.city || ""
        });
        setOpenAddDialog(true);
    };

    const handleCreateOrUpdateSupplier = async () => {
        if (!newSupplier.name || !newSupplier.ownerName || !newSupplier.category) {
            setDialogError("Company Name, Owner Name, and Category are mandatory.");
            return;
        }

        setDialogLoading(true);
        setDialogError(null);

        try {
            const payload = {
                ...newSupplier,
                isActive: true,
                isPoSupplier: true
            };

            let res;
            if (dialogMode === "ADD") {
                res = await api.post("/suppliers", payload);
            } else {
                res = await api.put(`/suppliers/${newSupplier.id}`, payload);
            }
            
            if (res.data && res.data.success) {
                const savedSupplier = res.data.data.supplier;
                await fetchSuppliers(); // Refresh list
                
                // Select newly created/updated supplier
                setSelectedSupplierId(savedSupplier.id);
                setSelectedSupplier(savedSupplier);
                setSupplierState(savedSupplier.state || "");
                if (onBusinessSelect) onBusinessSelect(savedSupplier);

                setOpenAddDialog(false);
            } else {
                setDialogError(res.data?.message || `Failed to ${dialogMode.toLowerCase()} supplier`);
            }
        } catch (error) {
            console.error(`${dialogMode} supplier error:`, error);
            setDialogError(error.response?.data?.message || `Failed to ${dialogMode.toLowerCase()} supplier`);
        } finally {
            setDialogLoading(false);
        }
    };

    return (
        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
            {/* Header */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                <Typography variant="h6">Order To</Typography>
                <Typography variant="body2" color="text.secondary">
                    Vendor&apos;s Details
                </Typography>
            </Box>

            <Divider sx={{ mb: 3 }} />

            {approvedSupplierName && filteredSuppliers.length === 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Your PR quote Supplier ({approvedSupplierName}) is not here.. please create the vendor's in OrderTo
                </Alert>
            )}

            {/* Empty State */}
            <Box
                sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 1
                }}
            >
                <Typography fontWeight={600}>Business details</Typography>
                <Box>
                    {selectedSupplier && (
                        <IconButton size="small" color="primary" onClick={handleEditVendor}>
                            <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                    )}
                    <IconButton size="small" color="primary" onClick={handleAddVendor}>
                        <AddOutlinedIcon fontSize="small" />
                    </IconButton>
                </Box>
            </Box>


            <Box sx={{ position: 'relative', mb: 2 }} className="custom-dropdown">
                <Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
                    Supplier
                </Typography>
                <button
                    type="button"
                    onClick={() => setOpenDropdown(!openDropdown)}
                    className={dropdownTriggerStyle}
                >
                    <span>
                        {selectedSupplierId
                            ? (suppliers.find(s => s.id === selectedSupplierId)?.name || 'Select Supplier')
                            : 'Select Supplier'}
                    </span>
                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                </button>
                {openDropdown && (
                    <div className={dropdownPanelStyle}>
                        <div className="max-h-[200px] overflow-y-auto">
                            {filteredSuppliers.map((sup) => (
                                <button
                                    key={sup.id}
                                    type="button"
                                    className={dropdownItemStyle}
                                    onClick={() => {
                                        setSelectedSupplierId(sup.id);
                                        setSelectedSupplier(sup);
                                        setSupplierState(sup.state || "");
                                        if (onBusinessSelect) onBusinessSelect(sup);
                                        setOpenDropdown(false);
                                    }}
                                >
                                    {sup.name}
                                </button>
                            ))}
                            {filteredSuppliers.length === 0 && (
                                <div className="px-4 py-2 text-sm text-gray-500 italic">No suppliers found</div>
                            )}
                        </div>
                    </div>
                )}
            </Box>


            {/* Display selected supplier details */}
            {selectedSupplier && (
                <Box sx={{ mt: 2, textAlign: "left" }}>
                    <DetailRow label="Supplier Name" value={selectedSupplier.name} column={isIphoneCompact}/>
                    <DetailRow
                        label="Address"
                        value={`${selectedSupplier.address || ''}, ${selectedSupplier.pincode || ''}, ${selectedSupplier.city || ''}, ${selectedSupplier.state || ''}, ${selectedSupplier.country || ''}`}
                    column={isIphoneCompact} />
                    <DetailRow label="GSTIN" value={selectedSupplier.gstNumber || 'N/A'} column={isIphoneCompact}/>
                    <DetailRow label="PAN" value={selectedSupplier.panNumber || 'N/A'} column={isIphoneCompact}/>
                    <DetailRow label="State" value={selectedSupplier.state || 'N/A'} column={isIphoneCompact}/>
                </Box>
            )}

            {/* Add/Edit Supplier Dialog */}
            <Dialog open={openAddDialog} onClose={() => setOpenAddDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>{dialogMode === "ADD" ? "Add New Supplier" : "Edit Supplier"}</DialogTitle>
                <DialogContent dividers>
                    {dialogError && <Alert severity="error" sx={{ mb: 2 }}>{dialogError}</Alert>}
                    <Grid container spacing={2}>
                        <Grid item xs={12}>
                            <TextField
                                label="Company Name *"
                                fullWidth
                                value={newSupplier.name}
                                onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                label="Owner Name *"
                                fullWidth
                                value={newSupplier.ownerName}
                                onChange={(e) => setNewSupplier({ ...newSupplier, ownerName: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                select
                                label="Category *"
                                fullWidth
                                value={newSupplier.category}
                                onChange={(e) => setNewSupplier({ ...newSupplier, category: e.target.value })}
                                SelectProps={{
                                    native: false,
                                }}
                            >
                                <MenuItem value="">Select Category</MenuItem>
                                {categories.map((cat) => (
                                    <MenuItem key={cat.id} value={cat.name}>
                                        {cat.name}
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                label="Email Address"
                                fullWidth
                                value={newSupplier.email}
                                onChange={(e) => setNewSupplier({ ...newSupplier, email: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                label="Phone Number"
                                fullWidth
                                value={newSupplier.phone}
                                onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                label="Full Address"
                                fullWidth
                                multiline
                                rows={2}
                                value={newSupplier.address}
                                onChange={(e) => setNewSupplier({ ...newSupplier, address: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                label="City"
                                fullWidth
                                value={newSupplier.city}
                                onChange={(e) => setNewSupplier({ ...newSupplier, city: e.target.value })}
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenAddDialog(false)} color="inherit">Cancel</Button>
                    <Button onClick={handleCreateOrUpdateSupplier} color="primary" variant="contained" disabled={dialogLoading}>
                        {dialogLoading ? "Saving..." : "Save"}
                    </Button>
                </DialogActions>
            </Dialog>
        </Paper >
    );
};


const DetailRow = ({ label, value, column }) => (
    <Box sx={{ 
        display: 'flex', 
        flexDirection: column ? 'column' : 'row',
        alignItems: column ? 'flex-start' : 'center',
        gap: column ? 0.3 : 0,
        mb: 1 
    }}>
        <Typography sx={{ fontWeight: 700, minWidth: column ? 'unset' : '140px', color: '#64748b', fontSize: '13px' }}>
            {label}
        </Typography>
        <Typography sx={{ color: '#1e293b', fontSize: '13px' }}>
            {value}
        </Typography>
    </Box>
);

export default OrderToCard;
