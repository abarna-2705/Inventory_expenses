import {
    Box,
    Typography,
    Paper,
    Divider,
    IconButton,
    Select, FormControl, InputLabel, MenuItem,
    useMediaQuery
} from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/Edit";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import CloseIcon from "@mui/icons-material/Close";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Grid,
    Snackbar,
    Alert
} from "@mui/material";
import { useState, useEffect } from "react";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import Avatar from "@mui/material/Avatar";
import api from '../services/api';

const OrderByCard = ({ onBusinessSelect, initialId }) => {
    const [formData, setFormData] = useState({
        businessName: "",
        address: "",
        phone: "",
        email: "",
        gstin: "",
        pan: "",
        city: "",
        state: "",
        country: "",
        pincode: ""
    });
    const [openBusinessDialog, setOpenBusinessDialog] = useState(false);
    const [businessDetails, setBusinessDetails] = useState([]);
    const [isEditMode, setIsEditMode] = useState(false);
    const [selectedBusinessId, setSelectedBusinessId] = useState("");
    const [selectedBusiness, setSelectedBusiness] = useState(null);
    const [showSuccess, setShowSuccess] = useState(false);
    const [showError, setShowError] = useState(false);
    const isIphoneCompact = useMediaQuery('(max-width:301px)');
    const [openDropdown, setOpenDropdown] = useState(false);

    const apiUrl = process.env.REACT_APP_API_URL || 'https://api.inventory.indianrailwayads.com';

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

    const handleClose = () => {
        setOpenBusinessDialog(false);
    };
    const [logoFile, setLogoFile] = useState(null);
    const [logoPreview, setLogoPreview] = useState(null);


    // const handleChange = (e) => {
    //     const { name, value } = e.target;
    //     setFormData((prev) => ({
    //         ...prev,
    //         [name]: value
    //     }));
    // };

    const fetchBusinessDetails = async () => {
        try {
            const response = await api.get("/procurement/getBusinessDetails");
            setBusinessDetails(response.data);
        } catch (error) {
            console.error("Error fetching business details:", error);
        }
    };

    useEffect(() => {
        fetchBusinessDetails();
    }, []);

    // Handle initialId updates from parent
    useEffect(() => {
        if (businessDetails.length > 0 && initialId) {
            const idNum = Number(initialId);
            const target = businessDetails.find(b => b.id === idNum);
            if (target && target.id !== selectedBusinessId) {
                setSelectedBusinessId(target.id);
            }
        } else if (businessDetails.length > 0 && !selectedBusinessId && !initialId) {
            // Default for new PO
            const first = businessDetails[0];
            setSelectedBusinessId(first.id);
        }
    }, [initialId, businessDetails]);

    // Notify parent ONLY when selection changes internally (not from props)
    useEffect(() => {
        if (businessDetails.length > 0 && selectedBusinessId) {
            const biz = businessDetails.find(b => b.id === selectedBusinessId);
            if (biz) {
                onBusinessSelectExcludingInitial(biz);
            }
        }
    }, [selectedBusinessId, businessDetails]);

    const onBusinessSelectExcludingInitial = (biz) => {
        // Only call onBusinessSelect if this ID is NOT what we just got from props,
        // or if we are forced to (like on first load default).
        // Actually, easiest is to ensure the parent handles its own state updates correctly.
        onBusinessSelect(biz);
    };

    const handleSubmitDetails = async () => {
        try {
            const data = new FormData();

            // other fields...
            data.append("businessName", formData.businessName);
            data.append("address", formData.address);
            data.append("phone", formData.phone);
            data.append("email", formData.email);
            data.append("gstin", formData.gstin);
            data.append("pan", formData.pan);
            data.append("city", formData.city);
            data.append("state", formData.state);
            data.append("country", formData.country);
            data.append("pincode", formData.pincode);

            // 🔥 logo only if changed
            if (logoFile) {
                data.append("logo", logoFile);
            }

            let response;

            if (isEditMode) {
                response = await api.put(
                    `/procurement/business/${selectedBusinessId}`,
                    data,
                    { headers: { "Content-Type": "multipart/form-data" } }
                );
                setShowSuccess(true);
            } else {
                // ✅ CREATE
                response = await api.post(
                    "/procurement/business/orderBy",
                    data,
                    {
                        headers: { "Content-Type": "multipart/form-data" }
                    }
                );
                setShowSuccess(true);
            }

            console.log("Saved:", response.data);

            setOpenBusinessDialog(false);
            fetchBusinessDetails(); // ✅ now works
            handleClose();

        } catch (error) {
            console.error(
                "Error saving business details:",
                error.response?.data || error.message
            );
            setShowError(true);
        }
    };

    const selectedBiz = businessDetails.find(
        (biz) => biz.id === selectedBusinessId
    );


    const handleEditBusiness = (biz) => {
        setIsEditMode(true);
        setSelectedBusinessId(biz.id);

        // Fill form fields
        setFormData({
            businessName: biz.businessName,
            address: biz.address,
            city: biz.city,
            state: biz.state,
            pincode: biz.pincode,
            country: biz.country,
            phone: biz.phone,
            email: biz.email,
            gstin: biz.gstin,
            pan: biz.pan
        });

        // 🔥 SET LOGO PREVIEW IMMEDIATELY from existing logoFile
        if (biz.logoFile) {
            setLogoPreview(
                biz.logoFile.startsWith("http")
                    ? biz.logoFile
                    : `${apiUrl}/${biz.logoFile}`
            );
        } else {
            setLogoPreview(null);
        }

        // Reset new file selection (important — preserving existing logo via logoFile path)
        setLogoFile(null);

        setOpenBusinessDialog(true);
    };



    const handleAddBusiness = () => {
        setIsEditMode(false);
        setSelectedBusiness(null);
        setSelectedBusinessId("");

        setFormData({
            businessName: "",
            address: "",
            city: "",
            state: "",
            pincode: "",
            country: "",
            gstin: "",
            pan: "",
            phone: "",
            email: ""
        });

        setLogoFile(null);
        setLogoPreview(null);
        setOpenBusinessDialog(true);
    };

    return (
        <>
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                {/* Header */}
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                    <Typography variant="h6">Order By</Typography>
                    <Typography variant="body2" color="text.secondary">
                        Your Details
                    </Typography>
                </Box>

                <Divider sx={{ mb: 2 }} />

                {/* Business details header */}
                <Box
                    sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        mb: 1
                    }}
                >
                    <Typography fontWeight={600}>Business details</Typography>
                    <IconButton size="small" color="primary">
                        <EditOutlinedIcon fontSize="small" onClick={() => selectedBiz && handleEditBusiness(selectedBiz)} />
                        <AddOutlinedIcon fontSize="small" onClick={handleAddBusiness} />
                    </IconButton>
                </Box>


                <Box sx={{ position: 'relative', mb: 2 }} className="custom-dropdown">
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
                        Select Business
                    </Typography>
                    <button
                        type="button"
                        onClick={() => setOpenDropdown(!openDropdown)}
                        className={dropdownTriggerStyle}
                    >
                        <span>
                            {selectedBusinessId
                                ? (businessDetails.find(b => b.id === selectedBusinessId)?.businessName || 'Select Business')
                                : 'Select Business'}
                        </span>
                        <svg className={`w-4 h-4 text-gray-400 transition-transform ${openDropdown ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                    {openDropdown && (
                        <div className={dropdownPanelStyle}>
                            <div className="max-h-[200px] overflow-y-auto">
                                {businessDetails.map((biz) => (
                                    <button
                                        key={biz.id}
                                        type="button"
                                        className={dropdownItemStyle}
                                        onClick={() => {
                                            setSelectedBusinessId(biz.id);
                                            onBusinessSelect(biz);
                                            setOpenDropdown(false);
                                        }}
                                    >
                                        {biz.businessName}
                                    </button>
                                ))}
                                {businessDetails.length === 0 && (
                                    <div className="px-4 py-2 text-sm text-gray-500 italic">No businesses found</div>
                                )}
                            </div>
                        </div>
                    )}
                </Box>


                {businessDetails.length > 0 && selectedBusinessId ? (
                    businessDetails
                        .filter(biz => biz.id === selectedBusinessId)
                        .map(biz => (
                            <Box key={biz.id}>
                                <DetailRow label="Business Name" value={biz.businessName} column={isIphoneCompact} />
                                <DetailRow
                                    label="Address"
                                    value={`${biz.address}, ${biz.pincode}, ${biz.city}, ${biz.state}, ${biz.country}`}
                                    column={isIphoneCompact}
                                />
                                <DetailRow label="GSTIN" value={biz.gstin} column={isIphoneCompact} />
                                <DetailRow label="PAN" value={biz.pan} column={isIphoneCompact} />
                                <DetailRow label="State" value={biz.state} column={isIphoneCompact} />
                            </Box>
                        ))
                ) : (
                    <Typography>Loading...</Typography>
                )}
            </Paper >

            <Snackbar
                open={showSuccess}
                autoHideDuration={3000}
                onClose={() => setShowSuccess(false)}
                anchorOrigin={{ vertical: "top", horizontal: "right" }}
            >
                <Alert onClose={() => setShowSuccess(false)} severity="success" sx={{ width: "100%" }}>
                    Business details saved successfully!
                </Alert>
            </Snackbar>

            <Snackbar
                open={showError}
                autoHideDuration={3000}
                onClose={() => setShowError(false)}
                anchorOrigin={{ vertical: "top", horizontal: "right" }}
            >
                <Alert onClose={() => setShowError(false)} severity="error" sx={{ width: "100%" }}>
                    Error saving business details. Please try again.
                </Alert>
            </Snackbar>

            {/* Add Business Dialog */}
            < Dialog
                open={openBusinessDialog}
                onClose={handleClose}
                fullWidth
                maxWidth="md"
            >
                <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {isEditMode ? "Edit Business Details" : "Add Business Details"}
                    <IconButton
                        aria-label="close"
                        onClick={handleClose}
                        sx={{ color: (theme) => theme.palette.grey[500] }}
                    >
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>

                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid item xs={12}>
                            <TextField fullWidth label="Business Name"
                                name="businessName"
                                value={formData.businessName}
                                onChange={(e) =>
                                    setFormData({ ...formData, businessName: e.target.value })
                                }
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField fullWidth
                                label="Phone no"
                                name="phone"
                                value={formData.phone}
                                onChange={(e) =>
                                    setFormData({ ...formData, phone: e.target.value })
                                }
                            />

                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField fullWidth label="Email"
                                name="email"
                                value={formData.email}
                                onChange={(e) =>
                                    setFormData({ ...formData, email: e.target.value })
                                }
                            />

                        </Grid>

                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Address"
                                name="address"
                                value={formData.address}
                                onChange={(e) =>
                                    setFormData({ ...formData, address: e.target.value })
                                }
                                multiline
                                rows={3}
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField fullWidth label="Pincode"
                                name="pincode"
                                value={formData.pincode}
                                onChange={(e) =>
                                    setFormData({ ...formData, pincode: e.target.value })
                                }
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField fullWidth label="City"
                                name="city"
                                value={formData.city}
                                onChange={(e) =>
                                    setFormData({ ...formData, city: e.target.value })
                                }
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField fullWidth label="State"
                                name="state"
                                value={formData.state}
                                onChange={(e) =>
                                    setFormData({ ...formData, state: e.target.value })
                                }
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField fullWidth label="Country"
                                name="country"
                                value={formData.country}
                                onChange={(e) =>
                                    setFormData({ ...formData, country: e.target.value })
                                }
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField fullWidth label="GSTIN"
                                name="gstin"
                                value={formData.gstin}
                                onChange={(e) =>
                                    setFormData({ ...formData, gstin: e.target.value })
                                }
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField fullWidth label="PAN"
                                name="pan"
                                value={formData.pan}
                                onChange={(e) =>
                                    setFormData({ ...formData, pan: e.target.value })
                                }
                            />
                        </Grid>

                        <Grid item xs={12}>
                            <Typography fontWeight={600} sx={{ mb: 1 }}>
                                Business Logo
                            </Typography>

                            <Box
                                sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 2
                                }}
                            >
                                {/* 🔥 Preview */}
                                <Avatar
                                    src={logoPreview || ""}
                                    variant="rounded"
                                    sx={{
                                        width: 72,
                                        height: 72,
                                        border: "1px solid #ddd"
                                    }}
                                />

                                {/* Upload Button */}
                                <Button
                                    variant="outlined"
                                    component="label"
                                    startIcon={<CloudUploadOutlinedIcon />}
                                >
                                    Upload Logo
                                    <input
                                        type="file"
                                        hidden
                                        accept="image/*"
                                        onChange={(e) => {
                                            const file = e.target.files[0];
                                            if (!file) return;

                                            setLogoFile(file);

                                            // 🔥 Local preview for new upload
                                            const previewUrl = URL.createObjectURL(file);
                                            setLogoPreview(previewUrl);
                                        }}
                                    />
                                </Button>
                            </Box>
                        </Grid>


                    </Grid>
                </DialogContent>

                <DialogActions>
                    <Button onClick={handleClose}>Cancel</Button>
                    <Button variant="contained" onClick={handleSubmitDetails}>
                        {isEditMode ? "Update Details" : "Save Details"}
                    </Button>
                </DialogActions>
            </Dialog >
        </>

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

export default OrderByCard;
