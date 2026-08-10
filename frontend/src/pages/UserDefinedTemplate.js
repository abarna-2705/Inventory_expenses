import React, { useState, useEffect, useRef } from 'react';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragOverlay
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    rectSortingStrategy, // Changed from verticalListSortingStrategy
    useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    Box,
    Paper,
    Typography,
    Grid,
    Button,
    TextField,
    Switch,
    FormControlLabel,
    Divider,
    ToggleButton,
    ToggleButtonGroup
} from '@mui/material';
import AssignmentReturnIcon from '@mui/icons-material/AssignmentReturn';
import LocalAtmIcon from '@mui/icons-material/LocalAtm';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import { DragIndicator, Save as SaveIcon, ViewColumn, ViewStream } from '@mui/icons-material';
import NinjaLogo from '../assets/images/Ninja_media_logo.png';
import { useParams, useNavigate } from "react-router-dom";
import html2pdf from "html2pdf.js";
import api from "../services/api";
import { useMediaQuery } from '@mui/material';

/* ---------------- PAGE WRAPPER (NEW) ---------------- */
const Page = ({ children }) => (
    <Box
        sx={{
            width: "100%",
            minHeight: "297mm",
            p: "15mm",
            boxSizing: "border-box",
            pageBreakAfter: "always",
            breakInside: "avoid",
            pageBreakInside: "avoid"

        }}
    >
        {children}
    </Box>
);

// Sortable Item Component
const SortableSection = ({ id, component, visible, width }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: visible ? 1 : 0.5,
        marginBottom: '10px',
        cursor: 'default',
        position: 'relative',
        // Grid/Flex Layout Props
        flexBasis: width === 50 ? 'calc(50% - 10px)' : '100%', // Subtract gap
        maxWidth: width === 50 ? 'calc(50% - 10px)' : '100%',
        flexGrow: 1,
    };

    if (!visible) return null;


    return (
        <div ref={setNodeRef} style={style}>
            <Box
                sx={{
                    position: 'relative',
                    border: '1px dashed transparent',
                    height: '100%',
                    '&:hover': {
                        border: '1px dashed #ccc',
                        '& .drag-handle': { opacity: 1 }
                    }
                }}
            >
                <Box
                    className="drag-handle"
                    {...attributes}
                    {...listeners}
                    sx={{
                        position: 'absolute',
                        top: -10,
                        right: -10,
                        cursor: 'grab',
                        color: '#888',
                        opacity: 0,
                        transition: 'opacity 0.2s',
                        zIndex: 10,
                        bgcolor: 'rgba(255,255,255,0.8)',
                        borderRadius: '50%',
                        p: 0.5
                    }}
                >
                    <DragIndicator fontSize="small" />
                </Box>
                {component}
            </Box>
        </div>
    );
};

const PreviewContent = ({ templateConfig, renderSectionComponent }) => (
    <Paper
        elevation={3}
        sx={{
            width: '100%',
            minHeight: '297mm',
            p: '15mm',
            bgcolor: templateConfig.colors.background,
            color: templateConfig.colors.text,
            fontFamily: templateConfig.font || '"Helvetica", "Arial", sans-serif',
            fontSize: '12px'
        }}
    >
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {templateConfig.sections.map(
                (section) =>
                    section.visible && (
                        <Box
                            key={section.id}
                            sx={{
                                flexBasis: section.width === 50
                                    ? 'calc(50% - 10px)'
                                    : '100%',
                                maxWidth: section.width === 50
                                    ? 'calc(50% - 10px)'
                                    : '100%',
                            }}
                        >
                            {renderSectionComponent(section.id)}
                        </Box>
                    )
            )}
        </Box>
    </Paper>
);

