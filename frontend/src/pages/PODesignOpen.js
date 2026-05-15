import React, { useState, useEffect } from "react";
import {
    Box,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Typography,
    Stack,
    Button,
    Chip, Grid, TextField,
    FormControl,
    Select,
    MenuItem, InputLabel,
    IconButton,
    FormControlLabel,
    Checkbox
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import PurchaseOrderTemplate from "./PurchaseOrderTemplate";
import UserTemplate1 from "./UserTemplate1";
import UserTemplate2 from "./UserTemplate2";
import { useParams, useNavigate } from "react-router-dom";
import purchaseorderTemplate from '../assets/images/purchase_order_template.png';
import poStyle1 from '../assets/images/style1.png';
import poStyle2 from '../assets/images/style2.png';
import EditIcon from "@mui/icons-material/Edit";
import { useDispatch, useSelector } from "react-redux";
import { fetchPODesign, savePODesign, resetSaveSuccess, clearDesign } from "../store/slices/poDesignSlice";
import { toast } from "react-hot-toast";

// Which template to render inside the "Purchase Order Details" accordion
const TEMPLATES = [
    { key: "default", label: "Default Template", image: purchaseorderTemplate, component: PurchaseOrderTemplate },
    { key: "style1", label: "Style 1", image: poStyle1, component: UserTemplate1 },
    { key: "style2", label: "Style 2", image: poStyle2, component: UserTemplate2 },
];

const PODesignOpen = () => {
    const { poId } = useParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { design, loading, saveSuccess } = useSelector((state) => state.poDesign);

    // null = no template chosen yet; "default" | "style1" | "style2" | "custom"
    const [selectedTemplate, setSelectedTemplate] = useState("default");

    // Theme colors applied to all templates
    const [templateConfig, setTemplateConfig] = useState({
        colors: {
            primary: "#1c1c1cff",     // heading / border / table header
            secondary: "#ffffff",   // table header text / accent backgrounds
            heading: "#1c1c1cff",   // table header text / accent backgrounds
        },
    });
    const [fontConfig, setFontConfig] = useState({
        font: "Roboto",            // heading font
        bodyFont: "Roboto",        // body font
    });

    const handleFontChange = (key, value) => {
        setFontConfig(prev => ({
            ...prev,
            [key]: value,
        }));
    };

    const [advancedOptions, setAdvancedOptions] = useState({
        hidePlaceOfSupply: false,
        addOriginalImages: false,
        addImageUrl: false,
        showSummarizedQty: false,
        showFullWidthDesc: false,
    });

    const handleAdvancedOptionChange = (key, value) => {
        setAdvancedOptions(prev => ({ ...prev, [key]: value }));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };


    useEffect(() => {
        console.log("[PODesignOpen] Fetching design for poId:", poId);
        dispatch(fetchPODesign(poId));

        return () => {
            console.log("[PODesignOpen] Unmounting/Cleaning up poId:", poId);
            dispatch(clearDesign());
        };
    }, [dispatch, poId]);

    useEffect(() => {
        if (design) {
            console.log("[PODesignOpen] Applying design:", design);
            setSelectedTemplate(design.selectedTemplate || "default");
            setTemplateConfig({
                colors: {
                    primary: design.primaryColor || "#1c1c1cff",
                    secondary: design.secondaryColor || "#ffffff",
                    heading: design.headingColor || "#1c1c1cff",
                }
            });
            setFontConfig({
                font: design.fontFamily || "Roboto",
                bodyFont: design.fontFamily || "Roboto",
            });
        } else {
            console.log("[PODesignOpen] No design found, using defaults");
        }
    }, [design]);

    useEffect(() => {
        if (saveSuccess) {
            toast.success("Design saved successfully!");
            dispatch(resetSaveSuccess());
        }
    }, [saveSuccess, dispatch]);

    const handleSave = () => {
        const designData = {
            poId: poId || 'global',
            primaryColor: templateConfig.colors.primary,
            secondaryColor: templateConfig.colors.secondary,
            headingColor: templateConfig.colors.heading,
            fontFamily: fontConfig.font,
            selectedTemplate: selectedTemplate
        };
        dispatch(savePODesign(designData));
        navigate('/procurement?tab=orders')
    };

    const handleBodyFontChange = (key, value) => {
        setFontConfig(prev => ({
            ...prev,
            [key]: value,
        }));
    };

    const handleColorChange = (key, value) => {
        setTemplateConfig(prev => ({
            ...prev,
            colors: { ...prev.colors, [key]: value },
        }));
    };

    // Control which accordion is open
    const [expanded, setExpanded] = useState("details"); // "details" | "customize" | "payment"
    const handleAccordion = (panel) => (_, isExpanded) => {
        setExpanded(isExpanded ? panel : false);
    };

    // Select a template → switch preview + jump to details accordion
    const handleSelectTemplate = (key) => {
        setSelectedTemplate(key);
        setExpanded("details");
    };

    const handleCreateOwn = () => {
        navigate(`/user-defined-template/${poId}`);
    };

    // Find the active template config
    const active = TEMPLATES.find(t => t.key === selectedTemplate);
    const ActiveComponent = active?.component || PurchaseOrderTemplate;

    const handleEdit = () => {
        navigate(`/update_po/${poId}`);
    };

    if (loading && !design) {
        return (
            <Box sx={{ width: "100%", p: 4, textAlign: "center" }}>
                <Typography variant="h6">Loading Design...</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ width: "100%", p: 2 }}>
            <Grid container spacing={3}>
                {/* LEFT SIDE - ACCORDIONS */}
                <Grid item xs={12} md={8}>
                    {/* ── Tab 1: Purchase Order Details ── */}
                    <Accordion
                        expanded={expanded === "details"}
                        onChange={handleAccordion("details")}
                    >
                        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <Typography sx={{ fontSize: "18px", fontWeight: "600" }}>
                                    Purchase Order Details
                                </Typography>
                                {active && (
                                    <Chip
                                        label={active.label}
                                        size="small"
                                        color="primary"
                                        variant="outlined"
                                    />
                                )}

                                <Chip
                                    icon={<EditIcon fontSize="small" style={{ fontSize: "12px" }} />}
                                    label="Edit"
                                    size="small"
                                    color="primary"
                                    variant="outlined"
                                    sx={{ cursor: "pointer", padding: "2px 5px" }}
                                    onClick={handleEdit}
                                />
                            </Box>
                        </AccordionSummary>
                        <AccordionDetails>
                            {/* Pass poId AND theme colors to the chosen template */}
                            <ActiveComponent
                                poId={poId}
                                theme={templateConfig.colors}
                                font={fontConfig.font}
                                saveAction={handleSave}
                                extra={{ advancedOptions }}
                            />
                        </AccordionDetails>
                    </Accordion>

                </Grid>

                {/* RIGHT SIDE - PREVIEW */}
                <Grid item xs={12} md={4}>
                    <Typography sx={{ fontSize: "16px", mb: 2, mt: 4 }}>
                        Change Color & Font

                        <Box sx={{ mb: 4 }}>
                            <Typography variant="subtitle2" color="textSecondary" sx={{ mb: 1 }}>
                                THEME COLORS
                            </Typography>
                            <Grid container spacing={2}>
                                <Grid item xs={12}>
                                    <TextField
                                        label="Primary Color"
                                        type="color"
                                        fullWidth
                                        value={templateConfig.colors.primary}
                                        onChange={(e) => handleColorChange('primary', e.target.value)}
                                        size="small"
                                    />
                                </Grid>
                                <Grid item xs={12}>
                                    <TextField
                                        label="Secondary Color"
                                        type="color"
                                        fullWidth
                                        value={templateConfig.colors.secondary}
                                        onChange={(e) => handleColorChange('secondary', e.target.value)}
                                        size="small"
                                    />
                                </Grid>
                                <Grid item xs={12}>
                                    <TextField
                                        label="Heading Color"
                                        type="color"
                                        fullWidth
                                        value={templateConfig.colors.heading}
                                        onChange={(e) => handleColorChange('heading', e.target.value)}
                                        size="small"
                                    />
                                </Grid>
                            </Grid>
                        </Box>
                        <Box sx={{ mb: 4 }}>
                            <Typography variant="subtitle2" color="textSecondary" sx={{ mb: 1 }}>
                                SELECT FONT FAMILY
                            </Typography>

                            <Grid item md={12}>
                                <FormControl fullWidth size="small">
                                    <InputLabel id="heading-font">Select Font</InputLabel>

                                    <Select
                                        label="Select Font"
                                        value={fontConfig.font}
                                        onChange={(e) => handleFontChange("font", e.target.value)}
                                    >
                                        <MenuItem value="">Select Font</MenuItem>
                                        <MenuItem value="Roboto">Roboto</MenuItem>
                                        <MenuItem value="Poppins">Poppins</MenuItem>
                                        <MenuItem value="Inter">Inter</MenuItem>
                                        <MenuItem value="Open Sans">Open Sans</MenuItem>
                                        <MenuItem value="Arial">Arial</MenuItem>
                                        <MenuItem value="Verdana">Verdana</MenuItem>
                                        <MenuItem value="Times New Roman">Times New Roman</MenuItem>
                                        <MenuItem value="Georgia">Georgia</MenuItem>
                                        <MenuItem value="Courier New">Courier New</MenuItem>
                                        <MenuItem value="Comic Sans MS">Comic Sans MS</MenuItem>
                                        <MenuItem value="Lucida Sans Unicode">Lucida Sans Unicode</MenuItem>
                                        <MenuItem value="Trebuchet MS">Trebuchet MS</MenuItem>
                                        <MenuItem value="Arial Black">Arial Black</MenuItem>
                                    </Select>

                                </FormControl>
                            </Grid>
                        </Box>

                        <Box sx={{ mt: 2 }}>
                            <Button
                                variant="contained"
                                color="primary"
                                fullWidth
                                onClick={handleSave}
                                disabled={!selectedTemplate}
                            >
                                Save Theme
                            </Button>
                        </Box>
                    </Typography>
                    <Typography sx={{ fontSize: "16px", mb: 2 }}>
                        1. Select a template
                    </Typography>

                    <Grid container spacing={3}>

                        {TEMPLATES.map((tpl) => (
                            <Grid item xs={6} key={tpl.key}>
                                <Box
                                    sx={{
                                        width: "100%",
                                        overflow: "hidden",
                                        position: "relative",
                                        boxShadow: selectedTemplate === tpl.key ? 6 : 3,
                                        cursor: "pointer",
                                        border: selectedTemplate === tpl.key
                                            ? "3px solid #1976d2"
                                            : "3px solid transparent",
                                        borderRadius: 1,
                                        "&:hover .overlay": { opacity: 1 },
                                    }}
                                >
                                    <img
                                        src={tpl.image}
                                        alt={tpl.label}
                                        width="100%"
                                        height="200"
                                        style={{ objectFit: "cover" }}
                                    />

                                    <Box
                                        className="overlay"
                                        sx={{
                                            position: "absolute",
                                            inset: 0,
                                            bgcolor: "rgba(0,0,0,0.55)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            opacity: selectedTemplate === tpl.key ? 1 : 0,
                                            transition: "0.3s",
                                        }}
                                    >
                                        <Button
                                            variant="contained"
                                            size="small"
                                            onClick={() => handleSelectTemplate(tpl.key)}
                                        >
                                            {selectedTemplate === tpl.key ? "✓ Selected" : "Select"}
                                        </Button>
                                    </Box>

                                    <Box sx={{ p: 1, bgcolor: "#fff", textAlign: "center" }}>
                                        <Typography variant="body2" fontWeight={600}>
                                            {tpl.label}
                                        </Typography>
                                    </Box>
                                </Box>
                            </Grid>
                        ))}

                        {/* Create Custom */}
                        <Grid item xs={6}>
                            <Box
                                sx={{
                                    width: "100%",
                                    height: 200,
                                    borderRadius: 2,
                                    border: "2px dashed #999",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexDirection: "column",
                                    cursor: "pointer",
                                    "&:hover": {
                                        bgcolor: "#f0f0f0",
                                        borderColor: "primary.main",
                                    },
                                }}
                                onClick={handleCreateOwn}
                            >
                                <Typography variant="h6">Create Custom Design</Typography>
                            </Box>
                        </Grid>

                    </Grid>
                    <Typography sx={{ fontSize: "16px", mb: 2 }}>
                        2. Advance Option
                    </Typography>
                    <Grid container spacing={2}>



                        {/* Checkboxes */}
                        <Grid item xs={12}>
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={advancedOptions.hidePlaceOfSupply}
                                        onChange={(e) => handleAdvancedOptionChange('hidePlaceOfSupply', e.target.checked)}
                                    />
                                }
                                label="Hide place/country of supply"
                            />

                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={advancedOptions.addOriginalImages}
                                        onChange={(e) => handleAdvancedOptionChange('addOriginalImages', e.target.checked)}
                                    />
                                }
                                label="Add original images in line items"
                            />

                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={advancedOptions.addImageUrl}
                                        onChange={(e) => handleAdvancedOptionChange('addImageUrl', e.target.checked)}
                                    />
                                }
                                label="Add Image Url in line items"
                            />

                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={advancedOptions.showSummarizedQty}
                                        onChange={(e) => handleAdvancedOptionChange('showSummarizedQty', e.target.checked)}
                                    />
                                }
                                label="Show Summarized Total Quantity"
                            />

                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={advancedOptions.showFullWidthDesc}
                                        onChange={(e) => handleAdvancedOptionChange('showFullWidthDesc', e.target.checked)}
                                    />
                                }
                                label="Show description in full width"
                            />

                        </Grid>
                    </Grid>

                </Grid>
            </Grid>



        </Box>
    );
};

export default PODesignOpen;