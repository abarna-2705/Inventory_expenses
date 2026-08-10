import { useEffect, useState } from 'react';
import {
    Box,
    Typography,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    CircularProgress,
    Alert,
    Chip,
    TextField,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Tooltip
} from '@mui/material';
import { authAPI } from '../services/api';
import { Search as SearchIcon, Edit2 as EditIcon, Trash2 as DeleteIcon, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import SupplierPageHeader from '../components/Supplier/SupplierPageHeader';

const SupplierPriceQuotes = () => {
    const [quotes, setQuotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Edit Dialog State
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [selectedQuote, setSelectedQuote] = useState(null);
    const [editFormData, setEditFormData] = useState({
        quotePrice: 0,
        gst: 0,
        totalAmount: 0,
        description: ''
    });

    const fetchQuotes = async () => {
        try {
            setLoading(true);
            const response = await authAPI.getSupplierPRQuotes();
            if (response.data.success) {
                setQuotes(response.data.data.quotes || []);
            } else {
                setError(response.data.message || 'Failed to fetch quotes');
            }
        } catch (err) {
            console.error('Error fetching supplier quotes:', err);
            setError(err.response?.data?.message || 'Error connecting to server.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQuotes();
    }, []);

    const filteredQuotes = quotes.filter((q) => {
        const matchesSearch =
            q.purchaseRequest?.prNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            q.item?.itemDescription?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesSearch;
    });

    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [pendingDeleteId, setPendingDeleteId] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const handleDeleteQuote = (id) => {
        setPendingDeleteId(id);
        setDeleteConfirmOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!pendingDeleteId) return;
        setIsDeleting(true);
        try {
            const response = await authAPI.deleteSupplierQuote(pendingDeleteId);
            if (response.data.success) {
                setQuotes(quotes.filter(q => q.id !== pendingDeleteId));
            }
        } catch (err) {
            console.error('Error deleting quote:', err);
            setError(err.response?.data?.message || 'Failed to delete quote');
        } finally {
            setIsDeleting(false);
            setDeleteConfirmOpen(false);
            setPendingDeleteId(null);
        }
    };

    const handleCancelDelete = () => {
        setDeleteConfirmOpen(false);
        setPendingDeleteId(null);
    };

    const handleEditQuote = (quote) => {
        setSelectedQuote(quote);
        setEditFormData({
            quotePrice: Number(quote.quotePrice),
            gst: Number(quote.gst),
            totalAmount: Number(quote.totalAmount),
            description: quote.description || ''
        });
        setEditDialogOpen(true);
    };

    const handleUpdateQuote = async () => {
        try {
            const response = await authAPI.updateSupplierQuote(selectedQuote.id, editFormData);
            if (response.data.success) {
                alert('Quote updated successfully');
                setEditDialogOpen(false);
                fetchQuotes();
            }
        } catch (err) {
            console.error('Error updating quote:', err);
            alert(err.response?.data?.message || 'Failed to update quote');
        }
    };

    const handleInputChange = (field, value) => {
        const updatedData = { ...editFormData, [field]: value };
        
        // Recalculate total if price or GST changes
        if (field === 'quotePrice' || field === 'gst') {
            const price = Number(field === 'quotePrice' ? value : editFormData.quotePrice);
            const gst = Number(field === 'gst' ? value : editFormData.gst);
            updatedData.totalAmount = price + (price * gst / 100);
        }
        
        setEditFormData(updatedData);
    };

    if (loading) {
        return (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
                <CircularProgress />
            </Box>
        );
    }

    const formatCurrency = (amount) => {
        return "₹" + Number(amount || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    const getVariation = (quoted, original) => {
        if (!original || original === 0) return { percent: 0, text: 'N/A', icon: <Minus size={14} />, color: '#64748b' };
        const percent = ((quoted - original) / original) * 100;
        const absPercent = Math.abs(percent).toFixed(1);
        
        if (quoted > original) {
            return { percent, text: `+${absPercent}%`, icon: <TrendingUp size={14} />, color: '#ef4444' };
        } else if (quoted < original) {
            return { percent, text: `-${absPercent}%`, icon: <TrendingDown size={14} />, color: '#22c55e' };
        }
        return { percent: 0, text: '0%', icon: <Minus size={14} />, color: '#64748b' };
    };

    return (
        <Box sx={{ p: 0, minHeight: '100vh', backgroundColor: 'transparent' }}>
            <SupplierPageHeader
                title="My Submitted Quotes"
                subtitle="View, edit, or delete the price quotes you have submitted"
                icon="/assets/products.svg"
            />

            {error && <Alert severity="error" sx={{ mb: 4, borderRadius: '12px' }}>{error}</Alert>}

            <Box className="mesh-surface" sx={{ p: { xs: 2.5, md: 3 }, borderRadius: '24px', backgroundColor: 'white', border: '1px solid #EFF2F7' }}>
                <Box sx={{ display: 'flex', gap: 2, mb: 4, alignItems: 'center' }}>
                    <TextField
                        placeholder="Search by PR Number or Item"
                        variant="outlined"
                        size="small"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        sx={{
                            width: 400,
                            '& .MuiOutlinedInput-root': {
                                borderRadius: '12px',
                                height: '42px',
                                backgroundColor: '#F9FBFF',
                                '& fieldset': { borderColor: '#E0E7FF' },
                                '&:hover fieldset': { borderColor: '#0085db' },
                                '&.Mui-focused fieldset': { borderColor: '#0085db' }
                            }
                        }}
                        InputProps={{
                            startAdornment: <SearchIcon size={18} color="#94A3B8" className="mr-2" />
                        }}
                    />
                </Box>

                <TableContainer component={Paper} elevation={0} sx={{ backgroundColor: 'transparent', borderRadius: '16px', border: '1px solid #F0F5FF' }}>
                    <Table sx={{ minWidth: 650 }}>
                        <TableHead>
                            <TableRow sx={{ '& .MuiTableCell-head': { backgroundColor: '#0085db', color: 'white !important', fontWeight: 700 } }}>
                                <TableCell>PR Number</TableCell>
                                <TableCell>Item Description</TableCell>
                                <TableCell>Original Unit Price</TableCell>
                                <TableCell>Quoted Unit Price</TableCell>
                                <TableCell>Variation</TableCell>
                                <TableCell>GST %</TableCell>
                                <TableCell>Total Amount</TableCell>
                                {/* <TableCell>Status</TableCell> */}
                                <TableCell align="center">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filteredQuotes.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                                        <Typography variant="body1" color="text.secondary">No quotes found</Typography>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredQuotes.map((q) => {
                                    const variation = getVariation(Number(q.quotePrice), Number(q.item?.unitPrice));
                                    return (
                                        <TableRow key={q.id} hover>
                                            <TableCell sx={{ fontWeight: 600, color: '#0085db' }}>
                                                {q.purchaseRequest?.prNumber}
                                            </TableCell>
                                            <TableCell>{q.item?.itemDescription}</TableCell>
                                            <TableCell>{formatCurrency(q.item?.unitPrice)}</TableCell>
                                            <TableCell sx={{ fontWeight: 600 }}>{formatCurrency(q.quotePrice)}</TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: variation.color, fontWeight: 700, fontSize: '0.85rem' }}>
                                                    {variation.icon}
                                                    {variation.text}
                                                </Box>
                                            </TableCell>
                                            <TableCell>{q.gst}%</TableCell>
                                            <TableCell sx={{ fontWeight: 700 }}>{formatCurrency(q.totalAmount)}</TableCell>
                                            {/* <TableCell>
                                                <Chip
                                                    label={q.purchaseRequest?.status?.replace('_', ' ')}
                                                    size="small"
                                                    sx={{
                                                        fontWeight: 700,
                                                        textTransform: 'uppercase',
                                                        fontSize: '0.65rem'
                                                    }}
                                                />
                                            </TableCell> */}
                                            <TableCell align="center">
                                                <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
                                                    <Tooltip title="Edit Quote">
                                                        <IconButton 
                                                            size="small" 
                                                            onClick={() => handleEditQuote(q)}
                                                            sx={{ color: '#0085db', '&:hover': { backgroundColor: '#0085db10' } }}
                                                        >
                                                            <EditIcon size={18} />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Delete Quote">
                                                        <IconButton 
                                                            size="small" 
                                                            onClick={() => handleDeleteQuote(q.id)}
                                                            sx={{ color: '#ef4444', '&:hover': { backgroundColor: '#ef444410' } }}
                                                        >
                                                            <DeleteIcon size={18} />
                                                        </IconButton>
                                                    </Tooltip>
                                                </Box>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Box>

            {/* Edit Dialog */}
            <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Update Price Quote</DialogTitle>
                <DialogContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
                        <Typography variant="caption" color="text.secondary">
                            Ref: {selectedQuote?.purchaseRequest?.prNumber} - {selectedQuote?.item?.itemDescription}
                        </Typography>
                        
                        <TextField
                            label="Quote Price (Unit)"
                            type="number"
                            fullWidth
                            size="small"
                            value={editFormData.quotePrice}
                            onChange={(e) => handleInputChange('quotePrice', e.target.value)}
                        />
                        
                        <TextField
                            label="GST %"
                            type="number"
                            fullWidth
                            size="small"
                            value={editFormData.gst}
                            onChange={(e) => handleInputChange('gst', e.target.value)}
                        />
                        
                        <TextField
                            label="Total Amount"
                            type="number"
                            fullWidth
                            size="small"
                            value={editFormData.totalAmount.toFixed(2)}
                            disabled
                        />
                        
                        <TextField
                            label="Description"
                            fullWidth
                            size="small"
                            multiline
                            rows={3}
                            value={editFormData.description}
                            onChange={(e) => handleInputChange('description', e.target.value)}
                        />
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setEditDialogOpen(false)} variant="outlined">Cancel</Button>
                    <Button onClick={handleUpdateQuote} variant="contained" color="primary">Update Quote</Button>
                </DialogActions>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={deleteConfirmOpen}
                onClose={handleCancelDelete}
                maxWidth="xs"
                fullWidth
                PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
            >
                <DialogTitle sx={{ fontWeight: 800, color: '#1A335E', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    Delete Quote?
                </DialogTitle>
                <DialogContent>
                    <Typography sx={{ color: '#64748B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        Are you sure you want to delete this quote? This will allow you to see the PR again in the requests list.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2, gap: 1 }}>
                    <Button
                        onClick={handleCancelDelete}
                        disabled={isDeleting}
                        sx={{ color: '#64748B', fontWeight: 600, textTransform: 'none' }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        color="error"
                        onClick={handleConfirmDelete}
                        disabled={isDeleting}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                    >
                        {isDeleting ? 'Deleting...' : 'Delete Quote'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default SupplierPriceQuotes;
