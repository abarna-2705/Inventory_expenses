import React from "react";
import {
    TextField, Grid, Button, FormControl, InputLabel,
    Select, MenuItem, Typography, Divider,
    FormLabel,
    RadioGroup,
    FormControlLabel,
    Radio,
    Box,
    Checkbox,
    IconButton,
    Table,
    TableBody,
    TableRow,
    TableCell,
    TableHead,
    Collapse,
    Snackbar,
    Alert
} from "@mui/material";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { ISO_CURRENCIES } from "./currencies";
import { COUNTRY_LOCALES } from "../pages/locale";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions
} from "@mui/material";
import { Visibility, VisibilityOff, Add, Close as CloseIcon } from "@mui/icons-material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import api from "../services/api";
import DeleteIcon from "@mui/icons-material/Delete";
import {
    fetchPurchaseRequestApprovers
} from '../store/slices/procurementSlice';
import CustomTailwindSelect from "../components/CustomTailwindSelect";


const DECIMAL_MAP = {
    default: null,
    "99": 0,
    "99.0": 1,
    "99.00": 2,
    "99.000": 3,
    "99.0000": 4,
};

function FormateSection({
    numberFormat,
    setNumberFormat, // <-- add this
    onColumnsUpdate,  // Add this
    initialColumns
}) {
    const [currency, setCurrency] = useState("INR");
    const [currencies, setCurrencies] = useState([]);
    const [numberFormatDialogOpen, setNumberFormatDialogOpen] = useState(false);
    const [format, setFormat] = useState("india");
    const [selectedLocale, setSelectedLocale] = useState("");
    const [decimalOption, setDecimalOption] = useState("default");
    const [applyQuantity, setApplyQuantity] = useState(false);
    const [applyRate, setApplyRate] = useState(false);
    const [customSymbol, setCustomSymbol] = useState("");
    const [currencySymbol, setCurrencySymbol] = useState("₹");
    const [deleteColumnDialogOpen, setDeleteColumnDialogOpen] = useState(false);
    const [columnToDelete, setColumnToDelete] = useState(null);

    const [open, setOpen] = useState(false);
    const [columns, setColumns] = useState(initialColumns || []);
    const isFetchingColumns = useRef(false);

    const [showSuccess, setShowSuccess] = useState(false);
    const [showError, setShowError] = useState(false);
    const [expandedFormulaRows, setExpandedFormulaRows] = useState({});

    useEffect(() => {
        if (initialColumns && initialColumns.length > 0) {
            setColumns(initialColumns);
        } else if (columns.length === 0) {
            fetchColumns();
        }
    }, [initialColumns]);

    const fetchColumns = useCallback(async () => {
        if (isFetchingColumns.current) return;
        isFetchingColumns.current = true;
        try {
            const res = await api.get("/purchaseOrderField/get_columns");
            if (res.data?.columns) setColumns(res.data.columns);
        } catch (err) {
            console.error("Error fetching columns in FormateSection:", err);
        } finally {
            isFetchingColumns.current = false;
        }
    }, []);

    const handleAddColumn = () => {
        setColumns([
            ...columns,
            {
                column_name: "",
                column_type: "Number",
                formula: "",
                hidden_status: false,
            },
        ]);
    };

    const handleUpdateColumn = async (col) => {
        try {
            await api.put(
                `/purchaseOrderField/update_column/${col.id}`,
                {
                    column_name: col.column_name,
                    column_type: col.column_type,
                    formula: col.formula,
                    hidden_status: col.hidden_status,
                }
            );
        } catch (err) {
            console.error(err);
            setShowError(true);
        }
    };

    const handleDeleteColumn = (col, index) => {
        setColumnToDelete({ col, index });
        setDeleteColumnDialogOpen(true);
    };

    const handleConfirmDeleteColumn = async () => {
        if (!columnToDelete) return;
        const { col, index } = columnToDelete;
        try {
            await api.delete(
                `/purchaseOrderField/delete_column/${col.id}`
            );
            setColumns(prev => prev.filter((_, i) => i !== index));
            fetchPurchaseRequestApprovers();
        } catch (err) {
            console.error(err);
            setShowError(true);
        } finally {
            setDeleteColumnDialogOpen(false);
            setColumnToDelete(null);
        }
    };

    const handleCancelDeleteColumn = () => {
        setDeleteColumnDialogOpen(false);
        setColumnToDelete(null);
    };

    const handleColumnChange = (index, field, value) => {
        const updated = [...columns];
        updated[index][field] = value;

        if (field === "column_type") {
            setExpandedFormulaRows((prev) => ({
                ...prev,
                [index]: value === "Formula",
            }));
        }

        setColumns(updated);
    };

    const handleToggleFormulaRow = (index) => {
        setExpandedFormulaRows((prev) => ({
            ...prev,
            [index]: !prev[index],
        }));
    };

    const handleToggleHidden = async (index) => {
        const updated = { ...columns[index] };
        updated.hidden_status = !updated.hidden_status;

        setColumns(prev => {
            const copy = [...prev];
            copy[index] = updated;
            return copy;
        });

        if (updated.id) {
            await api.put(
                `/purchaseOrderField/update_column/${updated.id}`,
                updated
            );
        }
    };

    // Fixed columns always have these refs
    const FIXED_COLS = [
        { ref: "A1", field: "quantity", label: "Quantity" },
        { ref: "B1", field: "unit_price", label: "Unit Price" },
        { ref: "C1", field: "gst", label: "GST" },
    ];

    // Give dynamic cols their Excel-style ref (D1, E1, ...)
    const getDynamicRef = (index) => {
        const letter = String.fromCharCode(68 + index); // D=68
        return `${letter}1`;
    };

    // Build full ref→fieldName map
    const buildRefMap = (cols) => {
        const map = {};
        FIXED_COLS.forEach(f => { map[f.ref] = f.field; });
        cols.forEach((col, i) => { map[getDynamicRef(i)] = col.column_name; });
        return map;
    };

    // Translate A1-style formula → field-name formula
    const translateFormula = (formula, cols) => {
        const refMap = buildRefMap(cols);
        // Replace all cell refs (e.g. A1, B1, D1) sorted longest-first to avoid partial matches
        const refs = Object.keys(refMap).sort((a, b) => b.length - a.length);
        let translated = formula;
        refs.forEach(ref => {
            translated = translated.replace(new RegExp(ref, "g"), refMap[ref]);
        });
        return translated;
    };


    const handleSaveColumns = async () => {
        try {
            await Promise.all(
                columns.map(col =>
                    col.id
                        ? handleUpdateColumn({
                            ...col,
                            formula: col.column_type === "Formula"
                                ? translateFormula(col.formula || "", columns)
                                : col.formula,
                        })
                        : api.post("/purchaseOrderField/edit_column_formula", {
                            columns: [{
                                ...col,
                                formula: col.column_type === "Formula"
                                    ? translateFormula(col.formula || "", columns)
                                    : col.formula,
                            }],
                        })
                )
            );

            setShowSuccess(true);
            if (onColumnsUpdate) onColumnsUpdate();
            fetchPurchaseRequestApprovers();
            setOpen(false);
        } catch (err) {
            console.error(err);
            setShowError(true);
        }
    };


    const previewAmount = 12345678.9;

    const openNumberFormatDialog = () => {
        setNumberFormatDialogOpen(true);
    }

    useEffect(() => {
        setCurrencies(getCurrenciesWithSymbols());
    }, []);

    const getCurrenciesWithSymbols = () => {
        const displayNames = new Intl.DisplayNames(["en"], {
            type: "currency",
        });

        return ISO_CURRENCIES.map((code) => {
            try {
                const symbol = new Intl.NumberFormat("en", {
                    style: "currency",
                    currency: code,
                    currencyDisplay: "symbol",
                })
                    .formatToParts(1)
                    .find((p) => p.type === "currency")?.value;

                const name = displayNames.of(code);

                return {
                    code,
                    symbol,
                    name,
                    label: `${name} (${code}, ${symbol})`,
                };
            } catch {
                return null;
            }
        }).filter(Boolean);
    };

    const handleNumberFormat = () => {
        openNumberFormatDialog();

    }

    const previewSymbol =
        customSymbol?.trim()
            ? customSymbol
            : currencySymbol;

    // Get display names
    const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
    const languageNames = useMemo(() => {
        if (!selectedLocale) return null; // no language names yet
        try {
            return new Intl.DisplayNames([selectedLocale], { type: "language" });
        } catch (e) {
            console.error("Invalid locale:", selectedLocale);
            return null;
        }
    }, [selectedLocale]);


    const formatPreview = (locale, currency) => {
        try {
            return new Intl.NumberFormat(locale, {
                style: "currency",
                currency,
                currencyDisplay: "symbol",
            }).format(12345679);
        } catch {
            // fallback: just number formatting if currency invalid for locale
            return new Intl.NumberFormat(locale).format(12345679);
        }
    };

    useEffect(() => {
        if (COUNTRY_LOCALES[selectedLocale]) {
            setCurrency(COUNTRY_LOCALES[selectedLocale]);
        }
    }, [selectedLocale]);

    const getFractionDigits = (decimalOption) => {
        switch (decimalOption) {
            case "99": return 0;
            case "99.0": return 1;
            case "99.00": return 2;
            case "99.000": return 3;
            case "99.0000": return 4;
            default: return 0; // default → no override
        }
    };

    const formatNumber = ({
        value,
        locale,
        currency = "INR",
        decimalOption,
    }) => {
        const fractionDigits = getFractionDigits(decimalOption);

        const options = {
            style: "currency",
            currency,
        };

        if (fractionDigits !== null) {
            options.minimumFractionDigits = fractionDigits;
            options.maximumFractionDigits = fractionDigits;
        }

        return new Intl.NumberFormat(locale, options).format(value);
    };



    return (
        <>
            <Grid container spacing={2} alignItems="flex-end">
                {/* <Grid item xs={3}>
                    <Button variant="outlined" sx={{
                        width: "250px"
                    }}>Configure GST</Button>
                </Grid> */}
                <Grid item xs={12} sm={6} md={3}>
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
                        Currency
                    </Typography>
                    <FormControl fullWidth>
                        <CustomTailwindSelect
                            value={currency}
                            label="Select Currency"
                            options={currencies.map(c => ({ value: c.code, label: c.label }))}
                            onChange={(e) => {
                                const selected = currencies.find(
                                    (c) => c.code === e.target.value
                                );
                                setCurrency(selected.code);
                                setCurrencySymbol(selected.symbol);
                            }}
                        />
                    </FormControl>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <Button
                        variant="outlined"
                        fullWidth
                        sx={{
                            height: '42px',
                            minWidth: { md: "250px" },
                            fontSize: { xs: '0.75rem', sm: '0.875rem' }
                        }}
                        onClick={handleNumberFormat}
                    >
                        Number and Currency format
                    </Button>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <Button
                        variant="outlined"
                        fullWidth
                        sx={{
                            height: '42px',
                            minWidth: { md: "250px" },
                            fontSize: { xs: '0.75rem', sm: '0.875rem' }
                        }}
                        onClick={() => setOpen(true)}
                    >
                        Edit Columns / Formulas
                    </Button>
                </Grid>
            </Grid>

            <Dialog open={numberFormatDialogOpen} onClose={() => setNumberFormatDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    Number and Currency Format
                    <IconButton
                        aria-label="close"
                        onClick={() => setNumberFormatDialogOpen(false)}
                        sx={{ color: (theme) => theme.palette.grey[500] }}
                    >
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <Divider sx={{ my: 0 }} />
                <DialogContent>
                    <Typography>Change Your Number currency</Typography>
                    <FormControl component="fieldset" sx={{ mt: 2 }} fullWidth >
                        <FormLabel component="legend" sx={{ mb: 1 }}>
                            Select the current formatting
                        </FormLabel>

                        <RadioGroup
                            value={format}
                            onChange={(e) => setFormat(e.target.value)}
                        >
                            {/* INDIA */}
                            <FormControlLabel
                                value="india"
                                control={<Radio />}
                                sx={{
                                    marginY: "15px",
                                    border: "1px dotted #6366f1",
                                    padding: "10px",
                                    borderRadius: "10px"
                                }}
                                label={
                                    <Box>
                                        <Typography fontWeight={500}>
                                            {formatWithSymbol({
                                                value: previewAmount,
                                                locale: "en-IN",
                                                currency: "INR",
                                                decimalOption,
                                                symbol: previewSymbol,
                                            })}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            India – English (Lakhs)
                                        </Typography>
                                    </Box>
                                }
                            />

                            {/* US */}
                            <FormControlLabel
                                value="us"
                                control={<Radio />}
                                sx={{
                                    marginY: "15px",
                                    border: "1px dotted #6366f1",
                                    padding: "10px",
                                    borderRadius: "10px"
                                }}
                                label={
                                    <Box>
                                        <Typography fontWeight={500}>
                                            {formatWithSymbol({
                                                value: previewAmount,
                                                locale: "en-US",
                                                currency: "INR",
                                                decimalOption,
                                                symbol: previewSymbol,
                                            })}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            United States – English (Millions)
                                        </Typography>
                                    </Box>
                                }
                            />

                            {/* 🔥 CUSTOM / LIVE PREVIEW */}
                            {selectedLocale && (
                                <FormControlLabel
                                    value="custom"
                                    control={<Radio />}
                                    sx={{
                                        marginY: "15px",
                                        border: "1px dotted #22c55e",
                                        padding: "10px",
                                        borderRadius: "10px",
                                        backgroundColor: "#f0fdf4",
                                    }}
                                    label={
                                        <Box>
                                            <Typography fontWeight={500}>
                                                {formatWithSymbol({
                                                    value: previewAmount,
                                                    locale: selectedLocale,
                                                    decimalOption,
                                                    symbol: previewSymbol,
                                                })}
                                            </Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                Custom – {selectedLocale}
                                            </Typography>
                                        </Box>
                                    }
                                />
                            )}
                        </RadioGroup>

                    </FormControl>
                    {/* ---------- COUNTRY SELECT ---------- */}
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 1, fontWeight: 500 }}>
                        Select Country Format
                    </Typography>
                    <FormControl fullWidth>
                        <CustomTailwindSelect
                            value={selectedLocale}
                            label="Select Country Format"
                            options={COUNTRY_LOCALES.map((item) => {
                                const countryName = countryNames.of(item.countryCode);
                                const nativeLanguage = new Intl.DisplayNames([item.locale], { type: "language" }).of(item.languageCode);
                                const label = `${countryName} – ${languageNames ? languageNames.of(item.languageCode) : "--"} (${nativeLanguage})`;
                                return { value: item.locale, label };
                            })}
                            onChange={(e) => setSelectedLocale(e.target.value)}
                        />
                    </FormControl>

                    <FormControl component="fieldset" sx={{ mt: 2 }} fullWidth >
                        <Box sx={{ mt: 2 }}>
                            {/* ---------- DECIMAL RADIO OPTIONS ---------- */}
                            <FormControl component="fieldset" fullWidth>
                                <FormLabel component="legend" sx={{ mb: 1 }}>
                                    Select Decimal Digits
                                </FormLabel>

                                <RadioGroup
                                    value={decimalOption}
                                    onChange={(e) => setDecimalOption(e.target.value)}
                                >
                                    <Grid container spacing={2}>
                                        {/* First row: 3 radio buttons */}
                                        <Grid item xs={4}>
                                            <FormControlLabel
                                                value="default"
                                                control={<Radio />}
                                                label="Default"
                                            />
                                        </Grid>
                                        <Grid item xs={4}>
                                            <FormControlLabel
                                                value="99"
                                                control={<Radio />}
                                                label="99"
                                            />
                                        </Grid>
                                        <Grid item xs={4}>
                                            <FormControlLabel
                                                value="99.0"
                                                control={<Radio />}
                                                label="99.0"
                                            />
                                        </Grid>

                                        {/* Second row: 3 radio buttons */}
                                        <Grid item xs={4}>
                                            <FormControlLabel
                                                value="99.00"
                                                control={<Radio />}
                                                label="99.00"
                                            />
                                        </Grid>
                                        <Grid item xs={4}>
                                            <FormControlLabel
                                                value="99.000"
                                                control={<Radio />}
                                                label="99.000"
                                            />
                                        </Grid>
                                        <Grid item xs={4}>
                                            <FormControlLabel
                                                value="99.0000"
                                                control={<Radio />}
                                                label="99.0000"
                                            />
                                        </Grid>
                                    </Grid>
                                </RadioGroup>
                            </FormControl>

                            {/* ---------- APPLY ROUND-OFF CHECKBOXES ---------- */}
                            <Box sx={{ mt: 3 }}>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={applyQuantity}
                                            onChange={(e) => setApplyQuantity(e.target.checked)}
                                        />
                                    }
                                    label="Apply Round-off to Quantity"
                                />

                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={applyRate}
                                            onChange={(e) => setApplyRate(e.target.checked)}
                                        />
                                    }
                                    label="Apply Round-off to Rate"
                                    sx={{ ml: 3 }} // small left spacing
                                />
                            </Box>
                        </Box>
                    </FormControl>

                    <Grid>
                        <FormLabel component="legend" sx={{ mb: 1, mt: 2 }}>
                            Add Custom Currency Symbol
                        </FormLabel>

                        <TextField
                            size="small"
                            value={customSymbol}
                            placeholder="₹ $ € ¥"
                            onChange={(e) => {
                                const value = e.target.value;

                                // Allow ONLY symbols (no letters or digits)
                                const symbolOnly = value.replace(/[A-Za-z0-9]/g, "");

                                setCustomSymbol(value);
                            }}
                            inputProps={{
                                maxLength: 3, // optional (₹ or USD-like symbols)
                            }}
                            sx={{ mt: 1, width: "120px" }}
                        />
                    </Grid>

                </DialogContent>
                <DialogActions>
                    <Button
                        variant="contained"
                        onClick={() => {
                            let finalLocale = "en-IN";

                            if (format === "india") finalLocale = "en-IN";
                            if (format === "us") finalLocale = "en-US";
                            if (format === "custom") finalLocale = selectedLocale || "en-IN";

                            setNumberFormat({
                                format,
                                locale: finalLocale,
                                currency,
                                decimalOption,
                                currencySymbol,   // from dropdown
                                customSymbol,     // from input
                            });

                            setNumberFormatDialogOpen(false);
                        }}
                    >
                        Save Changes
                    </Button>

                    <Button onClick={() => setNumberFormatDialogOpen(false)}>Close</Button>
                </DialogActions>
            </Dialog>

            <Dialog
                open={deleteColumnDialogOpen}
                onClose={handleCancelDeleteColumn}
                maxWidth="xs"
                fullWidth
                PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
            >
                <DialogTitle sx={{ fontWeight: 700 }}>Delete Column</DialogTitle>
                <DialogContent>
                    <Typography>
                        Delete column <strong>"{columnToDelete?.col?.column_name || 'this column'}"</strong> permanently? This cannot be undone.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={handleCancelDeleteColumn}>Cancel</Button>
                    <Button variant="contained" color="error" onClick={handleConfirmDeleteColumn}>
                        Delete
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={showSuccess}
                autoHideDuration={3000}
                onClose={() => setShowSuccess(false)}
                anchorOrigin={{ vertical: "top", horizontal: "right" }}
            >
                <Alert
                    onClose={() => setShowSuccess(false)}
                    severity="success"
                    sx={{ width: "100%" }}
                >
                    Columns saved successfully!
                </Alert>
            </Snackbar>

            <Snackbar
                open={showError}
                autoHideDuration={3000}
                onClose={() => setShowError(false)}
                anchorOrigin={{ vertical: "top", horizontal: "right" }}
            >
                <Alert
                    onClose={() => setShowError(false)}
                    severity="error"
                    sx={{ width: "100%" }}
                >
                    Failed to save columns!
                </Alert>
            </Snackbar>

            {/* Edit column formula dialog  */}
            <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                        Customize Columns & Formulas
                        <div style={{ fontSize: "12px", color: "#666" }}>
                            Create/edit columns, customize formulas, make private columns visible to you, but not to clients, make hidden columns (hidden to both you & your clients)
                        </div>
                    </Box>
                    <IconButton
                        aria-label="close"
                        onClick={() => setOpen(false)}
                        sx={{ color: (theme) => theme.palette.grey[500] }}
                    >
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>

                <DialogContent>
                    <Button startIcon={<Add />} onClick={handleAddColumn} variant="contained" sx={{ mb: 2 }}>
                        Add Custom Field
                    </Button>

                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Ref</TableCell>
                                <TableCell>Column Name</TableCell>
                                <TableCell>Type</TableCell>
                                <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }}>Formula (Excel style, e.g. A1*B1)</TableCell>
                                <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }}>Action</TableCell>
                                <TableCell sx={{ display: { xs: "table-cell", sm: "none" }, width: 40 }} />
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {/* Fixed cols (read-only info rows) */}
                            {FIXED_COLS.map(fc => (
                                <TableRow key={fc.ref} sx={{ bgcolor: "#f9fbe7" }}>
                                    <TableCell sx={{ fontWeight: 700, color: "#6366f1" }}>{fc.ref}</TableCell>
                                    <TableCell sx={{ color: "text.secondary" }}>{fc.label}</TableCell>
                                    <TableCell sx={{ color: "text.secondary" }}>Fixed</TableCell>
                                    <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }} />
                                    <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }} />
                                    <TableCell sx={{ display: { xs: "table-cell", sm: "none" } }} />
                                </TableRow>
                            ))}
                            {columns.map((col, index) => {
                                const isFormulaType = col.column_type === "Formula";
                                const isExpanded = !!expandedFormulaRows[index] || isFormulaType;

                                return (
                                    <React.Fragment key={index}>
                                        <TableRow>
                                            <TableCell sx={{ fontWeight: 700, color: "#6366f1", minWidth: 40 }}>
                                                {getDynamicRef(index)}
                                            </TableCell>
                                            <TableCell>
                                                <TextField
                                                    fullWidth
                                                    value={col.column_name}
                                                    onChange={(e) => handleColumnChange(index, "column_name", e.target.value)}
                                                />
                                            </TableCell>

                                            <TableCell>
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                                    <Box sx={{ minWidth: 120, flex: 1 }}>
                                                        <CustomTailwindSelect
                                                            value={col.column_type}
                                                            options={[
                                                                { value: "Number", label: "Number" },
                                                                { value: "Currency", label: "Currency" },
                                                                { value: "Formula", label: "Formula" }
                                                            ]}
                                                            onChange={(e) => handleColumnChange(index, "column_type", e.target.value)}
                                                            maxHeight={200}
                                                        />
                                                    </Box>
                                                    <IconButton
                                                        size="small"
                                                        sx={{ display: { xs: "inline-flex", sm: "none" } }}
                                                        onClick={() => handleToggleFormulaRow(index)}
                                                    >
                                                        {isExpanded ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
                                                    </IconButton>
                                                </Box>
                                            </TableCell>

                                            <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }}>
                                                {isFormulaType && (
                                                    <TextField
                                                        fullWidth
                                                        value={col.formula}
                                                        placeholder="e.g. A1*B1+D1  (A1=Qty, B1=Unit Price, C1=GST, D1=first custom col)"
                                                        onChange={(e) => handleColumnChange(index, "formula", e.target.value)}
                                                    />
                                                )}
                                            </TableCell>

                                            <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }}>
                                                <IconButton onClick={() => handleToggleHidden(index)}>
                                                    {col.hidden_status ? <VisibilityOff /> : <Visibility />}
                                                </IconButton>
                                                <IconButton
                                                    color="error"
                                                    onClick={() => handleDeleteColumn(col, index)}
                                                >
                                                    <DeleteIcon />
                                                </IconButton>
                                            </TableCell>

                                            <TableCell sx={{ display: { xs: "table-cell", sm: "none" } }} />
                                        </TableRow>

                                        <TableRow sx={{ display: { xs: "table-row", sm: "none" } }}>
                                            <TableCell colSpan={6} sx={{ py: 0, px: 1.5, borderBottom: "1px solid #e5e7eb" }}>
                                                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                                                    <Box sx={{ py: 1.5, display: "grid", gap: 1.5 }}>
                                                        <Typography variant="caption" sx={{ fontWeight: 700, color: "#475569" }}>
                                                            Formula (Excel style)
                                                        </Typography>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            disabled={!isFormulaType}
                                                            value={col.formula || ""}
                                                            placeholder={isFormulaType ? "e.g. A1*B1+D1" : "Choose Type = Formula to enter expression"}
                                                            onChange={(e) => handleColumnChange(index, "formula", e.target.value)}
                                                        />

                                                        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
                                                            <IconButton size="small" onClick={() => handleToggleHidden(index)}>
                                                                {col.hidden_status ? <VisibilityOff /> : <Visibility />}
                                                            </IconButton>
                                                            <IconButton
                                                                size="small"
                                                                color="error"
                                                                onClick={() => handleDeleteColumn(col, index)}
                                                            >
                                                                <DeleteIcon />
                                                            </IconButton>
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
                </DialogContent>

                <DialogActions>
                    <Button onClick={() => setOpen(false)}>Cancel</Button>
                    <Button variant="contained" onClick={handleSaveColumns}>
                        Save
                    </Button>
                </DialogActions>
            </Dialog>
        </>

    );
}

export const formatWithSymbol = ({
    value,
    locale,
    decimalOption,
    symbol,
}) => {
    const safeSymbol = symbol || "₹"; // fallback
    const safeLocale = locale || "en-IN"; // fallback locale

    const fractionMap = {
        "99": 0,
        "99.0": 1,
        "99.00": 2,
        "99.000": 3,
        "99.0000": 4,
    };

    const digits = fractionMap[decimalOption] ?? 0;

    try {
        const formatter = new Intl.NumberFormat(safeLocale, {
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
        });

        return `${safeSymbol}${formatter.format(value)}`;
    } catch (err) {
        console.error("Invalid locale passed to formatWithSymbol:", safeLocale, err);
        // fallback to raw number with symbol
        return `${safeSymbol}${value}`;
    }
};



export default FormateSection;