const UserDefinedTemplate = () => {
    const { poId } = useParams();              // NEW
    const navigate = useNavigate();            // NEW

    const [poData, setPoData] = useState(null); // NEW

    const [isFinalPreview, setIsFinalPreview] = useState(false);
    const pdfRef = useRef(null);
    const [showPreview, setShowPreview] = useState(false);
    const [generatePdfNow, setGeneratePdfNow] = useState(false);
    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';
    const isMobile = useMediaQuery('(max-width:600px)');
    const isIphoneCompact = useMediaQuery('(max-width:301px)');

    const normalizeState = (state) => {
        if (!state) return "";
        if (typeof state === "string") return state.trim().toLowerCase();
        if (typeof state === "object") return state.name?.trim().toLowerCase() || "";
        return "";
    };

    const parseJSON = (val) => {
        if (!val) return null;
        if (typeof val === 'object') return val;
        try {
            return JSON.parse(val);
        } catch (e) {
            console.error("Error parsing JSON:", e);
            return null;
        }
    };

    const isSameState =
        normalizeState(poData?.orderedBy?.state) ===
        normalizeState(poData?.supplier?.state);

    // Top-level state for customization
    const [templateConfig, setTemplateConfig] = useState({
        colors: {
            primary: '#1976d2',
            secondary: '#dc004e',
            background: '#ffffff',
            text: '#000000',
        },
        font: 'Inter',
        headerText: 'PURCHASE ORDER',
        sections: [
            { id: 'header', label: 'Header (Logo & Company)', visible: true, width: 100 },

            // Split Order Info
            { id: 'order_by', label: 'Order By (Sender)', visible: true, width: 50, pb: 4 },
            { id: 'order_to', label: 'Order To (Vendor)', visible: true, width: 50, pb: 4 },

            { id: 'release_order', label: 'Release Order No', visible: true, width: 50 },
            { id: 'order_date', label: 'Order Date', visible: true, width: 50 },

            { id: 'items', label: 'Items Table', visible: true, width: 100 },
            { id: 'amount_in_words', label: 'Amount in Words', visible: true, width: 100 },
            { id: 'totals', label: 'Totals Section', visible: true, width: 100 },

            { id: 'product_info', label: 'Product Information', visible: true, width: 100 },
            { id: 'terms', label: 'Terms & Conditions', visible: true, width: 100 },
            { id: 'payment_terms', label: 'Payment Terms', visible: true, width: 100 },
            { id: 'signature', label: 'Authorised Signature', visible: true, width: 100 },

            // Hidden by default
            { id: 'additional_notes', label: 'Additional Notes', visible: false, width: 100 },
            { id: 'attachments', label: 'Attachments', visible: false, width: 100 },
            { id: 'additional_info', label: 'Additional Information', visible: false, width: 100 },
        ]
    });

    /* ---------------- FETCH PO DATA (NEW) ---------------- */
    useEffect(() => {
        console.log("poId:", poId);

        if (!poId) {
            console.warn("poId missing in route params");
            return;
        }

        api.get(`/procurement/purchase-orders/${poId}`)
            .then(res => {
                console.log("PO API response:", res.data);
                setPoData(res.data.poData);
            })
            .catch(err => {
                console.error("Failed to fetch PO:", err);
            });
    }, [poId]);

    const handleSaveToDesign = () => {
        setGeneratePdfNow(true); // tell React "pdf venum"
    };

    useEffect(() => {
        if (generatePdfNow && pdfRef.current) {
            setTimeout(() => {
                html2pdf()
                    .from(pdfRef.current)
                    .set({
                        margin: 0,
                        filename: `PO-${poData?.poNumber}.pdf`,
                        html2canvas: {
                            scale: 2,
                            useCORS: true,
                            backgroundColor: "#ffffff"
                        },
                        jsPDF: {
                            unit: "mm",
                            format: "a4",
                            orientation: "portrait"
                        }
                    })
                    .save()
                    .then(() => {
                        setGeneratePdfNow(false);
                    });
            }, 300); // ⬅️ VERY IMPORTANT
        }
    }, [generatePdfNow]);

    const handleDownload = async () => {
        const element = document.getElementById("po-preview");

        if (!element) {
            alert("Preview not ready");
            return;
        }

        // wait for images & DOM
        await new Promise(res => setTimeout(res, 600));

        html2pdf()
            .from(element)
            .set({
                margin: 0,
                filename: `PO-${poData?.poNumber}.pdf`,
                image: { type: "jpeg", quality: 0.98 },
                html2canvas: {
                    scale: 2,
                    useCORS: true,
                    // allowTaint: true
                },
                jsPDF: {
                    unit: "mm",
                    format: "a4",
                    orientation: "portrait"
                },
                pagebreak: {
                    mode: ["css", "legacy"]
                }
            })
            .save();
    };


    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const handleDragEnd = (event) => {
        const { active, over } = event;

        if (active.id !== over.id) {
            setTemplateConfig((items) => {
                const oldIndex = items.sections.findIndex((i) => i.id === active.id);
                const newIndex = items.sections.findIndex((i) => i.id === over.id);

                return {
                    ...items,
                    sections: arrayMove(items.sections, oldIndex, newIndex)
                };
            });
        }
    };

    const cell = {
        borderRight: "1px solid #000",
        p: 0.5,
    };

    const firstCell = {
        ...cell,
        borderLeft: "1px solid #000"
    };

    /* ---------------- SAVE DESIGN + NAVIGATE (NEW) ---------------- */
    const handleSaveDesign = async () => {
        await api.post("/po-designs", {
            po_id: poId,
            template_config: templateConfig,
        });

        navigate(`/design-share/${poId}`);
    };

    const toggleVisibility = (id) => {
        setTemplateConfig(prev => ({
            ...prev,
            sections: prev.sections.map(s =>
                s.id === id ? { ...s, visible: !s.visible } : s
            )
        }));
    };

    const handleWidthChange = (id, newWidth) => {
        if (!newWidth) return; // Prevent unselecting
        setTemplateConfig(prev => ({
            ...prev,
            sections: prev.sections.map(s =>
                s.id === id ? { ...s, width: newWidth } : s
            )
        }));
    }

    const formatCurrency = v =>
        `₹${Number(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2
        })}`;

    const dynamicHeaders = React.useMemo(() => {
        const firstItem = poData?.items?.[0];
        if (!firstItem) return [];
        const fields = parseJSON(firstItem.dynamicFields);
        return fields ? Object.keys(fields) : [];
    }, [poData]);


    const handleColorChange = (key, value) => {
        setTemplateConfig(prev => ({
            ...prev,
            colors: {
                ...prev.colors,
                [key]: value
            }
        }));
    };

    const totals = React.useMemo(() => {
        if (!poData || !Array.isArray(poData.items)) {
            return {
                qty: 0,
                amount: 0,
                igst: 0,
                cgst: 0,
                sgst: 0,
                discount: 0,
                extra: 0,
                net: 0
            };
        }

        return poData.items.reduce(
            (acc, it) => {
                acc.qty += Number(it.quantity || 0);
                acc.amount += Number(it.amount || 0);
                acc.igst += Number(it.igstAmount || 0);
                acc.cgst += Number(it.cgstAmount || 0);
                acc.sgst += Number(it.sgstAmount || 0);
                acc.discount += Number(it.discountAmount || 0);
                acc.extra += Number(it.extraChargeAmount || 0);
                acc.net += Number(it.totalAmount || 0);
                return acc;
            },
            {
                qty: 0,
                amount: 0,
                igst: 0,
                cgst: 0,
                sgst: 0,
                discount: 0,
                extra: 0,
                net: 0
            }
        );
    }, [poData]);



    // --- MOCK COMPONENTS FOR PREVIEW ---

    // 1. Header (Logo & Company)
    const HeaderSection = () => (
        <Box sx={{
            display: 'flex',
            flexDirection: isIphoneCompact ? 'column' : 'row',
            justifyContent: 'space-between',
            alignItems: isIphoneCompact ? 'flex-start' : 'center',
            gap: isIphoneCompact ? 1 : 0,
            mb: 2
        }}>
            <Box>
                {poData?.orderedBy?.logoFile && (
                    <img
                        src={`${API_BASE}/${poData.orderedBy.logoFile}`}
                        alt="Logo"
                        style={{ height: isIphoneCompact ? 40 : 60, objectFit: 'contain' }}
                    />
                )}
            </Box>
            <Box sx={{ textAlign: isIphoneCompact ? 'left' : 'right' }}>
                <Typography variant="h5" sx={{
                    color: templateConfig.colors.primary,
                    fontWeight: 'bold',
                    fontSize: isIphoneCompact ? '16px' : '24px'
                }}>
                    {templateConfig.headerText}
                </Typography>
            </Box>
        </Box>
    );

    // 2. Release Order No
    const ReleaseOrderSection = () => (
        <Box sx={{ p: 1, border: '1px solid #eee', borderRadius: 1, height: '100%' }}>
            <Typography variant="subtitle2" sx={{ color: templateConfig.colors.secondary, fontSize: '12px' }}>Release Order No:</Typography>
            <Typography variant="body2" fontWeight="bold">{poData?.poNumber}</Typography>
        </Box>
    );

    // 3. Order Date
    const OrderDateSection = () => (
        <Box sx={{ p: 1, border: '1px solid #eee', borderRadius: 1, height: '100%' }}>
            <Typography variant="subtitle2" sx={{ color: templateConfig.colors.secondary, fontSize: '12px' }}>Order Date:</Typography>
            <Typography variant="body2" fontWeight="bold">{poData?.orderDate}</Typography>
        </Box>
    );

    // 4. Order By (Sender)
    const OrderBySection = () => (
        <Box sx={{ height: '100%' }}>
            <Typography variant="subtitle2" sx={{
                color: templateConfig.colors.primary,
                fontWeight: 'bold',
                fontSize: isIphoneCompact ? '11px' : '13px',
                borderBottom: `1px solid ${templateConfig.colors.primary}`,
                pb: 0.5, mb: 0.5
            }}>
                ORDER BY
            </Typography>
            <Typography variant="body2" sx={{ fontSize: isIphoneCompact ? '10px' : '12px' }}>
                <strong>{poData?.orderedBy?.businessName}</strong><br />
                {poData?.orderedBy?.address}<br />
                GSTIN: {poData?.orderedBy?.gstin}<br />
                PAN: {poData?.orderedBy?.pan}
            </Typography>
        </Box>
    );

    const OrderToSection = () => (
        <Box sx={{ height: '100%' }}>
            <Typography variant="subtitle2" sx={{
                color: templateConfig.colors.primary,
                fontWeight: 'bold',
                fontSize: isIphoneCompact ? '11px' : '13px',
                borderBottom: `1px solid ${templateConfig.colors.primary}`,
                pb: 0.5, mb: 0.5
            }}>
                ORDER TO
            </Typography>
            <Typography variant="body2" sx={{ fontSize: isIphoneCompact ? '10px' : '12px' }}>
                <strong>{poData?.supplier?.name}</strong><br />
                {poData?.supplier?.address}<br />
                GSTIN: {poData?.supplier?.gstNumber}<br />
                PAN: {poData?.supplier?.panNumber}
            </Typography>
        </Box>
    );

    const [colWidth, setColWidth] = React.useState({
        index: 40,
        name: 100,
        qty: 80,
        price: 120,
        gst: 80
    });

    const startResize = (column, e) => {

        const startX = e.clientX;
        const startWidth = colWidth[column];

        const onMouseMove = (moveEvent) => {

            const newWidth = startWidth + (moveEvent.clientX - startX);

            setColWidth(prev => ({
                ...prev,
                [column]: Math.max(40, newWidth)
            }));

        };

        const onMouseUp = () => {
            window.removeEventListener("mousemove", onMouseMove);
            window.removeEventListener("mouseup", onMouseUp);
        };

        window.addEventListener("mousemove", onMouseMove);
        window.addEventListener("mouseup", onMouseUp);

    };

    // 6. Items Table
    const ItemsTableSection = () => {

        const [colWidth, setColWidth] = React.useState({
            index: 20,
            name: 80,
            qty: 20,
            price: 80,
            gst: 50,
            dynamic: {}
        });

        const startResize = (column, e) => {

            const startX = e.clientX;

            const startWidth =
                column.startsWith("dynamic_")
                    ? colWidth.dynamic[column] || 120
                    : colWidth[column];

            const onMouseMove = (moveEvent) => {

                const newWidth = Math.max(40, startWidth + (moveEvent.clientX - startX));

                setColWidth(prev => {

                    if (column.startsWith("dynamic_")) {

                        return {
                            ...prev,
                            dynamic: {
                                ...prev.dynamic,
                                [column]: newWidth
                            }
                        };

                    }

                    return {
                        ...prev,
                        [column]: newWidth
                    };

                });

            };

            const onMouseUp = () => {
                window.removeEventListener("mousemove", onMouseMove);
                window.removeEventListener("mouseup", onMouseUp);
            };

            window.addEventListener("mousemove", onMouseMove);
            window.addEventListener("mouseup", onMouseUp);

        };

        return (
            <Box sx={{ mb: 2, mt: 2, overflowX: "auto" }}>

                {/* HEADER */}
                <Box
                    sx={{
                        display: "flex",
                        bgcolor: templateConfig.colors.primary,
                        color: "#fff",
                        pb: 3, // Increased padding
                        fontWeight: "bold",
                        fontSize: "12px",
                        minWidth: "fit-content",
                        borderBottom: "1px solid rgba(0,0,0,0.1)" // Added border bottom
                    }}
                >

                    <Box sx={{ width: colWidth.index, flexShrink: 0, position: "relative" }}>
                        #
                        <Box
                            onMouseDown={(e) => startResize("index", e)}
                            sx={{
                                position: "absolute",
                                right: 0,
                                top: 0,
                                width: "5px",
                                height: "100%",
                                cursor: "col-resize"
                            }}
                        />
                    </Box>

                    <Box sx={{ width: colWidth.name, flexShrink: 0, position: "relative" }}>
                        Item Name
                        <Box
                            onMouseDown={(e) => startResize("name", e)}
                            sx={{
                                position: "absolute",
                                right: 0,
                                top: 0,
                                width: "5px",
                                height: "100%",
                                cursor: "col-resize"
                            }}
                        />
                    </Box>

                    <Box sx={{ width: colWidth.qty, textAlign: "right", flexShrink: 0, position: "relative" }}>
                        Qty
                        <Box
                            onMouseDown={(e) => startResize("qty", e)}
                            sx={{
                                position: "absolute",
                                right: 0,
                                top: 0,
                                width: "5px",
                                height: "100%",
                                cursor: "col-resize"
                            }}
                        />
                    </Box>

                    <Box sx={{ width: colWidth.price, textAlign: "right", flexShrink: 0, position: "relative" }}>
                        Unit Price
                        <Box
                            onMouseDown={(e) => startResize("price", e)}
                            sx={{
                                position: "absolute",
                                right: 0,
                                top: 0,
                                width: "5px",
                                height: "100%",
                                cursor: "col-resize"
                            }}
                        />
                    </Box>

                    <Box sx={{ width: colWidth.gst, textAlign: "right", flexShrink: 0, position: "relative" }}>
                        GST %
                        <Box
                            onMouseDown={(e) => startResize("gst", e)}
                            sx={{
                                position: "absolute",
                                right: 0,
                                top: 0,
                                width: "5px",
                                height: "100%",
                                cursor: "col-resize"
                            }}
                        />
                    </Box>

                    {dynamicHeaders.map((h, i) => {

                        const key = `dynamic_${i}`;

                        return (
                            <Box
                                key={i}
                                sx={{
                                    width: colWidth.dynamic[key] || 80,
                                    textAlign: "right",
                                    flexShrink: 0,
                                    position: "relative"
                                }}
                            >
                                {h}

                                <Box
                                    onMouseDown={(e) => startResize(key, e)}
                                    sx={{
                                        position: "absolute",
                                        right: 0,
                                        top: 0,
                                        width: "5px",
                                        height: "100%",
                                        cursor: "col-resize"
                                    }}
                                />
                            </Box>
                        );
                    })}

                </Box>

                {/* BODY */}
                {Array.isArray(poData?.items) &&
                    poData.items.map((item, index) => (
                        <React.Fragment key={index}>

                            <Box
                                sx={{
                                    display: "flex",
                                    p: 0.5,
                                    borderBottom: "1px solid #eee",
                                    fontSize: "12px"
                                }}
                            >

                                <Box sx={{ width: colWidth.index, flexShrink: 0 }}>
                                    {index + 1}
                                </Box>

                                <Box sx={{ width: colWidth.name, flexShrink: 0 }}>
                                    {item.itemDescription}
                                </Box>

                                <Box sx={{ width: colWidth.qty, textAlign: "right", flexShrink: 0 }}>
                                    {item.quantity}
                                </Box>

                                <Box sx={{ width: colWidth.price, textAlign: "right", flexShrink: 0 }}>
                                    {item.unitPrice?.toLocaleString()}
                                </Box>

                                <Box sx={{ width: colWidth.gst, textAlign: "right", flexShrink: 0 }}>
                                    {item.gstRate}%
                                </Box>

                                {dynamicHeaders.map((field, idx) => {

                                    const key = `dynamic_${idx}`;
                                    const dynamicFields = parseJSON(item.dynamicFields);
                                    const val = dynamicFields?.[field];

                                    return (
                                        <Box
                                            key={idx}
                                            sx={{
                                                width: colWidth.dynamic[key] || 80,
                                                textAlign: "right",
                                                flexShrink: 0
                                            }}
                                        >
                                            {typeof val === "number"
                                                ? formatCurrency(val)
                                                : (val || "-")}
                                        </Box>
                                    );
                                })}

                            </Box>

                            {(poData.extra?.advancedOptions?.fullWidthDescription &&
                                String(item.remarks || "").trim()) && (
                                    <Grid
                                        container
                                        sx={{
                                            borderLeft: "1px solid #eee",
                                            borderRight: "1px solid #eee",
                                            borderBottom: "1px solid #eee",
                                            p: 1
                                        }}
                                    >
                                        <Grid item xs={12}>
                                            <Typography sx={{ fontSize: "12px", mb: 0.5 }}>
                                                Item Description :
                                            </Typography>

                                            <Typography sx={{ fontSize: "12px" }}>
                                                {item.remarks}
                                            </Typography>
                                        </Grid>
                                    </Grid>
                                )}

                        </React.Fragment>
                    ))}

            </Box>
        );
    };

    // 7. Amount in Words
    const AmountInWordsSection = () => {
        const parsedTotalInWords =
            typeof poData?.totalInWords === "string"
                ? JSON.parse(poData.totalInWords)
                : poData?.totalInWords;

        if (!parsedTotalInWords?.show) return null;

        return (
            <Box sx={{ mb: 2, p: 1, bgcolor: '#f9f9f9', borderRadius: 1, display: "flex", justifyContent: "start", gap: 1 }}>
                <Typography
                    variant="caption"
                    sx={{ color: templateConfig.colors.secondary }}
                >
                    {parsedTotalInWords.title || "Amount in Words"}:
                </Typography>

                <Typography
                    variant="body2"
                    sx={{
                        fontWeight: 'bold',
                        fontStyle: 'italic',
                        fontSize: '12px'
                    }}
                >
                    {parsedTotalInWords.value}
                </Typography>
            </Box>
        );
    };

    // 8. Totals Section
    const TotalsSection = () => {
        if (!totals) return null;
        const rows = [
            ["Amount", totals.amount],
            ["Discount", totals.discount],
            ["Extra Charges", totals.extra],
            ["CGST", totals.cgst],
            ["SGST", totals.sgst],
            ["IGST", totals.igst],
        ];
        return (
            <Box sx={{ display: "flex", justifyContent: isMobile ? "stretch" : "flex-end", mb: 2 }}>
                <Box sx={{ width: isMobile ? '100%' : 260, border: "1px solid #000" }}>
                    {rows.map((r, i) =>
                        Number(r[1]) > 0 && (
                            <Grid key={i} container sx={{ borderBottom: "1px solid #000" }}>
                                <Grid item xs={6} sx={{ p: "4px", borderRight: "1px solid #000" }}>
                                    <Typography fontSize={isIphoneCompact ? "10px" : "12px"}>{r[0]}</Typography>
                                </Grid>
                                <Grid item xs={6} sx={{ p: "4px", textAlign: "right" }}>
                                    <Typography fontSize={isIphoneCompact ? "10px" : "12px"}>{r[1]}</Typography>
                                </Grid>
                            </Grid>
                        )
                    )}
                    <Grid container>
                        <Grid item xs={6} sx={{ p: "4px", borderRight: "1px solid #000" }}>
                            <Typography fontSize={isIphoneCompact ? "10px" : "12px"} fontWeight={700}>Net Amount</Typography>
                        </Grid>
                        <Grid item xs={6} sx={{ p: "4px", textAlign: "right" }}>
                            <Typography fontSize={isIphoneCompact ? "10px" : "12px"} fontWeight={700}>{totals.net}</Typography>
                        </Grid>
                    </Grid>
                </Box>
            </Box>
        );
    };

    // 8.5 Product Information (Return Policy / COD / Warranty)
    const ProductInfoSection = () => {
        const catalogProductInfo = poData?.extra?.catalogProductInfo;
        if (!catalogProductInfo) return null;

        const { returnPolicy, returnPolicyDays, cashOnDelivery, warranty, warrantyValue, warrantyUnit } = catalogProductInfo;

        return (
            <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" sx={{ fontSize: '11px', fontWeight: 'bold', mb: 0.5 }}>
                    Product Information
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                    {returnPolicy && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <AssignmentReturnIcon sx={{ fontSize: 14, color: templateConfig.colors.primary }} />
                            <Typography variant="caption" sx={{ fontSize: '10px' }}>
                                Return Policy: {returnPolicyDays || 0} Day{Number(returnPolicyDays) === 1 ? '' : 's'}
                            </Typography>
                        </Box>
                    )}

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <LocalAtmIcon sx={{ fontSize: 14, color: templateConfig.colors.primary }} />
                        <Typography variant="caption" sx={{ fontSize: '10px' }}>
                            Cash on Delivery: {cashOnDelivery ? 'Available' : 'Not Available'}
                        </Typography>
                    </Box>

                    {warranty && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <VerifiedUserIcon sx={{ fontSize: 14, color: templateConfig.colors.primary }} />
                            <Typography variant="caption" sx={{ fontSize: '10px' }}>
                                Warranty: {warrantyValue} {warrantyUnit}{Number(warrantyValue) === 1 ? '' : 'S'}
                            </Typography>
                        </Box>
                    )}
                </Box>
            </Box>
        );
    };

    // 9. Terms  Section
    const TermsSection = () => (
        <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontSize: '11px', fontWeight: 'bold', mb: 0.5 }}>Terms & Conditions:</Typography>
            <Typography variant="caption" display="block" color="textSecondary" sx={{ fontSize: '10px' }}>
                <ol style={{ paddingLeft: 16 }}>
                    {Array.isArray(poData?.extra?.termsAndConditions?.items) &&
                        poData.extra.termsAndConditions.items.map((t, i) => (
                            <li key={i}>{t.text}</li>
                        ))
                    }
                </ol>
            </Typography>
        </Box>
    );

    // 10. Payment Terms
    const PaymentTermsSection = () => (
        <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontSize: '11px', fontWeight: 'bold', mb: 0.5 }}>Payment Terms:</Typography>
            <Typography variant="caption" display="block" color="textSecondary" sx={{ fontSize: '10px' }}>
                <ol style={{ paddingLeft: 16 }}>
                    {Array.isArray(poData?.extra?.paymentTerms?.items) &&
                        poData.extra.paymentTerms.items.map((t, i) => (
                            <li key={i}>{t.text}</li>
                        )) || "N/A"
                    }
                </ol>
            </Typography>
        </Box>
    );

    // 11. Additional Notes
    const AdditionalNotesSection = () => (
        <Box sx={{ mb: 2, p: 1, bgcolor: '#fff', border: '1px solid #eee', borderRadius: 1 }}>
            <Typography variant="subtitle2" sx={{ fontSize: '11px', fontWeight: 'bold', mb: 0.5 }}>Additional Notes</Typography>
            <Typography variant="caption" display="block" color="textSecondary" sx={{ fontSize: '10px' }}>
                <ol style={{ paddingLeft: 16 }}>
                    {Array.isArray(poData?.extra?.notes?.items) &&
                        poData.extra.notes.items.map((t, i) => (
                            <li key={i}>{t.text}</li>
                        ))
                    }
                </ol>
            </Typography>
        </Box>
    );

    // 12. Attachments
    const AttachmentsSection = () => (
        <Box sx={{ mb: 2, p: 1, bgcolor: '#FFF5F2', border: '1px dashed #1976d2', borderRadius: 1 }}>
            <Typography variant="subtitle2" sx={{ fontSize: '11px', fontWeight: 'bold', color: '#1976d2' }}>Attachments</Typography>
            {poData?.extra?.attachment?.path && (
                <img
                    src={`${API_BASE}/${poData.extra.attachment.path.replace(/^\/?/, "")}`}
                    height={50}
                    alt="sign"
                    crossOrigin="anonymous"
                    style={{ marginTop: "4px" }}
                />
            )}
        </Box>
    );

    // 13. Additional Info
    const AdditionalInfoSection = () => (
        <Box sx={{ mb: 2 }}>
            <Typography
                variant="subtitle2"
                sx={{ fontSize: '11px', fontWeight: 'bold', mb: 0.5 }}
            >
                Additional Information
            </Typography>

            <Typography
                variant="caption"
                display="block"
                color="textSecondary"
                sx={{ fontSize: '10px' }}
            >
                <ul style={{ paddingLeft: 16, margin: 0 }}>
                    {Array.isArray(poData?.extra?.additionalInfo) &&
                        poData.extra.additionalInfo.map((info, i) => (
                            <li key={i}>
                                <strong>{info.label}:</strong> {info.value}
                            </li>
                        ))}
                </ul>
            </Typography>
        </Box>

    );

    // 14. Footer / Signature
    const SignatureSection = () => (
        <Box sx={{ mt: 4, textAlign: 'right' }}>
            <Box sx={{ display: 'inline-block', textAlign: 'center' }}>

                <Typography fontWeight={600} color={"#09a2db"} fontSize={"14px"}>Authorised Signatory</Typography>
                {poData?.extra?.signature?.path && (
                    <img
                        src={`${API_BASE}/${poData?.extra?.signature?.path?.replace(/^\/?/, "")}`}
                        height={50}
                        alt="sign"
                        crossOrigin="anonymous"
                        style={{ marginTop: "4px" }}
                    />
                )}

                <Box sx={{ borderBottom: '1px solid #000', width: 150, mb: 1, height: 40 }} />
            </Box>
        </Box>
    );

    const renderSectionComponent = (id) => {
        switch (id) {
            case 'header': return <HeaderSection />;
            case 'release_order': return <ReleaseOrderSection />;
            case 'order_date': return <OrderDateSection />;
            case 'order_by': return <OrderBySection />;
            case 'order_to': return <OrderToSection />;
            case 'items': return <ItemsTableSection />;
            case 'amount_in_words': return <AmountInWordsSection />;
            case 'totals': return <TotalsSection />;
            case 'product_info': return <ProductInfoSection />;
            case 'additional_notes': return <AdditionalNotesSection />;
            case 'attachments': return <AttachmentsSection />;
            case 'additional_info': return <AdditionalInfoSection />;
            case 'terms': return <TermsSection />;
            case 'payment_terms': return <PaymentTermsSection />;
            case 'signature': return <SignatureSection />;
            default: return null;
        }
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, minHeight: '100vh', bgcolor: '#e0e0e0' }}>
            {/* --- SIDEBAR CONTROLS --- */}
            <Paper
                sx={{
                    width: { xs: '100%', md: 350 },
                    p: { xs: isIphoneCompact ? 1.5 : 2, md: 3 },
                    overflowY: { xs: 'visible', md: 'auto' },
                    zIndex: 2,
                    order: { xs: 2, md: 1 }
                }}
                elevation={4}
            >
                <Typography variant="h6" gutterBottom fontWeight="bold"
                    fontSize={{ xs: isIphoneCompact ? '14px' : '16px', md: '20px' }}>
                    Customize Template
                </Typography>

                <Box sx={{ mb: isIphoneCompact ? 2 : 4 }}>
                    <Typography variant="subtitle2" color="textSecondary" sx={{ mb: 1, fontSize: isIphoneCompact ? '11px' : '13px' }}>
                        THEME COLORS
                    </Typography>
                    <Grid container spacing={isIphoneCompact ? 1 : 2}>
                        <Grid item xs={isIphoneCompact ? 6 : 12}>
                            <TextField
                                label="Primary Color"
                                type="color"
                                fullWidth
                                value={templateConfig.colors.primary}
                                onChange={(e) => handleColorChange('primary', e.target.value)}
                                size="small"
                            />
                        </Grid>
                        <Grid item xs={isIphoneCompact ? 6 : 12}>
                            <TextField
                                label="Secondary Color"
                                type="color"
                                fullWidth
                                value={templateConfig.colors.secondary}
                                onChange={(e) => handleColorChange('secondary', e.target.value)}
                                size="small"
                            />
                        </Grid>
                    </Grid>
                </Box>

                <Box sx={{ mb: isIphoneCompact ? 2 : 4 }}>
                    <Typography variant="subtitle2" color="textSecondary" sx={{ mb: 1, fontSize: isIphoneCompact ? '11px' : '13px' }}>
                        FONT FAMILY
                    </Typography>
                    <TextField
                        select
                        fullWidth
                        size="small"
                        value={templateConfig.font || 'Inter'}
                        onChange={(e) => setTemplateConfig(prev => ({ ...prev, font: e.target.value }))}
                        SelectProps={{ native: true }}
                    >
                        <option value="Inter">Inter</option>
                        <option value="Roboto">Roboto</option>
                        <option value="Poppins">Poppins</option>
                        <option value="Open Sans">Open Sans</option>
                        <option value="Arial">Arial</option>
                        <option value="Verdana">Verdana</option>
                        <option value="Times New Roman">Times New Roman</option>
                    </TextField>
                </Box>

                <Box sx={{ mb: isIphoneCompact ? 2 : 4 }}>
                    <Typography variant="subtitle2" color="textSecondary" sx={{ mb: 1, fontSize: isIphoneCompact ? '11px' : '13px' }}>
                        SECTIONS (Visibility & Width)
                    </Typography>
                    {templateConfig.sections.map((section) => (
                        <Box key={section.id} sx={{ mb: isIphoneCompact ? 1 : 2, pb: isIphoneCompact ? 0.5 : 1, borderBottom: '1px solid #eee' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                                <Typography variant="body2" sx={{ fontSize: isIphoneCompact ? '10px' : '13px', fontWeight: 500 }}>{section.label}</Typography>
                                <Switch
                                    size="small"
                                    checked={section.visible}
                                    onChange={() => toggleVisibility(section.id)}
                                />
                            </Box>

                            {/* Width Control - Only if visible */}
                            {section.visible && (
                                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.5 }}>
                                    <ToggleButtonGroup
                                        value={section.width}
                                        exclusive
                                        onChange={(e, val) => handleWidthChange(section.id, val)}
                                        size="small"
                                        sx={{ height: isIphoneCompact ? 20 : 24 }}
                                    >
                                        <ToggleButton value={50} aria-label="Half Width" sx={{ fontSize: isIphoneCompact ? 8 : 10, px: 1 }}>
                                            <ViewColumn fontSize="inherit" sx={{ mr: 0.5 }} /> Half
                                        </ToggleButton>
                                        <ToggleButton value={100} aria-label="Full Width" sx={{ fontSize: isIphoneCompact ? 8 : 10, px: 1 }}>
                                            <ViewStream fontSize="inherit" sx={{ mr: 0.5 }} /> Full
                                        </ToggleButton>
                                    </ToggleButtonGroup>
                                </Box>
                            )}
                        </Box>
                    ))}
                </Box>

                <Box>
                    <Button
                        variant="contained"
                        fullWidth
                        size={isIphoneCompact ? 'small' : 'large'}
                        onClick={handleSaveToDesign}
                    >
                        Download your PO
                    </Button>
                </Box>
            </Paper>

            {/* --- PREVIEW CANVAS --- */}
            <Box
                sx={{
                    flex: 1,
                    p: { xs: isIphoneCompact ? 1 : 2, sm: 3, md: 4 },
                    overflowY: 'auto',
                    display: 'flex',
                    justifyContent: 'center',
                    order: { xs: 1, md: 2 }
                }}
            >
                <Paper
                    elevation={3}
                    sx={{
                        width: isMobile ? '100%' : '210mm',
                        minHeight: isMobile ? 'auto' : '297mm',
                        p: isIphoneCompact ? '6mm' : isMobile ? '10mm' : '15mm',
                        bgcolor: templateConfig.colors.background,
                        color: templateConfig.colors.text,
                        transform: isMobile ? 'scale(1)' : 'scale(1)',
                        transformOrigin: 'top center',
                        fontFamily: '"Helvetica", "Arial", sans-serif',
                        fontSize: isIphoneCompact ? '10px' : '12px',
                        overflowX: 'auto'
                    }}
                >
                    <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={handleDragEnd}
                    >
                        <SortableContext
                            items={templateConfig.sections.map(s => s.id)}
                            strategy={rectSortingStrategy} // Use rect strategy for Grid layout interactions
                        >
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: isIphoneCompact ? '6px' : '10px' }}>
                                {templateConfig.sections.map((section) => (
                                    <SortableSection
                                        key={section.id}
                                        id={section.id}
                                        visible={section.visible}
                                        width={isMobile ? 100 : section.width}
                                        component={renderSectionComponent(section.id)}
                                    />
                                ))}
                            </Box>
                        </SortableContext>
                    </DndContext>
                </Paper>
            </Box>
            {generatePdfNow && (
                <Box
                    ref={pdfRef}
                    sx={{
                        background: "#fff",
                        padding: "12mm",   // controlled padding
                        width: "210mm",    // exact A4 width
                        minHeight: "297mm",
                        boxSizing: "border-box"
                    }}
                >
                    <PreviewContent
                        templateConfig={templateConfig}
                        renderSectionComponent={renderSectionComponent}
                    />
                </Box>
            )}

        </Box>

    );
};

export default UserDefinedTemplate;
