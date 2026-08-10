import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux';
import {
    Box,
    Paper,
    Typography,
    Button,
    TextField,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Grid,
    Stack,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Card,
    CardContent,
    RadioGroup,
    FormControlLabel,
    Radio,
    FormLabel,
    Link,
    Autocomplete,
    InputAdornment,
    Avatar,
    Chip,
    Tooltip,
    Snackbar,
    Alert,
    Collapse,
    useMediaQuery,
    useTheme,
    Pagination,
    Menu,
    Divider
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Save as SaveIcon,
    Close as CloseIcon,
    LocationOn as LocationIcon,
    Visibility as VisibilityIcon,
    Download as DownloadIcon,
    Settings as SettingsIcon,
    Search as SearchIcon,
    KeyboardArrowDown as KeyboardArrowDownIcon,
    KeyboardArrowUp as KeyboardArrowUpIcon,
    SwapVert as SwapVertIcon,
    Check as CheckIcon
} from '@mui/icons-material';
import BuildIcon from '@mui/icons-material/Build';
import { Search, MapPin, Building2, MapPinned, Hash, Plus } from 'lucide-react';
import {
    fetchlocationStates,
    createAssets,
    fetchAssets,
    updateAssets,
    deleteAssets,
    setFilters,
    fetchAssetsType
} from '../store/slices/assetSlice';
import { fetchUsers } from '../store/slices/userSlice';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import NinjaLogo from '../assets/images/Ninja_media_logo.png';
import * as XLSX from "xlsx";
import { downloadBlob } from '../utils/mobileDownload';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';
import RepairWorkflowDialog from '../components/RepairWorkflowDialog';
import { Bar, Pie } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    ArcElement,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip as ChartTooltip,
    Legend
} from 'chart.js';

ChartJS.register(
    ArcElement,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    ChartTooltip,
    Legend
);

const CustomLocationIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        {...props}
    >
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path d="M5 8.515C5 4.917 8.134 2 12 2s7 2.917 7 6.515c0 3.57-2.234 7.735-5.72 9.225a3.28 3.28 0 0 1-2.56 0C7.234 16.25 5 12.084 5 8.515Z" opacity="0.5" />
            <path d="M14 9a2 2 0 1 1-4 0a2 2 0 0 1 4 0Z" />
            <path strokeLinecap="round" d="M20.96 15.5c.666.602 1.04 1.282 1.04 2c0 2.485-4.477 4.5-10 4.5S2 19.985 2 17.5c0-.718.374-1.398 1.04-2" />
        </g>
    </svg>
);


const ViewLocationsIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        {...props}
    >
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path strokeLinecap="round" d="M9 4.46A9.8 9.8 0 0 1 12 4c4.182 0 7.028 2.5 8.725 4.704C21.575 9.81 22 10.361 22 12c0 1.64-.425 2.191-1.275 3.296C19.028 17.5 16.182 20 12 20s-7.028-2.5-8.725-4.704C2.425 14.192 2 13.639 2 12c0-1.64.425-2.191 1.275-3.296A14.5 14.5 0 0 1 5 6.821" />
            <path d="M15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0Z" />
        </g>
    </svg>
);

const AssetDocIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
        <g fill="none">
            <path fill={color} d="m15.393 4.054l-.502.557zm3.959 3.563l-.502.557zm2.302 2.537l-.685.305zM3.172 20.828l.53-.53zm17.656 0l-.53-.53zM14 21.25h-4v1.5h4zM2.75 14v-4h-1.5v4zm18.5-.437V14h1.5v-.437zM14.891 4.61l3.959 3.563l1.003-1.115l-3.958-3.563zm7.859 8.952c0-1.689.015-2.758-.41-3.714l-1.371.61c.266.598.281 1.283.281 3.104zm-3.9-5.389c1.353 1.218 1.853 1.688 2.119 2.285l1.37-.61c-.426-.957-1.23-1.66-2.486-2.79zM10.03 2.75c1.582 0 2.179.012 2.71.216l.538-1.4c-.852-.328-1.78-.316-3.248-.316zm5.865.746c-1.086-.977-1.765-1.604-2.617-1.93l-.537 1.4c.532.204.98.592 2.15 1.645zM10 21.25c-1.907 0-3.261-.002-4.29-.14c-1.005-.135-1.585-.389-2.008-.812l-1.06 1.06c.748.75 1.697 1.081 2.869 1.239c1.15.155 2.625.153 4.489.153zM1.25 14c0 1.864-.002 3.338.153 4.489c.158 1.172.49 2.121 1.238 2.87l1.06-1.06c-.422-.424-.676-1.004-.811-2.01c-.138-1.027-.14-2.382-.14-4.289zM14 22.75c1.864 0 3.338.002 4.489-.153c1.172-.158 2.121-.49 2.87-1.238l-1.06-1.06c-.424.422-1.004.676-2.01.811c-1.027.138-2.382.14-4.289.14zM21.25 14c0 1.907-.002 3.262-.14 4.29c-.135 1.005-.389 1.585-.812 2.008l1.06 1.06c.75-.748 1.081-1.697 1.239-2.869c.155-1.15.153-2.625.153-4.489zm-18.5-4c0-1.907.002-3.261.14-4.29c.135-1.005.389-1.585.812-2.008l-1.06-1.06c-.75.748-1.081 1.697-1.239 2.869C1.248 6.661 1.25 8.136 1.25 10zm7.28-8.75c-1.875 0-3.356-.002-4.511.153c-1.177.158-2.129.49-2.878 1.238l1.06 1.06c.424-.422 1.005-.676 2.017-.811c1.033-.138 2.395-.14 4.312-.14z" />
            <path stroke={color} strokeWidth="1.5" d="M13 2.5V5c0 2.357 0 3.536.732 4.268S15.643 10 18 10h4" opacity="0.5" />
            <path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M6 16.5L7.333 18L10 15" opacity="0.5" />
        </g>
    </svg>
);

const parseLocationTransferRemarks = (remarks) => {
    if (!remarks || typeof remarks !== 'string') return null;

    const match = remarks.match(/^Location transferred from (.+) to (.+)$/i);
    if (!match) return null;

    const parseSegment = (segment) => {
        const parts = String(segment || '')
            .split(' / ')
            .map(part => part?.trim())
            .filter(Boolean);

        return {
            state: parts[0] || '-',
            division: parts[1] || '-',
            station_name: parts[2] || '-',
            station_code: parts[3] || '-'
        };
    };

    return {
        from: parseSegment(match[1]),
        to: parseSegment(match[2])
    };
};

const AssetDownloadIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
        <g fill="none" stroke={color} strokeLinecap="round" strokeWidth="1.5">
            <path strokeLinejoin="round" d="M12 7v7m0 0l3-3m-3 3l-3-3" />
            <path d="M16 17H8m14-5c0 4.714 0 7.071-1.465 8.535C19.072 22 16.714 22 12 22s-7.071 0-8.536-1.465C2 19.072 2 16.714 2 12s0-7.071 1.464-8.536C4.93 2 7.286 2 12 2s7.071 0 8.535 1.464c.974.974 1.3 2.343 1.41 4.536" />
        </g>
    </svg>
);

const AssetPrintIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" {...props}>
        <g fill="none">
            <path stroke={color} strokeWidth="1.5" d="M6 17.983c-1.553-.047-2.48-.22-3.121-.862C2 16.243 2 14.828 2 12s0-4.243.879-5.121C3.757 6 5.172 6 8 6h8c2.828 0 4.243 0 5.121.879C22 7.757 22 9.172 22 12s0 4.243-.879 5.121c-.641.642-1.567.815-3.121.862" />
            <path stroke={color} strokeLinecap="round" strokeWidth="1.5" d="M9 10H6" opacity="0.5" />
            <path stroke={color} strokeLinecap="round" strokeWidth="1.5" d="M19 15H5m13 0v1c0 2.828 0 4.243-.879 5.121C16.243 22 14.828 22 12 22s-4.243 0-5.121-.879C6 20.243 6 18.828 6 16v-1" />
            <path stroke={color} strokeWidth="1.5" d="M17.983 6c-.047-1.553-.22-2.48-.862-3.121C16.243 2 14.828 2 12 2s-4.243 0-5.121.879C6.237 3.52 6.064 4.447 6.017 6" opacity="0.5" />
            <circle cx="17" cy="10" r="1" fill={color} opacity="0.5" />
        </g>
    </svg>
);

const CustomEditIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        {...props}
    >
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path strokeLinecap="round" d="M22 10.5V12c0 4.714 0 7.071-1.465 8.535C19.072 22 16.714 22 12 22s-7.071 0-8.536-1.465C2 19.072 2 16.714 2 12s0-7.071 1.464-8.536C4.93 2 7.286 2 12 2h1.5" opacity="0.5" />
            <path d="m17.3 2.806l-.648.65l-5.965 5.964c-.404.404-.606.606-.78.829q-.308.395-.524.848c-.121.255-.211.526-.392 1.068L8.412 13.9l-.374 1.123a.742.742 0 0 0 .94.939l1.122-.374l1.735-.579c.542-.18.813-.27 1.068-.392q.453-.217.848-.524c.223-.174.425-.376.83-.78l5.964-5.965l.649-.649A2.753 2.753 0 0 0 17.3 2.806Z" />
            <path d="M16.652 3.455s.081 1.379 1.298 2.595c1.216 1.217 2.595 1.298 2.595 1.298M10.1 15.588L8.413 13.9" opacity="0.5" />
        </g>
    </svg>
);

const CustomDeleteIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        {...props}
    >
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path strokeLinecap="round" d="M20.5 6h-17m15.333 2.5l-.46 6.9c-.177 2.654-.265 3.981-1.13 4.79s-2.195.81-4.856.81h-.774c-2.66 0-3.99 0-4.856-.81c-.865-.809-.953-2.136-1.13-4.79l-.46-6.9" />
            <path strokeLinecap="round" d="m9.5 11l.5 5m4.5-5l-.5 5" opacity="0.5" />
            <path d="M6.5 6h.11a2 2 0 0 0 1.83-1.32l.034-.103l.097-.291c.083-.249.125-.373.18-.479a1.5 1.5 0 0 1 1.094-.788C9.962 3 10.093 3 10.355 3h3.29c.262 0 .393 0 .51.019a1.5 1.5 0 0 1 1.094.788c.055.106.097.23.18.479l.097.291A2 2 0 0 0 17.5 6" opacity="0.5" />
        </g>
    </svg>
);


const AnalyticsIcon = ({ size = 24, color = "currentColor", ...props }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        {...props}
    >
        <g fill="none" stroke={color} strokeWidth="1.5">
            <path d="M16 22c-1.886 0-2.828 0-3.414-.586S12 19.886 12 18V6c0-1.886 0-2.828.586-3.414S14.114 2 16 2h2c1.886 0 2.828 0 3.414.586S22 4.114 22 6v12c0 1.886 0 2.828-.586 3.414S19.886 22 18 22z" />
            <path stroke-linecap="round" d="M12 12h2m-2-6h2m-2 12h2m-2-3h3m-3-6h3" opacity="0.5" />
            <path d="m6.012 21.027l-.288.548A.81.81 0 0 1 5 22a.81.81 0 0 1-.724-.425l-.288-.548m2.024 0H3.988m2.024 0l1.18-2.242c.279-.53.418-.794.52-1.07q.184-.488.25-1.004C8 16.421 8 16.125 8 15.534V4.85C8 3.276 6.657 2 5 2S2 3.276 2 4.85v10.684c0 .591 0 .887.038 1.177q.067.516.25 1.005c.102.275.241.54.52 1.069l1.18 2.242" />
            <path d="M2 5.8s1.125.95 3 .95s3-.95 3-.95" opacity="0.5" />
        </g>
    </svg>
);

const StatCard = ({ title, value, icon, cornerPatternColor = '#ffae1f' }) => {
    return (
        <Card
            elevation={0}
            sx={{
                height: '100%',
                minHeight: '100px',
                bgcolor: '#0085db',
                color: 'white',
                borderRadius: '24px',
                position: 'relative',
                overflow: 'hidden',
                transition: 'all 0.3s ease',
                '&:hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: '0 12px 24px rgba(0, 133, 219, 0.3)',
                },
            }}
        >
            <Box
                sx={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    width: '110px',
                    height: '110px',
                    pointerEvents: 'none',
                }}
            >
                <svg width="110" height="110" viewBox="0 0 110 110" fill="none" style={{ position: 'absolute', top: -10, right: -10, opacity: 0.15 }}>
                    <path d="M110 0C110 0 90 5 70 30C50 55 50 85 70 100C90 115 110 110 110 110V0Z" fill="white" />
                </svg>
                <svg width="90" height="100" viewBox="0 0 90 100" fill="none" style={{ position: 'absolute', top: 0, right: 0 }}>
                    <path d="M90 0C90 0 75 0 60 15C45 30 45 60 60 80C75 100 90 100 90 100V0Z" fill={cornerPatternColor} />
                    <path d="M90 0C90 0 80 5 70 20C60 35 60 55 70 70C80 85 90 85 90 85V0Z" fill="white" opacity="0.1" />
                </svg>
            </Box>

            <CardContent sx={{ position: 'relative', zIndex: 1, p: '24px', height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'start', mb: { xs: '15px', sm: '24px' } }}>
                    <Box
                        sx={{
                            width: 44,
                            height: 44,
                            borderRadius: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            bgcolor: 'transparent',
                            border: '2px solid rgba(255,255,255,1)',
                            '& svg': { fontSize: 24, color: 'white' }
                        }}
                    >
                        {icon}
                    </Box>

                    <Box>
                        <Typography sx={{ fontWeight: 600, fontSize: '30px', lineHeight: 1, marginLeft: '20px' }}>
                            {value}
                        </Typography>
                    </Box>
                </Box>

                <Box>
                    <Typography variant="body2" sx={{ opacity: 0.85, fontWeight: 400, fontSize: { xs: '14px', sm: '16px' } }}>
                        {title}
                    </Typography>
                </Box>
            </CardContent>
        </Card>
    );
};

const AssestsDetails = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const allAssetsSectionRef = useRef(null);
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const isTablet = useMediaQuery(theme.breakpoints.between('sm', 'lg'));
    const isUltraCompact = useMediaQuery('(max-width:320px)');
    const isIphoneCompact = useMediaQuery('(max-width:400px)');
    const filterInputHeight = isUltraCompact ? 42 : 48;
    const [expandedRow, setExpandedRow] = useState(null);

    const scrollToTable = () => {
        allAssetsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const [formData, setFormData] = useState({
        assets_type: '',
        category: '',
        assets_code: '',
        mobile_number: '',
        sim_name: '',
        plan_type: '',
        plan_amount: '',
        validity_days: '',
        model: '',
        brand: '',
        status: '',
        assigned_by: '',
        assigned_to: '',
        purchase_date: '',
        purchase_cost: '',
        purchased_by: '',
        vendor_supplier: '',
        warranty_details: '',
        warranty_end_date: '',
        warranty_start_date: '',
        billing_document: '',
        warranty_document: '',
        state: '',
        division: '',
        station_name: '',
        station_code: '',
    });

    const [repairForm, setRepairForm] = useState({ issue_description: '' });

    // Multi-step workflow dialog state
    const [openRepairWorkflowDialog, setOpenRepairWorkflowDialog] = useState(false);
    const [activeRepair, setActiveRepair] = useState(null);

    const [pendingRepair, setPendingRepair] = useState(null); // most recent repair not yet returned
    const [showUpdateSection, setShowUpdateSection] = useState(false);
    const [actualReturnDate, setActualReturnDate] = useState('');


    const [files, setFiles] = useState(null);

    const [assetsFile, setAssetsFile] = useState(null);
    const [billingFile, setBillingFile] = useState(null);
    const [warrantyFile, setWarrantyFile] = useState(null);

    const API_BASE = process.env.REACT_APP_IMAGE_URL || 'https://api.inventory.indianrailwayads.com';

    const [dialogOpen, setDialogOpen] = useState(false);

    const [selectedState, setSelectedState] = useState('');
    const [selectMenuWidth, setSelectMenuWidth] = useState(null);
    const [selectAnchorEl, setSelectAnchorEl] = useState(null);

    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const handleSelectOpen = (event) => {
        const target = event?.currentTarget;
        if (!target) return;

        const anchor = target.closest('.MuiInputBase-root') || target.closest('.MuiFormControl-root') || target;
        const measuredWidth = Number(anchor?.offsetWidth || target?.offsetWidth || 0);
        if (measuredWidth > 0) {
            setSelectMenuWidth(measuredWidth);
        }
    };


    const selectMenuProps = {
        PaperProps: {
            sx: {
                zIndex: 2500,
                mt: 1,
                boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
                borderRadius: '4px',
                maxHeight: isMobile ? 'min(320px, 50vh)' : 300,
                minWidth: isMobile
                    ? (selectMenuWidth ? `${selectMenuWidth}px` : '220px')
                    : (selectMenuWidth ? `${selectMenuWidth}px` : 'auto'),
                maxWidth: isMobile ? 'calc(100vw - 32px)' : 'none',
                overflow: 'visible',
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
        MenuListProps: {
            sx: {
                maxHeight: isMobile ? 'min(320px, 50vh)' : 300,
                WebkitOverflowScrolling: isMobile ? 'touch' : 'auto',
                touchAction: isMobile ? 'pan-y' : 'auto',
            },
        },
        disableScrollLock: true,
        disablePortal: false,
    };
    const [showAssetForm, setShowAssetForm] = useState(false);
    const [hasWarranty, setHasWarranty] = useState('no'); // 'yes' or 'no'
    const { states, divisions, stationNames, stationCodes, filters } = useSelector((state) => state.assets);
    const { user } = useSelector((state) => state.auth);

    const isRepairCreatorStaff = (repair) =>
        user?.role === 'STAFF' && Number(repair?.created_by) === Number(user?.id);

    // Only the person the asset is assigned to can raise a NEW repair request for it.
    const canRaiseRepairFor = (asset) =>
        Number(asset?.assigned_to) === Number(user?.id);

    const REPAIR_STEP_COLORS = {
        'Pending': '#FFAE1F', 'Quote Review': '#5D87FF',
        'Accounts Pre-Approval': '#5D87FF',
        'Payment Pending': '#FF9900', 'Invoice Pending': '#0085db',
        'Accounts Final Approval': '#5D87FF', 'Invoice Review': '#5D87FF', 'Repaired': '#13DEB9',
        'Returned': '#13DEB9', 'Unrepairable': '#FA896B',
        'Rejected': '#FA896B'
    };
    const REPAIR_STEP_BG = {
        'Pending': '#FEF5E5', 'Quote Review': '#ECF2FF',
        'Accounts Pre-Approval': '#ECF2FF',
        'Payment Pending': '#FFF4E5', 'Invoice Pending': '#E8F4FD',
        'Accounts Final Approval': '#ECF2FF', 'Invoice Review': '#ECF2FF', 'Repaired': '#EBF9F1',
        'Returned': '#EBF9F1', 'Unrepairable': '#FDE9E9',
        'Rejected': '#FDE9E9'
    };

    // Look up a name from an approver id (falls back to a generic label if not in assetUsers)
    const getRepairUserName = (id) => {
        if (!id) return null;
        const found = assetUsers.find(u => Number(u.id) === Number(id));
        return found ? `${found.firstName} ${found.lastName}` : null;
    };

    const formatRepairDateTime = (date) => {
        if (!date) return null;
        const d = new Date(date);
        if (isNaN(d)) return null;
        return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    // Builds the ordered workflow steps for one repair record.
    // The staff who raised it gets a trimmed flow — no vendor / cost / quote / invoice info.
    // Same ordered workflow as RepairWorkflowDialog.js — keep them in sync
    const REPAIR_WORKFLOW_STEPS = [
        { status: 'Manager Approval', title: 'Manager Approval', staffOnly: true },
        { status: 'Assigned Approval', title: 'Assigned By Approval' },
        { status: 'Pending', title: 'Quotes Uploaded' },
        { status: 'Admin Quote Review', title: 'Admin Approved' },
        { status: 'Quote Review', title: 'Quote Selected' },
        { status: 'Payment Verification', title: 'Payment Verification' },
        { status: 'Invoice Pending', title: 'Invoice Uploaded' },
        { status: 'Accounts Final Approval', title: 'Accounts Final Approved' },
        { status: 'Pending Return', title: 'Asset Returned' },
    ];

    
    const buildRepairSteps = (r) => {
        const hideDetails = isRepairCreatorStaff(r); // true = staff who raised this repair
        const isRejected = r.repair_status === 'Rejected';
        const isUnrepairable = r.repair_status === 'Unrepairable';
        const isFinal = ['Returned', 'Unrepairable', 'Rejected'].includes(r.repair_status);
        const normalizedStatus = r.repair_status === 'Sent' ? 'Manager Approval' : r.repair_status;

        const raisedStep = {
            key: 'raised',
            title: 'Repair Requested',
            detail: r.issue_description,
            date: r.sent_date,
            done: true,
            color: '#5D87FF'
        };

        const workflowSteps = REPAIR_WORKFLOW_STEPS.filter(s => !s.staffOnly || r.created_by_role === 'STAFF');
        const statusSequence = workflowSteps.map(s => s.status).concat(['Returned']);
        const currentIndex = statusSequence.indexOf(normalizedStatus);

        // Mirrors RepairWorkflowDialog's getRejectedStepIndex() — figures out the
        // exact stage the rejection happened at, so earlier steps stay "done" (blue)
        // and that step onward is shown blocked/red, instead of only the final node.
        let rejectedWorkflowIndex = -1;
        if (isRejected) {
            const rejectedRole = r.rejectedByUser?.role?.toUpperCase();
            if (rejectedRole === 'ADMIN') {
                rejectedWorkflowIndex = workflowSteps.findIndex(s => s.status === 'Pending');
            } else if (rejectedRole === 'MANAGER' && r.accounts_rejected_by) {
                if (r.accounts_approved_by || r.repair_status === 'Accounts Final Approval' || r.invoice_document) {
                    rejectedWorkflowIndex = workflowSteps.findIndex(s => s.status === 'Accounts Final Approval');
                } else {
                    rejectedWorkflowIndex = workflowSteps.findIndex(s => s.status === 'Accounts Pre-Approval');
                }
            } else if (r.assigned_by_approved_by === null || r.assigned_by_approved_by === undefined) {
                rejectedWorkflowIndex = workflowSteps.findIndex(s => s.status === 'Assigned Approval');
            } else {
                rejectedWorkflowIndex = workflowSteps.findIndex(s => s.status === 'Manager Approval');
            }
            if (rejectedWorkflowIndex === -1) rejectedWorkflowIndex = 0;
        }

        const isAccountsReturned = !!r.accounts_returned_reason;

        const steps = [raisedStep];

        workflowSteps.forEach((s, idx) => {
            const done = isRejected
                ? idx < rejectedWorkflowIndex
                : (isFinal ? true : idx < currentIndex);
            const blocked = isRejected && idx >= rejectedWorkflowIndex;

            switch (s.status) {
                case 'Manager Approval': {
                    const managerName = getRepairUserName(r.manager_approved_by);
                    steps.push({
                        key: 'manager', title: s.title,
                        detail: r.manager_approved_at ? `${managerName || 'Manager'} — Approved` : 'Pending',
                        date: r.manager_approved_at, done, blocked, color: '#5D87FF'
                    });
                    break;
                }
                case 'Assigned Approval': {
                    const assignedByName = getRepairUserName(r.assigned_by_approved_by);
                    steps.push({
                        key: 'assignedBy', title: s.title,
                        detail: r.assigned_by_approved_at ? `${assignedByName || 'Assigned By'} — Approved` : 'Pending',
                        date: r.assigned_by_approved_at, done, blocked, color: '#5D87FF'
                    });
                    break;
                }
                case 'Pending': {
                    steps.push({
                        key: 'quotesUploaded', title: s.title,
                        detail: (r.quotes && r.quotes.length) ? `${r.quotes.length} quote(s) uploaded` : 'Pending',
                        date: null, done, blocked, color: '#FFAE1F'
                    });
                    break;
                }
                case 'Admin Quote Review': {
                    steps.push({
                        key: 'adminApproved', title: s.title,
                        detail: r.admin_approved_at ? 'Best quote selected' : 'Pending',
                        date: r.admin_approved_at, done, blocked, color: '#5D87FF'
                    });
                    break;
                }
                case 'Quote Review': {
                    // 🔒 Staff never see vendor names or prices — just the selection state.
                    if (hideDetails) {
                        const hasApproved = r.approved_quote_index !== null && r.approved_quote_index !== undefined;
                        steps.push({
                            key: 'quotes', title: s.title,
                            detail: hasApproved
                                ? 'Quote approved'
                                : ((r.quotes && r.quotes.length) ? 'Awaiting selection' : 'Pending'),
                            date: r.approved_quote_at,
                            done: isRejected ? done : hasApproved,
                            blocked, color: '#FFAE1F'
                        });
                    } else if (r.quotes && r.quotes.length > 0) {
                        steps.push({
                            key: 'quotes', title: s.title, isQuoteStep: true,
                            quotes: r.quotes, approvedIndex: r.approved_quote_index,
                            approvedBy: getRepairUserName(r.approved_quote_by),
                            date: r.approved_quote_at,
                            done: isRejected ? done : (r.approved_quote_index !== null && r.approved_quote_index !== undefined),
                            blocked, color: '#FFAE1F'
                        });
                    } else {
                        steps.push({
                            key: 'quotes', title: s.title, detail: 'Pending',
                            date: null, done: isRejected ? done : false, blocked, color: '#FFAE1F'
                        });
                    }
                    break;
                }
                case 'Payment Verification': {
                    const preApproverName = getRepairUserName(r.accounts_pre_approved_by);
                    steps.push({
                        key: 'accountsPre', title: s.title,
                        detail: r.accounts_pre_approved_at ? `${preApproverName || 'Accounts'} — Verified` : 'Pending',
                        date: r.accounts_pre_approved_at, done, blocked, color: '#13DEB9'
                    });
                    break;
                }
                case 'Invoice Pending': {
                    steps.push({
                        key: 'invoice', title: s.title,
                        detail: r.invoice_uploaded_at ? 'Invoice uploaded' : 'Pending',
                        date: r.invoice_uploaded_at, done, blocked, color: '#0085db'
                    });
                    break;
                }
                case 'Accounts Final Approval': {
                    const accountsApproverName = getRepairUserName(r.accounts_approved_by);

                    let stepColor = '#13DEB9';
                    let stepDetail = r.accounts_approved_at ? `${accountsApproverName || 'Accounts'} — Approved` : 'Pending';
                    if (isAccountsReturned && !r.accounts_approved_at) {
                        stepColor = '#FFAE1F';
                        stepDetail = 'Returned by Accounts Manager for new quotes';
                    }

                    steps.push({
                        key: 'accounts', title: s.title,
                        detail: stepDetail,
                        date: r.accounts_approved_at || r.accounts_returned_at,
                        done: done || isAccountsReturned,
                        blocked, color: stepColor,
                        isAccountsReturnedAlert: isAccountsReturned && !r.accounts_approved_at
                    });
                    break;
                }
                case 'Pending Return': {
                    const returnVerifierName = getRepairUserName(r.asset_returned_by);
                    steps.push({
                        key: 'verified', title: s.title,
                        detail: r.asset_returned_at ? `Verified by ${returnVerifierName || 'Admin'}` : 'Pending',
                        date: r.asset_returned_at, done, blocked, color: '#0085db'
                    });
                    break;
                }
                default:
                    break;
            }
        });

        if (isRejected) {
            steps.forEach(step => {
                if (step.blocked) step.color = '#FA896B';
            });
        }

        let finalTitle = 'Repaired';
        let finalDetail = r.asset_returned_note || (r.actual_return_date ? `Completed on ${formatRepairDateTime(r.actual_return_date)}` : 'Pending');
        let finalColor = '#13DEB9';
        let finalDate = r.actual_return_date;

        if (isUnrepairable) {
            finalTitle = 'Marked Unrepairable';
            finalDetail = r.remarks || 'Asset is unrepairable';
            finalColor = '#FA896B';
            finalDate = r.updated_at || r.updatedAt;
        } else if (isRejected) {
            finalTitle = 'Rejected';
            if (hideDetails) {
                // Staff still get to know a reason was given, without who-rejected/role context tied to accounts
                finalDetail = r.remarks ? `Request was rejected: "${r.remarks}"` : 'Request was rejected';
            } else {
                const rejecterName = r.rejectedByUser
                    ? `${r.rejectedByUser.firstName || ''} ${r.rejectedByUser.lastName || ''}`.trim()
                    : null;
                const reasonText = r.accounts_rejected_reason || r.rejected_reason || r.remarks || '';
                finalDetail = rejecterName
                    ? `Rejected by ${rejecterName}${reasonText ? `: "${reasonText}"` : ''}`
                    : (reasonText || 'Request was rejected');
            }
            finalColor = '#FA896B';
            finalDate = r.accounts_rejected_at || r.updated_at || r.updatedAt;
        }

        steps.push({
            key: 'repaired', title: finalTitle, detail: finalDetail,
            date: finalDate, done: isFinal, blocked: isRejected, color: finalColor
        });

        return steps;
    };

    // Renders the vertical stepper for one repair record
    const renderRepairStepper = (r) => {
        const steps = buildRepairSteps(r);
        return (
            <Box sx={{ mt: 1.5 }}>
                {steps.map((step, idx) => (
                    <Box key={step.key} sx={{ display: 'flex', gap: 1.5 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <Box sx={{
                                width: 12, height: 12, borderRadius: '50%', mt: 0.4, flexShrink: 0,
                                bgcolor: step.done ? step.color : (step.blocked ? '#FDE9E9' : '#E2E8F0'),
                                border: step.done ? 'none' : (step.blocked ? '2px solid #FA896B' : '2px solid #CBD5E1')
                            }} />
                            {idx < steps.length - 1 && (
                                <Box sx={{
                                    width: '2px', flex: 1, minHeight: 20,
                                    bgcolor: step.done ? step.color : (step.blocked ? '#FA896B' : '#E2E8F0'),
                                    opacity: step.done ? 0.35 : (step.blocked ? 0.35 : 1)
                                }} />
                            )}
                        </Box>
                        <Box sx={{ pb: 2, flex: 1 }}>
                            <Typography sx={{
                                fontSize: '13px', fontWeight: 700,
                                color: step.done ? '#2A3547' : (step.blocked ? '#FA896B' : '#94A3B8')
                            }}>
                                {step.title}
                            </Typography>
                            {step.isQuoteStep ? (
                                <Box sx={{ mt: 0.6, display: 'grid', gap: 0.6 }}>
                                    {step.quotes.map((q, qi) => (
                                        <Box key={qi} sx={{
                                            p: 1, borderRadius: '6px',
                                            bgcolor: qi === step.approvedIndex ? '#ECF2FF' : '#F8FAFC',
                                            border: qi === step.approvedIndex ? '1px solid #5D87FF' : '1px solid #EAEFF4'
                                        }}>
                                            <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>
                                                {q.vendor_name} — ₹{q.price}
                                            </Typography>
                                            {q.remarks && (
                                                <Typography sx={{ fontSize: '11px', color: '#5A6A85' }}>{q.remarks}</Typography>
                                            )}
                                            {qi === step.approvedIndex && (
                                                <Typography sx={{ fontSize: '11px', color: '#5D87FF', fontWeight: 700, mt: 0.3 }}>
                                                    Approved{step.approvedBy ? ` by ${step.approvedBy}` : ''}
                                                </Typography>
                                            )}
                                        </Box>
                                    ))}
                                </Box>
                            ) : (
                                step.detail && (
                                    <Typography sx={{ fontSize: '12px', color: '#5A6A85', mt: 0.3 }}>{step.detail}</Typography>
                                )
                            )}
                            {step.date && (
                                <Typography sx={{ fontSize: '11px', color: '#94A3B8', mt: 0.3 }}>
                                    {formatRepairDateTime(step.date)}
                                </Typography>
                            )}
                        </Box>
                    </Box>
                ))}
            </Box>
        );
    };

    const [openViewAllDialog, setOpenViewAllDialog] = useState(false);
    const [openGroupAllDialog, setOpenGroupAllDialog] = useState(false);
    const [openEditDialog, setOpenEditDialog] = useState(false);
    const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
    const [openRepairDialog, setOpenRepairDialog] = useState(false);
    const [openUpdateRepairDialog, setOpenUpdateRepairDialog] = useState(false);
    const [selectedRepair, setSelectedRepair] = useState(null);
    const [updateRepairForm, setUpdateRepairForm] = useState({
        actual_return_date: '',
        repair_cost: '',
        repair_status: 'Sent'
    });

    const { assets } = useSelector(state => state.assets);
    const [startDate, setStartDate] = useState(null);
    const [endDate, setEndDate] = useState(null);
    const [daysDifference, setDaysDifference] = useState(0);

    const [selectedDivision, setSelectedDivision] = useState('');
    const [selectedStationName, setSelectedStationName] = useState('');
    const [selectedStationCode, setSelectedStationCode] = useState('');
    const [selectedAssetsType, setSelectedAssetsType] = useState('');

    const [isExtending, setIsExtending] = useState(false);
    const [oldEndDate, setOldEndDate] = useState(null);
    const [extensionInfo, setExtensionInfo] = useState(null);
    const [warrantyChange, setWarrantyChange] = useState(null);
    const [originalEndDate, setOriginalEndDate] = useState(null);

    const [assetUsers, setAssetUsers] = useState([]);
    const [allDepartments, setAllDepartments] = useState([]);
    const [allCategories, setAllCategories] = useState([]);
    const [locationOptions, setLocationOptions] = useState([]);
    const [editAction, setEditAction] = useState('asset');
    const [transferMode, setTransferMode] = useState('person');
    const [transferToUserId, setTransferToUserId] = useState('');
    const [transferRemarks, setTransferRemarks] = useState('');
    const [selectedTransferLocationId, setSelectedTransferLocationId] = useState('');



    // 🔥 Function to calculate extension
    const calculateExtension = (oldDateStr, newDateStr) => {
        const oldDate = new Date(oldDateStr);
        const newDate = new Date(newDateStr);

        const diffTime = newDate - oldDate;
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays <= 0) {
            setExtensionInfo(null);
            return;
        }

        // Accurate month difference
        const months =
            (newDate.getFullYear() - oldDate.getFullYear()) * 12 +
            (newDate.getMonth() - oldDate.getMonth());

        const remainingDays = diffDays - (months * 30);

        setExtensionInfo({
            days: diffDays,
            months,
            remainingDays
        });
    };

    const handleUserChange = (e) => {
        const userId = Number(e.target.value);

        const selectedUser = assetUsers.find(
            user => user.id === userId
        );

        if (selectedUser) {

            const matchedDept = allDepartments.find(
                dept => dept.name === selectedUser.department
            );

            setFormData(prev => ({
                ...prev,
                assigned_to: userId,
                department: matchedDept ? matchedDept.id : '',
                location: selectedUser.location || ''
            }));
        }
    };


    const [selectedAsset, setSelectedAsset] = useState(null);
    const handleViewClick = async (asset) => {
        try {
            const res = await api.get(`/assets/${asset.id}`);
            setSelectedAsset(res.data.data);   // full history இதுல வரும்
        } catch (err) {
            setSelectedAsset(asset); // fallback
        }
        setOpenViewAllDialog(true);
    };


    const handleViewAllGroup = (group) => {
        setSelectedAsset(group);
        setOpenGroupAllDialog(true);
    };

    const handleEditClick = async (asset) => {
        try {
            const res = await api.get(`/assets/${asset.id}`);
            setSelectedAsset(res.data.data);
        } catch (err) {
            setSelectedAsset(asset);
        }
        setTransferToUserId('');
        setTransferRemarks('');
        setSelectedTransferLocationId('');
        setEditAction('asset');
        setTransferMode('person');
        setOpenEditDialog(true);
    };


    const handleDeleteClick = (asset) => {
        setSelectedAsset(asset);
        setOpenDeleteDialog(true);
    };

    const handleToggleRepairEdit = () => {
        if (!showUpdateSection && pendingRepair) {
            // Edit mode ku pogum bodhu - pendingRepair values ah form la fill pannunga
            setRepairForm({
                issue_description: pendingRepair.issue_description || '',
                repair_vendor: pendingRepair.repair_vendor || '',
                sent_date: pendingRepair.sent_date?.split('T')[0] || '',
                // expected_return_date: pendingRepair.expected_return_date?.split('T')[0] || '',
                repair_document: null,
                remarks: pendingRepair.remarks || '',
                repair_cost: pendingRepair.repair_cost || '',
                actual_return_date: pendingRepair.actual_return_date?.split('T')[0] || ''
            });
        } else {
            // Create mode ku thirumba varum bodhu - form reset
            setRepairForm({
                issue_description: '',
                repair_vendor: '',
                sent_date: '',
                // expected_return_date: '',
                repair_document: null,
                remarks: '',
                actual_return_date: '',
                repair_cost: ''
            });
        }
        setShowUpdateSection(prev => !prev);
    };

    const handleRepairFormUpdateSubmit = async () => {
        if (!repairForm.issue_description || !repairForm.sent_date) {
            setSnackbar({ open: true, message: 'Please fill Issue Description and Sent Date', severity: 'error' });
            return;
        }

        const data = new FormData();
        data.append('issue_description', repairForm.issue_description);
        data.append('repair_vendor', repairForm.repair_vendor);
        data.append('sent_date', repairForm.sent_date);
        // if (repairForm.expected_return_date) data.append('expected_return_date', repairForm.expected_return_date);
        if (repairForm.remarks) data.append('remarks', repairForm.remarks);
        if (repairForm.actual_return_date) data.append('actual_return_date', repairForm.actual_return_date);
        if (repairForm.repair_cost) data.append('repair_cost', repairForm.repair_cost);
        if (repairForm.repair_document) data.append('repair_document', repairForm.repair_document);

        try {
            await api.put(`/assets/${selectedAsset.id}/repair/${pendingRepair.id}`, data, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setSnackbar({ open: true, message: 'Repair updated successfully', severity: 'success' });
            setOpenRepairDialog(false);
            setShowUpdateSection(false);
            dispatch(fetchAssets());
        } catch (err) {
            console.error(err);
            setSnackbar({ open: true, message: 'Failed to update repair', severity: 'error' });
        }
    };

    const handleLogReport = () => {
        if (!filteredAssets || filteredAssets.length === 0) {
            setSnackbar({ open: true, message: 'No assets to generate report', severity: 'error' });
            return;
        }

        const formatHistoryDate = (d) => d ? new Date(d).toLocaleDateString('en-GB') : '-';
        const dateStamp = new Date().toISOString().split('T')[0];

        const toCSV = (headers, rows) => {
            const csvHeader = headers.join(",");
            const csvRows = rows.map(row =>
                headers.map(h => `"${String(row[h] ?? "-").replace(/"/g, '""')}"`).join(",")
            );
            return [csvHeader, ...csvRows].join("\n");
        };

        // ── CSV 1: Assets (station-wise) ──────────────────────────────
        const stationGroups = filteredAssets.reduce((acc, asset) => {
            const key = `${asset.station_name || 'Unknown'}_${asset.station_code || ''}`;
            if (!acc[key]) {
                acc[key] = { station_name: asset.station_name || 'Unknown', station_code: asset.station_code || '-', assets: [] };
            }
            acc[key].assets.push(asset);
            return acc;
        }, {});

        const assetHeaders = [
            "S.No", "Station Name", "Station Code", "Asset Type", "Asset Code",
            "Mobile Number", "Sim Name", "Plan Type", "Recharge Amount", "Validity Days",
            "Model", "Brand", "Category", "Status", "Assigned To", "Assigned By",
            "Department", "State", "Division", "Purchase Date", "Purchase Cost",
            "Purchased By", "Vendor Supplier", "Has Warranty", "Warranty Start Date", "Warranty End Date"
        ];
        const assetRows = [];
        let serial = 1;
        Object.values(stationGroups).forEach((group) => {
            group.assets.forEach((asset) => {
                assetRows.push({
                    "S.No": serial++, "Station Name": group.station_name, "Station Code": group.station_code,
                    "Asset Type": asset.assets_type || "-", "Asset Code": asset.assets_code || "-",
                    "Mobile Number": asset.mobile_number || "-", "Sim Name": asset.sim_name || "-",
                    "Plan Type": asset.plan_type || "-", "Recharge Amount": asset.plan_amount || "-",
                    "Validity Days": asset.validity_days || "-", "Model": asset.model || "-", "Brand": asset.brand || "-",
                    "Category": typeof asset.category === 'object' ? (asset.category?.name || "-") : (asset.category || "-"),
                    "Status": asset.status || "-",
                    "Assigned To": asset.assignedUser ? `${asset.assignedUser.firstName} ${asset.assignedUser.lastName}` : "-",
                    "Assigned By": asset.assigned_by || "-",
                    "Department": asset.assignedUser?.departmentInfo?.name || asset.assignedUser?.department || "-",
                    "State": asset.state || "-", "Division": asset.division || "-",
                    "Purchase Date": asset.purchase_date || "-", "Purchase Cost": asset.purchase_cost || "-",
                    "Purchased By": asset.purchased_by || "-", "Vendor Supplier": asset.vendor_supplier || "-",
                    "Has Warranty": asset.warranty_details || "-",
                    "Warranty Start Date": asset.warranty_start_date || "-", "Warranty End Date": asset.warranty_end_date || "-"
                });
            });
        });
        downloadBlob(
            new Blob([toCSV(assetHeaders, assetRows)], { type: "text/csv;charset=utf-8;" }),
            `Asset_Log_Report_${dateStamp}.csv`
        );

        // ── CSV 2: Transfer History ──────────────────────────────
        const transferHeaders = ["Asset Code", "Asset Type", "Station Name", "From User", "From Department", "To User", "To Department", "Changed By", "Transferred On"];
        const transferRows = [];
        filteredAssets.forEach((asset) => {
            (asset.AssetsassignmentHistory || []).forEach((h) => {
                transferRows.push({
                    "Asset Code": asset.assets_code || "-", "Asset Type": asset.assets_type || "-",
                    "Station Name": asset.station_name || "-",
                    "From User": h.SToldUser ? `${h.SToldUser.firstName} ${h.SToldUser.lastName}` : 'Unassigned',
                    "From Department": h.SToldUser?.department || "-",
                    "To User": h.STnewUser ? `${h.STnewUser.firstName} ${h.STnewUser.lastName}` : 'Unassigned',
                    "To Department": h.STnewUser?.department || "-",
                    "Changed By": h.STchangedByUser ? `${h.STchangedByUser.firstName} ${h.STchangedByUser.lastName}` : "-",
                    "Transferred On": formatHistoryDate(h.transferred_at)
                });
            });
        });
        if (transferRows.length > 0) {
            downloadBlob(
                new Blob([toCSV(transferHeaders, transferRows)], { type: "text/csv;charset=utf-8;" }),
                `Transfer_History_${dateStamp}.csv`
            );
        }

        // ── CSV 3: Repair History ──────────────────────────────
        const repairHeaders = ["Asset Code", "Asset Type", "Station Name", "Issue Description", "Repair Status", "Repair Vendor", "Sent Date", "Actual Return Date", "Repair Cost", "Remarks"];
        const repairRows = [];
        filteredAssets.forEach((asset) => {
            (asset.repairHistory || []).forEach((r) => {
                repairRows.push({
                    "Asset Code": asset.assets_code || "-", "Asset Type": asset.assets_type || "-",
                    "Station Name": asset.station_name || "-", "Issue Description": r.issue_description || "-",
                    "Repair Status": r.repair_status || "-", "Repair Vendor": r.repair_vendor || "-",
                    "Sent Date": formatHistoryDate(r.sent_date),
                    "Actual Return Date": r.actual_return_date ? formatHistoryDate(r.actual_return_date) : "In Process",
                    "Repair Cost": r.repair_cost || "-", "Remarks": r.remarks || "-"
                });
            });
        });
        if (repairRows.length > 0) {
            downloadBlob(
                new Blob([toCSV(repairHeaders, repairRows)], { type: "text/csv;charset=utf-8;" }),
                `Repair_History_${dateStamp}.csv`
            );
        }

        setSnackbar({ open: true, message: 'Log report(s) downloaded successfully', severity: 'success' });
    };

    const handleRepairClick = async (asset) => {
        // Fix: CEO can bypass the assignment check and view anywhere
        if (asset.status !== 'In Repair' && !canRaiseRepairFor(asset) && user?.role?.toUpperCase() !== 'CEO') {
            setSnackbar({ open: true, message: 'Only the user this asset is assigned to can raise a repair request.', severity: 'error' });
            return;
        }
        setSelectedAsset(asset);

        // If asset already In Repair, open the workflow dialog with the active/latest repair
        if (asset.status === 'In Repair') {
            try {
                const res = await api.get(`/assets/${asset.id}`);
                const fullAsset = res.data.data;
                const latestRepair = fullAsset.repairHistory?.find(
                    r => !['Returned', 'Unrepairable', 'Rejected'].includes(r.repair_status)
                ) || fullAsset.repairHistory?.[0];

                // ✅ No active repair record exists anymore — don't silently do nothing
                // BUT wait, CEO is viewing history, so let CEO see it anyway if there's any record
                if (!latestRepair) {
                    if (user?.role?.toUpperCase() === 'CEO' && fullAsset.repairHistory?.length > 0) {
                        setSelectedAsset(fullAsset);
                        setActiveRepair(fullAsset.repairHistory[0]);
                        setOpenRepairWorkflowDialog(true);
                        return;
                    }

                    setSnackbar({ open: true, message: 'No active repair found for this asset.', severity: 'info' });
                    dispatch(fetchAssets()); // refresh so the stale "In Repair" status/icon clears
                    return;
                }

                setSelectedAsset(fullAsset);
                setActiveRepair(latestRepair);
                setOpenRepairWorkflowDialog(true);
            } catch {
                setOpenRepairWorkflowDialog(false);
                setSnackbar({ open: true, message: 'Failed to load repair details', severity: 'error' });
            }
            return;
        }

        setRepairForm({ issue_description: '' });
        setPendingRepair(null);
        setActualReturnDate('');
        setShowUpdateSection(false);
        setOpenRepairDialog(true);
    };

    const handleSoftDeleteReopen = (asset) => {
        setSelectedAsset(asset);
        setRepairForm({ issue_description: '' });
        setPendingRepair(null);
        setActualReturnDate('');
        setShowUpdateSection(false);
        setOpenRepairDialog(true); // opens the simple "Send Asset for Repair" dialog
    };

    const handleRepairSubmit = async () => {
        if (!repairForm.issue_description?.trim()) {
            setSnackbar({ open: true, message: 'Please describe the issue', severity: 'error' });
            return;
        }
        try {
            await api.post(`/assets/${selectedAsset.id}/repair`, {
                issue_description: repairForm.issue_description.trim()
            });
            setSnackbar({ open: true, message: 'Repair request raised! Manager and assigned user notified.', severity: 'success' });
            setOpenRepairDialog(false);
            dispatch(fetchAssets());
        } catch (err) {
            const msg = err?.response?.data?.message || 'Failed to raise repair request';
            setSnackbar({ open: true, message: msg, severity: 'error' });
        }
    };

    const handleUpdateActualReturn = async () => {
        if (!actualReturnDate) {
            setSnackbar({ open: true, message: 'Please select Actual Return Date', severity: 'error' });
            return;
        }
        if (!updateRepairForm.repair_cost) {
            setSnackbar({ open: true, message: 'Please enter Repair Cost', severity: 'error' });
            return;
        }

        try {
            await api.put(`/assets/${selectedAsset.id}/repair/${pendingRepair.id}`, {
                actual_return_date: actualReturnDate,
                repair_cost: updateRepairForm.repair_cost
            });
            setSnackbar({ open: true, message: 'Actual return date updated', severity: 'success' });
            setOpenRepairDialog(false);
            setShowUpdateSection(false);
            dispatch(fetchAssets());
        } catch (err) {
            console.error(err);
            setSnackbar({ open: true, message: 'Failed to update return date', severity: 'error' });
        }
    };

    const handleUpdateRepairClick = (asset, repair) => {
        setSelectedAsset(asset);
        setSelectedRepair(repair);
        setUpdateRepairForm({
            actual_return_date: repair.actual_return_date?.split('T')[0] || '',
            repair_cost: repair.repair_cost || '',
            repair_status: repair.repair_status || 'Sent'
        });
        setOpenUpdateRepairDialog(true);
    };

    const handleUpdateRepairSubmit = async () => {
        try {
            await api.put(`/assets/${selectedAsset.id}/repair/${selectedRepair.id}`, {
                actual_return_date: updateRepairForm.actual_return_date || null,
                repair_cost: updateRepairForm.repair_cost || null,
                repair_status: updateRepairForm.repair_status
            });
            setSnackbar({ open: true, message: 'Repair updated successfully', severity: 'success' });
            setOpenUpdateRepairDialog(false);
            dispatch(fetchAssets());
        } catch (err) {
            console.error(err);
            setSnackbar({ open: true, message: 'Failed to update repair', severity: 'error' });
        }
    };

    const handleConfirmDelete = () => {
        dispatch(deleteAssets(selectedAsset.id))
            .unwrap()
            .then(() => {
                setOpenDeleteDialog(false);
                setSelectedAsset(null);
                setSnackbar({ open: true, message: 'Assets Deleted Successfully', severity: 'success' });
            })
            .catch(() => {
                setSnackbar({ open: true, message: 'Failed to delete asset', severity: 'error' });
            });
    };


    useEffect(() => {
        dispatch(fetchlocationStates());
    }, [dispatch]);

    // const filterDivisions = useMemo(() => {
    //     const deps = filters.state
    //         ? assets.filter(asset => asset.state === filters.state)
    //         : assets;
    //     const uniqueDivisions = [...new Set(deps.map(asset => asset.division).filter(Boolean))];
    //     return uniqueDivisions.sort();
    // }, [assets, filters.state]);

    //fetch all assets from redux
    useEffect(() => {
        dispatch(fetchAssets());
    }, [dispatch]);

    useEffect(() => {
        dispatch(fetchAssetsType());
    }, [dispatch]);

    useEffect(() => {
        if (selectedAsset) {
            const warrantyValue =
                selectedAsset.warranty_details?.toLowerCase() === "yes"
                    ? "yes"
                    : "no";

            const endDate =
                selectedAsset.warranty_end_date?.split('T')[0] || '';

            setOriginalEndDate(endDate); // ✅ store original

            setHasWarranty(warrantyValue);
            setFormData({
                id: selectedAsset.id,
                assets_type: selectedAsset.assets_type,
                assets_code: selectedAsset.assets_code,
                assets_document: selectedAsset.assets_document,
                category: selectedAsset.category,
                model: selectedAsset.model,
                brand: selectedAsset.brand,
                mobile_number: selectedAsset.mobile_number,
                sim_name: selectedAsset.sim_name,
                plan_type: selectedAsset.plan_type,
                plan_amount: selectedAsset.plan_amount,
                validity_days: selectedAsset.validity_days,
                status: selectedAsset.status,
                assigned_to: selectedAsset.assigned_to,
                assigned_by: selectedAsset.assigned_by,
                purchase_date: selectedAsset.purchase_date?.split('T')[0] || '',
                purchase_cost: selectedAsset.purchase_cost,
                purchased_by: selectedAsset.purchased_by,
                vendor_supplier: selectedAsset.vendor_supplier,
                warranty_details: selectedAsset.warranty_details,

                // ✅ DO NOT USE 'NULL'
                warranty_start_date:
                    selectedAsset.warranty_start_date?.split('T')[0] || '',

                warranty_end_date: endDate,
                daysDifference: selectedAsset.daysDifference,
                warranty_document: selectedAsset.warranty_document,
                billing_document: selectedAsset.billing_document,
                state: selectedAsset.state,
                division: selectedAsset.division,
                station_name: selectedAsset.station_name,
                station_code: selectedAsset.station_code,
            });
        }
    }, [selectedAsset]);

    const formatDateForInput = (date) => {
        if (!date) return '';
        return new Date(date).toISOString().split('T')[0];
    };

    const formatDateForApi = (date) => {
        if (!date) return null;
        return date.includes('T') ? date.split('T')[0] : date;
    };

    const handleOpenAddDialog = async () => {
        let newAssetCode = '';
        try {
            const res = await api.get('/assets/next-asset-code');
            newAssetCode = res.data.nextCode;
        } catch (error) {
            console.error('Failed to fetch next asset code:', error);
            newAssetCode = 'NMC_001';
        }
        setFormData({
            assets_type: '',
            category: '',
            assets_code: newAssetCode,
            mobile_number: '',
            sim_name: '',
            plan_type: '',
            plan_amount: '',
            validity_days: '',
            model: '',
            brand: '',
            status: '',
            assigned_by: '',
            assigned_to: '',
            purchase_date: '',
            purchase_cost: '',
            purchased_by: '',
            vendor_supplier: '',
            warranty_details: '',
            warranty_end_date: '',
            warranty_start_date: '',
            state: '',
            division: '',
            station_name: '',
            station_code: '',
        });
        setDialogOpen(true);
    };
    const assetsList = useSelector(
        (state) => state.assets.assetsList
    ) || [];

    const uniqueAssetTypes = [
        ...new Set(assetsList.map(item => item.assets_type))
    ];

    const filteredModels = assetsList.filter(
        item => item.assets_type === selectedAssetsType
    );

    const handleAssetsTypeChange = (e) => {
        const value = e.target.value;
        setSelectedAssetsType(value);
        setFormData(prev => ({ ...prev, assets_type: value }));
    };

    // Data aggregation for analytics charts
    const departmentChartData = useMemo(() => {
        const deptCounts = {};
        assetsList.forEach(asset => {
            const dept = asset.department || 'General';
            deptCounts[dept] = (deptCounts[dept] || 0) + 1;
        });

        return {
            labels: Object.keys(deptCounts),
            datasets: [{
                label: 'Department-wise Assets',
                data: Object.values(deptCounts),
                backgroundColor: '#5D87FF',
                borderRadius: 4,
                barThickness: 40,
            }]
        };
    }, [assetsList]);

    const modelChartData = useMemo(() => {
        const modelCounts = {};
        assetsList.forEach(asset => {
            const brand = asset.brand || 'N/A';
            modelCounts[brand] = (modelCounts[brand] || 0) + 1;
        });

        return {
            labels: Object.keys(modelCounts),
            datasets: [{
                data: Object.values(modelCounts),
                backgroundColor: ['#5D87FF', '#FFAE1F', '#F64E60', '#3699FF', '#1BC5BD'],
                borderWidth: 0,
            }]
        };
    }, [assetsList]);

    const filterDivisions = useMemo(() => {
        if (!filters.state) {
            return [...new Set(divisions.map(d => d.division))];
        }
        return [...new Set(
            divisions
                .filter(d => d.state === filters.state)
                .map(d => d.division)
        )];
    }, [divisions, filters.state]);

    const analyticsChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom',
                labels: {
                    usePointStyle: true,
                    padding: 20,
                    font: { size: 12, weight: '500' }
                }
            },
            tooltip: {
                backgroundColor: '#2A3547',
                padding: 12,
                titleFont: { size: 14, weight: '700' },
                bodyFont: { size: 13 },
                displayColors: false
            }
        },
        scales: {
            y: {
                beginAtZero: true,
                grid: { display: false },
                ticks: { stepSize: 1 }
            },
            x: {
                grid: { display: false }
            }
        }
    };

    // const handleModelChange = (e) => {
    //     const selectedModel = e.target.value;

    //     const selectedAsset = assetsList.find(
    //         item =>
    //             item.assets_type === selectedAssetsType &&
    //             item.model === selectedModel
    //     );

    //     setFormData({
    //         ...formData,
    //         model: selectedModel,
    //         assets_code: selectedAsset?.assets_code || "",   
    //     });
    // };

    const handleCloseDialog = useCallback(() => {
        setDialogOpen(false);
        setFormData({
            assets_type: '',
            category: '',
            assets_code: '',
            mobile_number: '',
            sim_name: '',
            plan_type: '',
            plan_amount: '',
            validity_days: '',
            model: '',
            brand: '',
            status: '',
            assigned_by: '',
            assigned_to: '',
            purchase_date: '',
            purchase_cost: '',
            purchased_by: '',
            vendor_supplier: '',
            warranty_details: '',
            warranty_end_date: '',
            warranty_start_date: '',
            state: '',
            division: '',
            station_name: '',
            station_code: '',
        });

        setSelectedState(null);
    }, []);

    const handleCloseSnackbar = () => {
        setSnackbar({ open: false, message: '', severity: 'success' });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Location validation
        if (!selectedState || !selectedDivision || !selectedStationName) {
            setSnackbar({ open: true, message: 'Please select State, Division, and Station Name', severity: 'error' });
            return;
        }

        // Basic required check
        if (!formData.assets_type || !formData.assets_code || !formData.category || !formData.status ||
            !formData.assigned_to || !formData.assigned_by || formData.warranty_details === "" ||
            formData.warranty_details === undefined) {
            setSnackbar({ open: true, message: 'Please fill required fields', severity: 'error' });
            return;
        }

        const payload = {
            assets_type: formData.assets_type,
            assets_code: formData.assets_code,
            category: formData.category,
            mobile_number: formData.mobile_number,
            sim_name: formData.sim_name,
            plan_type: formData.plan_type,
            plan_amount: formData.plan_amount,
            validity_days: formData.validity_days,
            brand: formData.brand,
            model: formData.model,
            status: formData.status,
            assigned_to: formData.assigned_to,
            assigned_by: formData.assigned_by,
            purchase_date: formData.purchase_date,
            purchase_cost: formData.purchase_cost,
            purchased_by: formData.purchased_by,
            vendor_supplier: formData.vendor_supplier,
            warranty_details: formData.warranty_details,
            warranty_start_date: formData.warranty_start_date,
            warranty_end_date: formData.warranty_end_date,

            assets_document: formData.assets_document,
            warranty_document: formData.warranty_document,
            billing_document: formData.billing_document,

            // Location fields
            state: selectedState,
            division: selectedDivision,
            station_name: selectedStationName,
            station_code: selectedStationCode,
            daysDifference: daysDifference
        };

        try {
            await dispatch(createAssets(payload)).unwrap();
            setSnackbar({ open: true, message: 'Asset added successfully!', severity: 'success' });
            setShowAssetForm(false);
            setDialogOpen(false);
            setFormData({
                assets_type: '',
                category: '',
                assets_code: '',
                model: '',
                brand: '',
                mobile_number: '',
                sim_name: '',
                plan_type: '',
                plan_amount: '',
                validity_days: '',
                status: '',
                assigned_by: '',
                assigned_to: '',
                purchase_date: '',
                purchase_cost: '',
                vendor_supplier: '',
                warranty_details: '',
                warranty_end_date: '',
                warranty_start_date: '',
                state: '',
                division: '',
                station_name: '',
                station_code: '',
            });

            // Reset location selections
            setSelectedState('');
            setSelectedDivision('');
            setSelectedStationName('');
            setSelectedStationCode('');
            // Refresh assets list
            dispatch(fetchAssets());
        } catch (err) {
            setSnackbar({ open: true, message: 'Failed to add asset: ' + (err.message || err), severity: 'error' });
        }
    };
    // const divisionForState =
    //     divisions.find(d => d.state === selectedState)?.division || '';

    // const stationNameForState =
    //     stationNames.find(d => d.state === selectedState)?.station_name || '';

    // const stationCodeForState =
    //     stationCodes.find(d => d.state === selectedState)?.station_code || '';

    const divisionsForState = [
        ...new Set(
            divisions
                .filter(d => d.state === selectedState)
                .map(d => d.division)
        )
    ];

    const uniqueDivisions = [
        ...new Set(
            divisions
                .filter(d => d.state === formData.state)
                .map(d => d.division)
        )
    ];

    const uniqueStations = [
        ...new Set(
            stationNames
                .filter(d => d.state === formData.state)
                .map(d => d.station_name)
        )
    ];

    const stationsForState = stationNames.filter(s => s.state === selectedState);

    const stationsCodeForState = stationCodes.filter(s => s.state === selectedState);

    const handleUpdate = () => {
        if (!formData.id) {
            setSnackbar({ open: true, message: 'Asset selection is missing', severity: 'error' });
            return;
        }

        if (transferMode === 'person') {
            if (!transferToUserId) {
                setSnackbar({ open: true, message: 'Please select transfer user', severity: 'error' });
                return;
            }
            if (!formData.assigned_to) {
                setSnackbar({ open: true, message: 'Current assigned user is missing', severity: 'error' });
                return;
            }
        }

        if (transferMode === 'location' && !selectedTransferLocationId) {
            setSnackbar({ open: true, message: 'Please select transfer location', severity: 'error' });
            return;
        }

        const data = new FormData();

        Object.entries(formData).forEach(([key, value]) => {
            if (
                value !== null && value !== undefined && value !== '' &&
                !['assets_document', 'billing_document', 'warranty_document'].includes(key)
            ) {
                // Skip fields this transfer mode is about to overwrite below —
                // otherwise FormData ends up with two entries under the same key,
                // and the backend receives an array instead of a string (the 400 error).
                if (transferMode === 'person' && key === 'assigned_to') return;
                if (transferMode === 'location' && ['state', 'division', 'station_name', 'station_code'].includes(key)) return;
                data.append(key, value);
            }
        });

        // Build a human-readable summary for the success toast
        let transferSummary = '';

        if (transferMode === 'person') {
            const fromUser = assetUsers.find(u => Number(u.id) === Number(formData.assigned_to));
            const toUser = assetUsers.find(u => Number(u.id) === Number(transferToUserId));
            const fromName = fromUser ? `${fromUser.firstName} ${fromUser.lastName}` : 'Unassigned';
            const toName = toUser ? `${toUser.firstName} ${toUser.lastName}` : 'Unassigned';
            transferSummary = `${fromName} → ${toName}`;

            data.append('old_assigned_to', String(formData.assigned_to || ''));
            data.append('assigned_to', String(transferToUserId));
            if (transferRemarks) data.append('transfer_remarks', transferRemarks);
        }

        if (transferMode === 'location') {
            const selectedLocation = locationOptions.find(loc => String(loc.id) === String(selectedTransferLocationId));
            if (selectedLocation) {
                const normalizedState = Array.isArray(selectedLocation.state) ? selectedLocation.state[0] : selectedLocation.state || '';
                const normalizedDivision = Array.isArray(selectedLocation.division) ? selectedLocation.division[0] : selectedLocation.division || '';
                const normalizedStationName = Array.isArray(selectedLocation.stationName) ? selectedLocation.stationName[0] : selectedLocation.stationName || '';
                const normalizedStationCode = Array.isArray(selectedLocation.stationCode) ? selectedLocation.stationCode[0] : selectedLocation.stationCode || '';

                data.append('state', normalizedState);
                data.append('division', normalizedDivision);
                data.append('station_name', normalizedStationName);
                data.append('station_code', normalizedStationCode);

                const fromLocation = formData.station_name ? `${formData.station_name} (${formData.station_code || '-'})` : 'Unassigned';
                const toLocation = `${normalizedStationName} (${normalizedStationCode || '-'})`;
                transferSummary = `${fromLocation} → ${toLocation}`;
            }
            if (transferRemarks) data.append('transfer_remarks', transferRemarks);
        }

        dispatch(updateAssets({
            id: formData.id,
            assetsData: data
        }))
            .unwrap()
            .then(() => {
                setSnackbar({
                    open: true,
                    message: transferSummary
                        ? `Asset transferred successfully: ${transferSummary}`
                        : 'Asset transferred successfully',
                    severity: 'success'
                });
                dispatch(fetchAssets());
                setOpenEditDialog(false);
                setEditAction('transfer');
                setTransferMode('person');
                setTransferToUserId('');
                setTransferRemarks('');
                setSelectedTransferLocationId('');
            })
            .catch((err) => {
                console.error(err);
                setSnackbar({
                    open: true,
                    message: typeof err === 'string' ? err : (err?.message || 'Transfer failed'),
                    severity: 'error'
                });
            });
    };

    const handleExportAssets = () => {
        if (!filteredAssets || filteredAssets.length === 0) {
            setSnackbar({ open: true, message: 'No assets to export', severity: 'error' });
            return;
        }

        const formatHistoryDate = (d) => d ? new Date(d).toLocaleDateString('en-GB') : '-';

        // ── Sheet 1: Assets ──────────────────────────────
        const exportData = filteredAssets.map((asset, index) => ({
            "S.No": index + 1,
            "Asset Type": asset.assets_type || "-",
            "Asset Code": asset.assets_code || "-",
            "Mobile Number": asset.mobile_number || "-",
            "Sim Name": asset.sim_name || "-",
            "Plan Type": asset.plan_type || "-",
            "Recharge Amount": asset.plan_amount || "-",
            "Validity Days": asset.validity_days || "-",
            "Model": asset.model || "-",
            "Brand": asset.brand || "-",
            "Status": asset.status || "-",
            "Assigned By": asset.assigned_by || "-",
            "State": asset.state || "-",
            "Division": asset.division || "-",
            "Station Name": asset.station_name || "-",
            "Station Code": asset.station_code || "-",
            "Purchase Date": asset.purchase_date || "-",
            "Purchase Cost": asset.purchase_cost || "-",
            "Vendor Supplier": asset.vendor_supplier || "-",
            "Assets Have a Warranty ?": asset.warranty_details || "-",
            "Warranty Start Date": asset.warranty_start_date || "-",
            "Warranty End Date": asset.warranty_end_date || "-",
        }));

        // ── Sheet 2: Transfer History (one row per transfer) ──────────────────────────────
        const transferData = [];
        filteredAssets.forEach((asset) => {
            (asset.AssetsassignmentHistory || []).forEach((h) => {
                transferData.push({
                    "Asset Code": asset.assets_code || "-",
                    "Asset Type": asset.assets_type || "-",
                    "Station Name": asset.station_name || "-",
                    "From User": h.SToldUser ? `${h.SToldUser.firstName} ${h.SToldUser.lastName}` : 'Unassigned',
                    "From Department": h.SToldUser?.department || "-",
                    "To User": h.STnewUser ? `${h.STnewUser.firstName} ${h.STnewUser.lastName}` : 'Unassigned',
                    "To Department": h.STnewUser?.department || "-",
                    "Changed By": h.STchangedByUser ? `${h.STchangedByUser.firstName} ${h.STchangedByUser.lastName}` : "-",
                    "Transferred On": formatHistoryDate(h.transferred_at),
                });
            });
        });

        // ── Sheet 3: Repair History (one row per repair) ──────────────────────────────
        const repairData = [];
        filteredAssets.forEach((asset) => {
            (asset.repairHistory || []).forEach((r) => {
                repairData.push({
                    "Asset Code": asset.assets_code || "-",
                    "Asset Type": asset.assets_type || "-",
                    "Station Name": asset.station_name || "-",
                    "Issue Description": r.issue_description || "-",
                    "Repair Status": r.repair_status || "-",
                    "Repair Vendor": r.repair_vendor || "-",
                    "Sent Date": formatHistoryDate(r.sent_date),
                    "Actual Return Date": r.actual_return_date ? formatHistoryDate(r.actual_return_date) : "In Process",
                    "Repair Cost": r.repair_cost || "-",
                    "Remarks": r.remarks || "-",
                });
            });
        });

        const workbook = XLSX.utils.book_new();

        const assetsSheet = XLSX.utils.json_to_sheet(exportData);
        XLSX.utils.book_append_sheet(workbook, assetsSheet, "Assets");

        // ✅ Only add these sheets if there's data, so XLSX doesn't error on empty sheets
        const transferSheet = XLSX.utils.json_to_sheet(
            transferData.length > 0 ? transferData : [{ "Note": "No transfer history found" }]
        );
        XLSX.utils.book_append_sheet(workbook, transferSheet, "Transfer History");

        const repairSheet = XLSX.utils.json_to_sheet(
            repairData.length > 0 ? repairData : [{ "Note": "No repair history found" }]
        );
        XLSX.utils.book_append_sheet(workbook, repairSheet, "Repair History");

        const excelBuffer = XLSX.write(workbook, {
            bookType: "xlsx",
            type: "array"
        });

        const data = new Blob(
            [excelBuffer],
            { type: "application/octet-stream" }
        );

        downloadBlob(data, 'Station_Assets.xlsx');
    };

    const handleFilterChange = (field, value) => {
        dispatch(setFilters({ [field]: value }));
        setCurrentPage(1); // Reset to first page when filtering
    };

    const isImageFile = (filePath) => {
        if (!filePath) return false;
        return /\.(png|jpg|jpeg|webp)$/i.test(filePath);
    };

    const isRecentTransferHistory = (history) => {
        return !!(
            history?.transferred_at &&
            (Date.now() - new Date(history.transferred_at).getTime()) <= 3 * 24 * 60 * 60 * 1000
        );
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
                // doc.addImage(logoData, 'PNG', logoX, margin, logoSize, logoSize);
                doc.addImage(logoData, "PNG", logoX, 5, logoSize, logoSize);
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
                [
                    'Department:',
                    String(selectedAsset.departmentInfo?.name || '-')
                ],
                ['Model:', selectedAsset.model || '-'],
                ['Brand:', selectedAsset.brand || '-'],

            ];
            // ✅ If asset type is SIM → add extra rows
            if (selectedAsset.assets_type === 'SIM') {
                leftColumnDetails.push(
                    ['Mobile Number:', selectedAsset.mobile_number || '-'],
                    ['SIM Name:', selectedAsset.sim_name || '-'],
                    ['Plan Type:', selectedAsset.plan_type || '-'],
                    ['Recharge Amount:', selectedAsset.plan_amount || '-']
                );

                if (selectedAsset.plan_type === "Custom") {
                    leftColumnDetails.push(
                        ['Validity Days:', selectedAsset.validity_days || '-']
                    );
                }
            }


            // Right column details
            const rightColumnDetails = [
                ['Status:', selectedAsset.status || '-'],
                ['Categories:', selectedAsset.category?.name || '-'],
                [
                    'Assigned To:',
                    String(selectedAsset.assignedUser?.firstName || '-')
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
                doc.text(String(value || '-'), margin + 35, y, { maxWidth: colWidth - 35 });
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
                ['Purchase Cost:', `Rs. ${selectedAsset.purchase_cost || '-'}`],
                ['Purchased By:', selectedAsset.purchased_by || '-'],
                ['Vendor & Suppliers:', selectedAsset.vendor_supplier || '-'],
            ];

            const purchasingRight = [
                ['Assets Have a Warranty ?', String(selectedAsset.warranty_details || '-')],
                ['Warranty Start Date:', formatDate(selectedAsset.warranty_start_date)],
                ['Warranty End Date:', formatDate(selectedAsset.warranty_end_date)],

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
            /* ---------------- DOCUMENTS SECTION ---------------- */

            const documents = [
                { label: 'Asset Doc', file: selectedAsset.assets_document },
                { label: 'Billing Doc', file: selectedAsset.billing_document },
                { label: 'Warranty Doc', file: selectedAsset.warranty_document }
            ].filter(doc => doc.file); // remove empty ones

            if (documents.length > 0) {

                // Page break safety
                if (yPosition + 20 > pageHeight - 20) {
                    doc.addPage();
                    yPosition = margin;
                }

                // Section title
                doc.setFont(undefined, 'bold');
                doc.setFontSize(12);
                doc.text('Documents', margin, yPosition);
                yPosition += 8;

                doc.setFontSize(10);
                doc.setFont(undefined, 'normal');

                let docX = margin;

                documents.forEach(({ label, file }) => {

                    const fileUrl = `${API_BASE}/${file}`;

                    doc.setFont(undefined, 'bold');
                    doc.text(`${label}:`, docX, yPosition);

                    doc.setFont(undefined, 'normal');
                    doc.setTextColor(41, 128, 185);

                    doc.textWithLink(
                        'View',
                        docX + 22,
                        yPosition,
                        { url: fileUrl }
                    );

                    doc.setTextColor(0, 0, 0);

                    docX += 55; // space between columns
                });

                yPosition += 10;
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

    const generateAssetPDF = async (assetsToPrint, assignedUser, stationName = null) => {
        if (!assetsToPrint || assetsToPrint.length === 0) return;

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

            // --- Helper: Add Header (Logo + Title) ---
            // We'll call this once at the start, or maybe on new pages? 
            // For now, let's just add it at the top of the document.

            // Load and add Ninja Media Logo in top right corner
            const logoPath = NinjaLogo;
            const logoSize = 30;
            const logoX = pageWidth - logoSize - margin;

            // Create an image element and load the logo
            const loadLogoImage = () => {
                return new Promise((resolve, reject) => {
                    const img = new Image();
                    img.crossOrigin = 'anonymous';
                    img.onload = () => {
                        try {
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
            doc.text('Station Asset Handover Report', margin, yPosition);
            yPosition += 10;

            // Company Name
            doc.setFontSize(11);
            doc.setTextColor(100, 100, 100);
            doc.text('Ninja Media Inventory Management System', margin, yPosition);
            yPosition += 8;

            // User / Station Details Section
            if (stationName) {
                doc.setFontSize(12);
                doc.setTextColor(0, 0, 0);
                doc.text(`Station: ${stationName}`, margin, yPosition);
                yPosition += 8;
            } else if (assignedUser) {
                doc.setFontSize(12);
                doc.setTextColor(0, 0, 0);
                doc.text(`Assigned To: ${assignedUser.firstName} ${assignedUser.lastName}`, margin, yPosition);
                yPosition += 8;
            } else {
                doc.setFontSize(12);
                doc.setTextColor(0, 0, 0);
                doc.text(`Assigned To: Unassigned`, margin, yPosition);
                yPosition += 8;
            }


            // Divider line
            doc.setDrawColor(41, 128, 185);
            doc.line(margin, yPosition, pageWidth - margin, yPosition);
            yPosition += 10;


            // --- Iterate over Assets ---
            for (let i = 0; i < assetsToPrint.length; i++) {
                const asset = assetsToPrint[i];
                const assetIndex = i + 1;

                // Check for page break safety before starting a new asset block
                // A rough estimate for an asset block without images is about 80-100 units.
                if (yPosition + 60 > pageHeight - 20) {
                    doc.addPage();
                    yPosition = margin;
                }

                // Asset Header
                doc.setFontSize(14);
                doc.setTextColor(41, 128, 185);
                doc.setFont(undefined, 'bold');
                doc.text(`Asset #${assetIndex}: ${asset.assets_name || 'Asset'}`, margin, yPosition);
                yPosition += 8;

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
                    ['Asset Type:', asset.assets_type || '-'],
                    ['Asset Code:', asset.assets_code || '-'],
                    ['Category:', (typeof asset.category === 'object' && asset.category ? asset.category.name : asset.category) || '-'],
                    ['Model:', asset.model || '-'],
                ];

                if (asset.assets_type === 'SIM') {
                    leftColumnDetails.push(
                        ['Mobile Number:', asset.mobile_number || '-'],
                        ['SIM Name:', asset.sim_name || '-'],
                        ['Plan Type:', asset.plan_type || '-'],
                        ['Recharge Amount:', asset.plan_amount || '-'],
                        ['Validity Days:', asset.validity_days || '-'],
                    );
                }

                // Right column details
                const rightColumnDetails = [
                    ['Brand:', asset.brand || '-'],
                    ['Status:', asset.status || '-'],
                    ['Assigned By:', asset.assigned_by || '-'],
                ];

                const startY = yPosition;

                // Draw left column
                leftColumnDetails.forEach(([label, value], index) => {
                    const y = startY + (index * 7);
                    doc.setFont(undefined, 'bold');
                    doc.text(label, margin, y);
                    doc.setFont(undefined, 'normal');
                    doc.text(String(value), margin + 35, y, { maxWidth: colWidth - 35 });
                });

                // Draw right column
                const rightColX = margin + colWidth + margin;
                rightColumnDetails.forEach(([label, value], index) => {
                    const y = startY + (index * 7);
                    doc.setFont(undefined, 'bold');
                    doc.text(label, rightColX, y);
                    doc.setFont(undefined, 'normal');
                    doc.text(String(value), rightColX + 35, y, { maxWidth: colWidth - 35 });
                });

                yPosition = startY + (Math.max(leftColumnDetails.length, rightColumnDetails.length) * 7) + 5;

                // Location Details Section
                doc.setFont(undefined, 'bold');
                doc.setFontSize(12);
                doc.text('Location Details', margin, yPosition);
                yPosition += 8;

                doc.setFontSize(10);
                doc.setFont(undefined, 'normal');

                const locationLeft = [
                    ['State:', asset.state || '-'],
                    ['Division:', asset.division || '-'],
                ];

                const locationRight = [
                    ['Station Name:', asset.station_name || '-'],
                    ['Station Code:', asset.station_code || '-'],
                ];

                const locationStartY = yPosition;

                // Draw left column
                locationLeft.forEach(([label, value], index) => {
                    const y = locationStartY + (index * 7);
                    doc.setFont(undefined, 'bold');
                    doc.text(label, margin, y);
                    doc.setFont(undefined, 'normal');
                    doc.text(String(value), margin + 35, y, { maxWidth: colWidth - 35 });
                });

                // Draw right column
                locationRight.forEach(([label, value], index) => {
                    const y = locationStartY + (index * 7);
                    doc.setFont(undefined, 'bold');
                    doc.text(label, rightColX, y);
                    doc.setFont(undefined, 'normal');
                    doc.text(String(value), rightColX + 35, y, { maxWidth: colWidth - 35 });
                });

                yPosition = locationStartY + (Math.max(locationLeft.length, locationRight.length) * 7) + 5;

                // Purchasing Details Section
                doc.setFont(undefined, 'bold');
                doc.setFontSize(12);
                doc.text('Purchasing Details', margin, yPosition);
                yPosition += 8;

                doc.setFontSize(10);
                doc.setFont(undefined, 'normal');

                const purchasingLeft = [
                    ['Purchase Date:', formatDate(asset.purchase_date)?.split('T')[0] || '-'],
                    ['Purchase Cost:', `₹${asset.purchase_cost || '-'}`],
                    ['Purchased By:', `${asset.purchased_by || '-'}`],
                    ['Vendor & Suppliers:', asset.vendor_supplier || '-'],
                ];

                const purchasingRight = [
                    ['Warranty Details:', asset.warranty_details],
                    ['Warranty Start Date:', formatDate(asset.warranty_start_date)],
                    ['Warranty End Date:', formatDate(asset.warranty_end_date)],
                ];

                const purchasingStartY = yPosition;

                // Draw left column
                purchasingLeft.forEach(([label, value], index) => {
                    const y = purchasingStartY + (index * 7);
                    doc.setFont(undefined, 'bold');
                    doc.text(label, margin, y);
                    doc.setFont(undefined, 'normal');
                    doc.text(String(value), margin + 45, y, { maxWidth: colWidth - 45 });
                });

                // Draw right column
                purchasingRight.forEach(([label, value], index) => {
                    const y = purchasingStartY + (index * 7);
                    doc.setFont(undefined, 'bold');
                    doc.text(label, rightColX, y);
                    doc.setFont(undefined, 'normal');
                    doc.text(String(value), rightColX + 45, y);
                });

                yPosition = purchasingStartY +
                    Math.max(purchasingLeft.length, purchasingRight.length) * 7 + 10;


                // --------- IMAGES ---------

                const documents = [
                    { label: "Asset Document", file: asset.assets_document },
                    { label: "Warranty Document", file: asset.warranty_document },
                    { label: "Billing Document", file: asset.billing_document }
                ];

                // Filter only available documents
                const availableDocs = documents.filter(doc => doc.file);

                if (availableDocs.length > 0) {

                    // Page break safety
                    if (yPosition + 60 > pageHeight - 20) {
                        doc.addPage();
                        yPosition = margin;
                    }

                    doc.setFont(undefined, 'bold');
                    doc.setFontSize(12);
                    doc.text("Attached Documents", margin, yPosition);
                    yPosition += 10;

                    const docWidth = (pageWidth - (margin * 2) - 20) / 3; // 3 columns
                    const imageHeight = 40;

                    for (let i = 0; i < availableDocs.length; i++) {
                        const { label, file } = availableDocs[i];
                        const xPosition = margin + (i * (docWidth + 10));
                        const fileUrl = `${API_BASE}/${file}`;

                        doc.setFontSize(10);
                        doc.setFont(undefined, 'bold');
                        doc.text(label, xPosition, yPosition);

                        let contentY = yPosition + 6;

                        if (isImageFile(file)) {
                            try {
                                doc.addImage(fileUrl, 'PNG', xPosition, contentY, docWidth, imageHeight);
                            } catch (err) {
                                console.warn("Image load failed", err);
                                doc.setFont(undefined, 'normal');
                                doc.setTextColor(41, 128, 185);
                                doc.textWithLink("View Document", xPosition, contentY + 5, { url: fileUrl });
                                doc.setTextColor(0, 0, 0);
                            }
                        } else {
                            doc.setFont(undefined, 'normal');
                            doc.setTextColor(41, 128, 185);
                            doc.textWithLink("View Document", xPosition, contentY + 5, { url: fileUrl });
                            doc.setTextColor(0, 0, 0);
                        }
                    }

                    yPosition += imageHeight + 20;
                }
                // Add separator between assets
                if (i < assetsToPrint.length - 1) {
                    doc.setDrawColor(200, 200, 200);
                    doc.line(margin, yPosition, pageWidth - margin, yPosition);
                    yPosition += 10;
                }
            } // End Loop


            // Footer
            doc.setFontSize(9);
            doc.setTextColor(150, 150, 150);
            const pageCount = doc.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.text(`Generated on: ${new Date().toLocaleString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })} - Page ${i} of ${pageCount}`, margin, pageHeight - 10);
            }

            // Save PDF
            const userName = assignedUser ? `${assignedUser.firstName}_${assignedUser.lastName}` : (stationName || 'Unassigned');
            if (assetsToPrint.length === 1 && !stationName) {
                doc.save(`Asset_${assetsToPrint[0].id}_${userName}.pdf`);
            } else {
                doc.save(`Assets_Group_${userName}.pdf`);
            }
        } catch (error) {
            console.error('Error generating PDF:', error);
            setSnackbar({ open: true, message: 'Failed to generate PDF', severity: 'error' });
        }
    };

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [assetSortBy, setAssetSortBy] = useState('station');
    const [assetSortOrder, setAssetSortOrder] = useState('asc');
    const [assetSortMenuAnchor, setAssetSortMenuAnchor] = useState(null);

    const onPageChange = (page) => {
        setCurrentPage(page);
    };

    // const handleRefresh = () => {

    const filteredAssets = assets.filter((asset) => {
        // --- Role & Department Based Filtering ---
        const userDept = (user?.department || '').toLowerCase();
        const isAccountsManager = user?.role === 'MANAGER' && (userDept.includes('account') || userDept.includes('finance'));

        // ✅ Accounts/Finance Manager sees everything, same as CEO/Admin — they need
        // org-wide visibility to review repair invoices regardless of department.
        const isCEOorAdmin = ['CEO', 'ADMIN'].includes(user?.role) || isAccountsManager;
        const isManager = user?.role === 'MANAGER' && !isAccountsManager;
        const isStaff = user?.role === 'STAFF';

        // Check if asset belongs to user or their department (if manager)
        let matchesRole = true;
        if (isStaff) {
            matchesRole = Number(asset.assigned_to) === user?.id;
        } else if (isManager) {
            const assetDept = asset.assignedUser?.departmentInfo?.name || asset.assignedUser?.department;
            matchesRole = Number(asset.assigned_to) === user?.id || assetDept === user?.department;
        }

        if (!matchesRole && !isCEOorAdmin) return false;

        const matchesState =
            !filters.state || asset.state === filters.state;

        const matchesDivision =
            !filters.division ||
            asset.division?.toLowerCase() === filters.division.toLowerCase();

        const matchesStationName =
            !filters.station_name ||
            asset.station_name?.toLowerCase().includes(filters.station_name.toLowerCase());

        const matchesCategory =
            !filters.category ||
            (typeof asset.category === 'object'
                ? asset.category?.name?.toLowerCase() === filters.category.toLowerCase()
                : String(asset.category)?.toLowerCase() === filters.category.toLowerCase());

        const matchesSearch =
            !filters.search ||
            asset.state?.toLowerCase().includes(filters.search.toLowerCase()) ||
            asset.division?.toLowerCase().includes(filters.search.toLowerCase()) ||
            asset.station_name?.toLowerCase().includes(filters.search.toLowerCase()) ||
            asset.station_code?.toLowerCase().includes(filters.search.toLowerCase()) ||
            asset.assets_code?.toLowerCase().includes(filters.search.toLowerCase()) ||
            asset.model?.toLowerCase().includes(filters.search.toLowerCase()) ||
            `${asset.assignedUser?.firstName || ''} ${asset.assignedUser?.lastName || ''}`.toLowerCase().includes(filters.search.toLowerCase()) || // ✅ search by assigned user's name
            String(asset.assigned_by || '').toLowerCase().includes(filters.search.toLowerCase()) ||
            asset.assets_type?.toLowerCase().includes(filters.search.toLowerCase());
        return (
            matchesState &&
            matchesDivision &&
            matchesStationName &&
            matchesCategory &&
            matchesSearch
        );
    });

    const sortedFilteredAssets = useMemo(() => {
        const arr = [...filteredAssets];
        const getVal = (asset) => {
            switch (assetSortBy) {
                case 'assignedTo':
                    return `${asset.assignedUser?.firstName || ''} ${asset.assignedUser?.lastName || ''}`.trim().toLowerCase();
                case 'assetCode':
                    return (asset.assets_code || '').toLowerCase();
                case 'category':
                    return (typeof asset.category === 'object' ? asset.category?.name : asset.category || '').toLowerCase();
                case 'purchaseDate':
                    return asset.purchase_date ? new Date(asset.purchase_date).getTime() : 0;
                default:
                    return (asset.station_name || '').toLowerCase();
            }
        };
        arr.sort((a, b) => {
            const av = getVal(a), bv = getVal(b);
            let cmp;
            if (typeof av === 'number' && typeof bv === 'number') {
                cmp = av - bv;
            } else {
                cmp = String(av).localeCompare(String(bv));
            }
            return assetSortOrder === 'asc' ? cmp : -cmp;
        });
        return arr;
    }, [filteredAssets, assetSortBy, assetSortOrder]);

    const totalPages = Math.ceil(sortedFilteredAssets.length / itemsPerPage);
    const paginatedAssets = sortedFilteredAssets.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const groupedAssets = Object.values(
        (paginatedAssets || []).reduce((acc, asset) => {
            const stationKey = `${asset.station_name}_${asset.station_code}`;

            if (!acc[stationKey]) {
                acc[stationKey] = {
                    station_name: asset.station_name,
                    station_code: asset.station_code,
                    assets: []
                };
            }

            acc[stationKey].assets.push(asset);
            return acc;
        }, {})
    );
    const handleEditGroup = (group) => {
        console.log("Edit group:", group);
    };

    const handleDeleteGroup = (group) => {
        console.log("Delete group:", group);
    };
    // const grouped = filteredAssets.reduce((acc, loc) => {
    //     const key = `${loc.state}__${loc.division}__${loc.stationName}__${loc.stationCode}`;
    //     if (!acc[key]) acc[key] = [];
    //     acc[key].push(loc);
    //     return acc;
    // }, {});

    // When user selects a station name
    const handleStationChange = (event, newValue) => {
        const name = newValue;
        setSelectedStationName(name);

        const index = stationNames.findIndex(
            s => s.state === selectedState && s.station_name === name
        );

        setSelectedStationCode(stationCodes[index]?.station_code || '');
    };

    const handleupdateStationChange = (e) => {
        const name = e.target.value;

        const index = stationNames.findIndex(
            s => s.station_name === name
        );

        const code = stationCodes[index]?.station_code || '';

        setFormData(prev => ({
            ...prev,
            station_name: name,
            station_code: code   // now string
        }));

        console.log("Selected Station Name:", name);
        console.log("Selected Station Code:", code);
    };

    useEffect(() => {
        dispatch(fetchAssets());
        dispatch(fetchlocationStates());
        // dispatch(fetchUsers());
    }, [dispatch]);

    const fetchAssetUsers = async () => {
        try {
            const response = await api.get('/assets/stationUsers');
            setAssetUsers(response.data.users || []);
        } catch (error) {
            console.error('Error fetching asset users:', error);
        }
    };
    const fetchLocations = async () => {
        try {
            const response = await api.get('/locations?limit=500');
            setLocationOptions(response.data?.data?.locations || []);
        } catch (error) {
            console.error('Error fetching locations:', error);
        }
    };
    const fetchDepartments = async () => {
        try {
            const response = await api.get('/hoAssets/departments');
            setAllDepartments(response.data);
        } catch (error) {
            console.error('Error fetching departments:', error);
        }
    };

    const fetchCategories = async () => {
        try {
            const response = await api.get('/assetsType/categories');
            setAllCategories(response.data.data || []);
        } catch (error) {
            console.error('Error fetching categories:', error);
        }
    };

    useEffect(() => {
        fetchAssetUsers();
        fetchLocations();
        fetchDepartments();
        fetchCategories();
    }, []);

    const activeAssetsCount =
        assets?.filter(asset => asset?.status === 'Available').length || 0;

    const activeAssetsState =
        assets?.filter(asset => asset?.state).length || 0;



    // const activeAssetsState = new Set(
    //     assets?.map(asset => asset.state)
    // ).size || 0;


    const categories = [
        "IT Equipment",
        "Office Equipment",
        "Networking",
        "Electronics"
    ];
    const totalCategory = categories?.length || 0;

    const stateWiseData = Object.values(
        (assets || [])
            .filter(asset => asset && asset.state) // 🔥 Prevent undefined
            .reduce((acc, asset) => {
                const state = asset.state;

                if (!acc[state]) {
                    acc[state] = {
                        state: state,
                        assetCount: 0
                    };
                }

                acc[state].assetCount += 1;
                return acc;
            }, {})
    );


    const modelWiseData = Object.values(
        assets.reduce((acc, asset) => {
            const model = asset.model;

            if (!model) return acc;

            if (!acc[model]) {
                acc[model] = {
                    model: model,
                    count: 0
                };
            }

            acc[model].count += 1;
            return acc;
        }, {})
    );


    const [chartOptions, setChartOptions] = useState({
        title: {
            text: 'State-wise Assets'
        },
        data: [],
        series: [
            {
                type: 'bar',
                xKey: 'state',
                yKey: 'assetCount',
                yName: 'No. of Assets'
            }
        ],
        axes: [
            { type: 'category', position: 'bottom', title: { text: 'State' } },
            { type: 'number', position: 'left', title: { text: 'Assets Count' } }
        ]
    });
    const [modelPieOptions, setModelPieOptions] = useState({
        title: {
            text: 'Model-wise Asset Distribution'
        },
        data: [],
        series: [
            {
                type: 'pie',
                angleKey: 'count',
                legendItemKey: 'model',
                calloutLabelKey: 'model',
            }
        ]
    });

    useEffect(() => {
        setChartOptions(prev => ({
            ...prev,
            data: stateWiseData
        }));
    }, [stateWiseData]);
    useEffect(() => {
        setModelPieOptions(prev => ({
            ...prev,
            data: modelWiseData
        }));
    }, [modelWiseData]);

    useEffect(() => {
        calculateDays(formData.warranty_start_date, formData.warranty_end_date);
    }, [formData.warranty_start_date, formData.warranty_end_date]);


    const calculateDays = (start, end) => {
        if (start && end) {
            // Create Date objects from the input values (which are strings)
            const startDateObj = new Date(start);
            const endDateObj = new Date(end);

            // Calculate the time difference in milliseconds
            const timeDiff = endDateObj.getTime() - startDateObj.getTime();

            // Convert milliseconds to days (1000ms * 60s * 60m * 24h)
            const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));

            setDaysDifference(days);
        }
    }

    const handleStartDateChange = (event) => {
        const start = event.target.value;
        setFormData({ ...formData, warranty_start_date: event.target.value })
        setStartDate(start);
        calculateDays(start, endDate);
    };

    const handleEndDateChange = (event) => {
        const end = event.target.value;
        setFormData({ ...formData, warranty_end_date: event.target.value })
        setEndDate(end);
        calculateDays(startDate, end);
    }

    return (
        <>
            <Box sx={{ p: { xs: isUltraCompact ? 1 : 2, lg: 4 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
                {/* Header Section */}
                <Box sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', lg: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'flex-start', lg: 'center' },
                    gap: { xs: 3, md: 2 },
                    mb: { xs: 4, md: 6, sm: 0 },
                    flexWrap: 'wrap'
                }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, md: 2.5 } }}>
                        <Box
                            component="img"
                            src="/assets/stationwise_assets.svg"
                            sx={{
                                width: { xs: isUltraCompact ? 62 : 80, md: 104 },
                                height: { xs: isUltraCompact ? 62 : 80, md: 104 },
                                p: 0,
                                backgroundColor: 'transparent',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                objectFit: 'contain'
                            }}
                        />
                        <Box>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontWeight: 700,
                                    color: '#2A3547',
                                    lineHeight: 1.2,
                                    fontSize: { xs: isUltraCompact ? '1.15rem' : '1.5rem', md: '2.125rem' },
                                    textTransform: 'uppercase'
                                }}
                            >
                                STATION WISE ASSETS
                            </Typography>
                            <Typography
                                variant="body1"
                                sx={{
                                    color: '#5A6A85',
                                    fontWeight: 400,
                                    mt: 0.5,
                                    fontSize: { xs: isUltraCompact ? '0.75rem' : '0.875rem', md: '1rem' }
                                }}
                            >
                                Manage and track organizational assets across departments and locations
                            </Typography>
                        </Box>
                    </Box>
                    <Box sx={{
                        display: 'flex',
                        gap: 2,
                        width: { xs: '100%', md: 'auto' },
                        justifyContent: { xs: 'flex-start', md: 'flex-end' }
                    }}>
                        <Button
                            variant="contained"
                            startIcon={<Plus size={20} />}
                            onClick={() => {
                                navigate('/inventory/add-stationAssets')
                            }}
                            sx={{
                                borderRadius: '4px',
                                px: isUltraCompact ? 2 : 3.5,
                                py: isUltraCompact ? 1 : 1.5,
                                backgroundColor: '#0085db',
                                boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
                                flex: { xs: 1, md: 'none' },
                                '&:hover': { backgroundColor: '#006bbd', transform: 'translateY(-2px)' },
                                textTransform: 'none',
                                fontWeight: 600,
                                fontSize: isUltraCompact ? '12px' : '15px'
                            }}
                        >
                            Add Assets
                        </Button>
                        <Button
                            variant="outlined"
                            startIcon={<VisibilityIcon size={20} />}
                            onClick={() => {
                                dispatch(setFilters({
                                    state: '',
                                    division: '',
                                    station: '',
                                    category: '',
                                    search: ''
                                }));
                                scrollToTable();
                            }}
                            sx={{
                                borderRadius: '4px',
                                px: isUltraCompact ? 2 : 3.5,
                                py: isUltraCompact ? 1 : 1.5,
                                color: '#0085db',
                                borderColor: '#0085db',
                                flex: { xs: 1, md: 'none' },
                                '&:hover': {
                                    borderColor: '#006bbd',
                                    transform: 'translateY(-2px)'
                                },
                                textTransform: 'none',
                                fontWeight: 600,
                                fontSize: isUltraCompact ? '12px' : '15px'
                            }}
                        >
                            View All
                        </Button>
                    </Box>
                </Box>

                {/* Summary Cards */}
                <Grid container spacing={3} sx={{ mb: 6, mt: { sm: 2 } }}>
                    <Grid item xs={6} sm={4} md={3}>
                        <StatCard
                            title="Total Assets"
                            value={assets.length}
                            icon={<CustomLocationIcon size={24} color="white" />}
                            cornerPatternColor="#ffae1f"
                        />
                    </Grid>
                    <Grid item xs={6} sm={4} md={3}>
                        <StatCard
                            title="Available Assets"
                            value={activeAssetsCount}
                            icon={<Plus size={24} color="white" />}
                            cornerPatternColor="#5D87FF"
                        />
                    </Grid>
                    <Grid item xs={6} sm={4} md={3}>
                        <StatCard
                            title="Total States / UTs"
                            value={activeAssetsState}
                            icon={<CustomLocationIcon size={24} color="white" />}
                            cornerPatternColor="#FA896B"
                        />
                    </Grid>
                    <Grid item xs={6} sm={4} md={3}>
                        <StatCard
                            title="Total Category"
                            value={totalCategory}
                            icon={<ViewLocationsIcon size={24} color="white" />}
                            cornerPatternColor="#13DEB9"
                        />
                    </Grid>
                </Grid>


                {/* <FormControl fullWidth>
                <InputLabel>State *</InputLabel>
                <Select
                    value={selectedState}
                    label="State *"
                    onChange={(e) => {
                        setSelectedState(e.target.value);
                        setShowAssetForm(true);
                        setDialogOpen(true);   // ✅ ADD THIS
                    }}

                >
                    {states.map((state) => (
                        <MenuItem key={state} value={state}>
                            {state}
                        </MenuItem>
                    ))}
                </Select>
            </FormControl> */}

                <Box
                    ref={allAssetsSectionRef}
                    className="mesh-surface"
                    sx={{
                        backgroundColor: 'transparent',
                        borderRadius: '16px',
                        p: isUltraCompact ? 2 : 4,
                        mb: 4,
                        border: '1px solid rgba(255, 255, 255, 0.4)',
                        boxShadow: '0 8px 16px rgba(42, 53, 71, 0.05)'
                    }}
                >
                    <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        alignItems={{ xs: 'stretch', sm: 'center' }}
                        justifyContent="space-between"
                        spacing={2}
                        sx={{ mb: 4 }}
                        padding={{ sm: 0 }}
                    >
                        <Stack direction="row" alignItems="center" spacing={2}>

                            <Box>
                                <Typography variant="h5" sx={{ fontWeight: 700, color: '#2A3547', textTransform: 'uppercase', fontSize: isUltraCompact ? '1.1rem' : '1.5rem' }}>
                                    ALL ASSETS
                                </Typography>
                                <Typography variant="body2" sx={{ color: '#5A6A85', fontSize: isUltraCompact ? '11px' : '14px' }}>
                                    View and filter all registered station assets
                                </Typography>
                            </Box>
                        </Stack>
                        <Stack direction="row" spacing={2} sx={{ width: { xs: '100%', sm: 'auto' } }}>
                            <Button
                                variant="contained"
                                onClick={handleExportAssets}
                                fullWidth={false}
                                startIcon={<DownloadIcon />}
                                sx={{
                                    backgroundColor: '#0085db',
                                    color: 'white',
                                    borderRadius: '4px',
                                    px: isUltraCompact ? 2 : 3,
                                    py: isUltraCompact ? 0.8 : 1,
                                    width: { xs: '100%', sm: 'auto' },
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    fontSize: isUltraCompact ? '12px' : '14px',
                                    boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
                                    '&:hover': { backgroundColor: '#006bbd' }
                                }}
                            >
                                Export All
                            </Button>
                            <Button
                                variant="outlined"
                                onClick={handleLogReport}
                                fullWidth={false}
                                startIcon={<DownloadIcon />}
                                sx={{
                                    color: '#0085db',
                                    borderColor: '#0085db',
                                    borderRadius: '4px',
                                    px: isUltraCompact ? 2 : 3,
                                    py: isUltraCompact ? 0.8 : 1,
                                    width: { xs: '100%', sm: 'auto' },
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    fontSize: isUltraCompact ? '12px' : '14px',
                                    '&:hover': { borderColor: '#006bbd', backgroundColor: '#ECF2FF' }
                                }}
                            >
                                Log Report
                            </Button>
                        </Stack>
                    </Stack>

                    <Box sx={{ mb: 4 }}>
                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={4} md={3}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700, color: '#1A335E', ml: 0.5 }}>
                                    Search Assets
                                </Typography>
                                <TextField
                                    fullWidth
                                    placeholder="By state, division or station..."
                                    value={filters.search}
                                    onChange={(e) => handleFilterChange('search', e.target.value)}
                                    size="medium"
                                    InputProps={{
                                        startAdornment: <Box sx={{ color: '#0085db', mr: 2, display: 'flex' }}><Search size={20} /></Box>
                                    }}
                                    sx={{
                                        '& .MuiOutlinedInput-root': {
                                            borderRadius: '4px',
                                            backgroundColor: '#ffffff',
                                            '& fieldset': {
                                                borderWidth: '1px !important',
                                                borderColor: 'rgba(0, 0, 0, 0.4) !important'
                                            },
                                            '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.6) !important' },
                                            '&.Mui-focused fieldset': {
                                                borderColor: '#0085db !important',
                                                borderWidth: '1px !important'
                                            },
                                            height: filterInputHeight
                                        }
                                    }}
                                />
                            </Grid>
                            <Grid item xs={12} sm={4} md={3}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700, color: '#2A3547', ml: 0.5 }}>
                                    State & UT
                                </Typography>
                                <Box sx={{ position: 'relative' }}>
                                    <Autocomplete
                                        fullWidth
                                        options={states}
                                        value={filters.state || null}
                                        onChange={(e, newValue) => handleFilterChange('state', newValue || '')}
                                        variant="outlined"
                                        disablePortal
                                        openOnFocus
                                        ListboxProps={{
                                            style: {
                                                maxHeight: 240,
                                                color: '#1A335E',
                                                fontWeight: 600,
                                            },
                                        }}
                                        slotProps={{
                                            popper: {
                                                placement: 'bottom-start',
                                                disablePortal: true,
                                                sx: {
                                                    zIndex: 2000
                                                }
                                            },
                                            paper: {
                                                sx: {
                                                    minWidth: '240px',
                                                    maxWidth: '420px',
                                                    borderRadius: '4px',
                                                    mt: 0.5,
                                                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                                                    border: '1px solid #EAEFF4',
                                                    '& .MuiAutocomplete-option': {
                                                        py: 1,
                                                        mx: 1,
                                                        my: 0.2,
                                                        borderRadius: '8px',
                                                        fontWeight: 500,
                                                        fontSize: '14px',
                                                        '&[aria-selected="true"]': {
                                                            backgroundColor: '#0085db !important',
                                                            color: 'white !important'
                                                        },
                                                        '&:hover': {
                                                            backgroundColor: '#ECF2FF !important',
                                                            color: '#0085db !important'
                                                        }
                                                    }
                                                }
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                placeholder="Select State *"
                                                InputProps={{
                                                    ...params.InputProps,
                                                    startAdornment: (
                                                        <InputAdornment position="start" sx={{ pl: 1 }}>
                                                            <MapPin size={18} color="#0085db" />
                                                        </InputAdornment>
                                                    ),
                                                }}
                                                sx={{
                                                    '& .MuiOutlinedInput-root': {
                                                        borderRadius: '12px',
                                                        backgroundColor: '#ffffff',
                                                        '& fieldset': {
                                                            borderWidth: '1px !important',
                                                            borderColor: 'rgba(0, 0, 0, 0.4) !important'
                                                        },
                                                        '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.6) !important' },
                                                        '&.Mui-focused fieldset': {
                                                            borderColor: '#0085db !important',
                                                            borderWidth: '1px !important'
                                                        },
                                                        height: filterInputHeight,
                                                        paddingTop: '0px',
                                                        paddingBottom: '0px',
                                                        '& .MuiAutocomplete-input': {
                                                            padding: '0 14px'
                                                        }
                                                    }
                                                }}
                                            />
                                        )}
                                    />
                                </Box>
                            </Grid>
                            <Grid item xs={12} sm={4} md={3}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700, color: '#2A3547', ml: 0.5 }}>
                                    Division
                                </Typography>
                                <Box sx={{ position: 'relative' }}>
                                    <Autocomplete
                                        fullWidth
                                        options={filterDivisions}
                                        value={filters.division || null}
                                        onChange={(e, newValue) => handleFilterChange('division', newValue || '')}
                                        variant="outlined"
                                        disablePortal
                                        openOnFocus
                                        ListboxProps={{
                                            style: {
                                                maxHeight: 240,
                                                color: '#1A335E',
                                                fontWeight: 600,
                                            },
                                        }}
                                        slotProps={{
                                            popper: {
                                                placement: 'bottom-start',
                                                disablePortal: true,
                                                sx: {
                                                    zIndex: 2000
                                                }
                                            },
                                            paper: {
                                                sx: {
                                                    minWidth: '240px',
                                                    maxWidth: '420px',
                                                    borderRadius: '4px',
                                                    mt: 0.5,
                                                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                                                    border: '1px solid #EAEFF4',
                                                    '& .MuiAutocomplete-option': {
                                                        py: 1,
                                                        mx: 1,
                                                        my: 0.2,
                                                        borderRadius: '8px',
                                                        fontWeight: 500,
                                                        fontSize: '14px',
                                                        '&[aria-selected="true"]': {
                                                            backgroundColor: '#0085db !important',
                                                            color: 'white !important'
                                                        },
                                                        '&:hover': {
                                                            backgroundColor: '#ECF2FF !important',
                                                            color: '#0085db !important'
                                                        }
                                                    }
                                                }
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                placeholder="Select Division *"
                                                InputProps={{
                                                    ...params.InputProps,
                                                    startAdornment: (
                                                        <InputAdornment position="start" sx={{ pl: 1 }}>
                                                            <MapPin size={18} color="#0085db" />
                                                        </InputAdornment>
                                                    ),
                                                }}
                                                sx={{
                                                    '& .MuiOutlinedInput-root': {
                                                        borderRadius: '12px',
                                                        backgroundColor: '#ffffff',
                                                        '& fieldset': {
                                                            borderWidth: '1px !important',
                                                            borderColor: 'rgba(0, 0, 0, 0.4) !important'
                                                        },
                                                        '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.6) !important' },
                                                        '&.Mui-focused fieldset': {
                                                            borderColor: '#0085db !important',
                                                            borderWidth: '1px !important'
                                                        },
                                                        height: filterInputHeight,
                                                        paddingTop: '0px',
                                                        paddingBottom: '0px',
                                                        '& .MuiAutocomplete-input': {
                                                            padding: '0 14px'
                                                        }
                                                    }
                                                }}
                                            />
                                        )}
                                    />
                                </Box>
                            </Grid>

                            {/* Station Name Filter */}
                            <Grid item xs={12} sm={4} md={3}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700, color: '#2A3547', ml: 0.5 }}>
                                    Station Name
                                </Typography>
                                <Box sx={{ position: 'relative' }}>
                                    <Autocomplete
                                        fullWidth
                                        options={[...new Set(stationNames.map(s => s.station_name).filter(Boolean))]}
                                        value={filters.station_name || null}
                                        onChange={(e, newValue) => handleFilterChange('station_name', newValue || '')}
                                        disablePortal
                                        openOnFocus
                                        ListboxProps={{
                                            style: {
                                                maxHeight: 240,
                                                color: '#1A335E',
                                                fontWeight: 600,
                                            },
                                        }}
                                        slotProps={{
                                            popper: {
                                                placement: 'bottom-start',
                                                disablePortal: true,
                                                sx: {
                                                    zIndex: 2000,
                                                    '& .MuiAutocomplete-paper': {
                                                        minWidth: '240px',
                                                        maxWidth: '420px'
                                                    }
                                                }
                                            },
                                            paper: {
                                                sx: {
                                                    borderRadius: '4px', mt: 0.5,
                                                    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                                                    border: '1px solid #EAEFF4',
                                                    '& .MuiAutocomplete-option': {
                                                        py: 1, mx: 1, my: 0.2, borderRadius: '8px', fontWeight: 500, fontSize: '14px',
                                                        '&[aria-selected="true"]': { backgroundColor: '#0085db !important', color: 'white !important' },
                                                        '&:hover': { backgroundColor: '#ECF2FF !important', color: '#0085db !important' }
                                                    }
                                                }
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                placeholder="Select Station"
                                                InputProps={{
                                                    ...params.InputProps,
                                                    startAdornment: (
                                                        <InputAdornment position="start" sx={{ pl: 1 }}>
                                                            <MapPinned size={18} color="#0085db" />
                                                        </InputAdornment>
                                                    ),
                                                }}
                                                sx={{
                                                    '& .MuiOutlinedInput-root': {
                                                        borderRadius: '12px', backgroundColor: '#ffffff',
                                                        '& fieldset': { borderWidth: '1px !important', borderColor: 'rgba(0,0,0,0.4) !important' },
                                                        '&:hover fieldset': { borderColor: 'rgba(0,0,0,0.6) !important' },
                                                        '&.Mui-focused fieldset': { borderColor: '#0085db !important', borderWidth: '1px !important' },
                                                        height: filterInputHeight, paddingTop: '0px', paddingBottom: '0px',
                                                        '& .MuiAutocomplete-input': { padding: '0 14px' }
                                                    }
                                                }}
                                            />
                                        )}
                                    />
                                </Box>
                            </Grid>
                            {/* Category Filter */}
                            <Grid item xs={12} sm={4} md={3}>
                                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700, color: '#2A3547', ml: 0.5 }}>
                                    Category
                                </Typography>
                                <Box sx={{ position: 'relative' }}>
                                    <Autocomplete
                                        fullWidth
                                        options={allCategories.map(c => c.name)}
                                        value={filters.category || null}
                                        onChange={(e, newValue) => handleFilterChange('category', newValue || '')}
                                        disablePortal
                                        openOnFocus
                                        ListboxProps={{
                                            style: {
                                                maxHeight: 240,
                                                color: '#1A335E',
                                                fontWeight: 600,
                                            },
                                        }}
                                        slotProps={{
                                            popper: {
                                                placement: 'bottom-start',
                                                disablePortal: true,
                                                sx: {
                                                    zIndex: 2000,
                                                    '& .MuiAutocomplete-paper': {
                                                        minWidth: '240px',
                                                        maxWidth: '420px'
                                                    }
                                                }
                                            },
                                            paper: {
                                                sx: {
                                                    borderRadius: '4px', mt: 0.5,
                                                    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                                                    border: '1px solid #EAEFF4',
                                                    '& .MuiAutocomplete-option': {
                                                        py: 1, mx: 1, my: 0.2, borderRadius: '8px', fontWeight: 500, fontSize: '14px',
                                                        '&[aria-selected="true"]': { backgroundColor: '#0085db !important', color: 'white !important' },
                                                        '&:hover': { backgroundColor: '#ECF2FF !important', color: '#0085db !important' }
                                                    }
                                                }
                                            }
                                        }}
                                        renderInput={(params) => (
                                            <TextField
                                                {...params}
                                                placeholder="Select Category"
                                                sx={{
                                                    '& .MuiOutlinedInput-root': {
                                                        borderRadius: '12px', backgroundColor: '#ffffff',
                                                        '& fieldset': { borderWidth: '1px !important', borderColor: 'rgba(0,0,0,0.4) !important' },
                                                        '&:hover fieldset': { borderColor: 'rgba(0,0,0,0.6) !important' },
                                                        '&.Mui-focused fieldset': { borderColor: '#0085db !important', borderWidth: '1px !important' },
                                                        height: filterInputHeight, paddingTop: '0px', paddingBottom: '0px',
                                                        '& .MuiAutocomplete-input': { padding: '0 14px' }
                                                    }
                                                }}
                                            />
                                        )}
                                    />
                                </Box>
                            </Grid>
                            {/* Sort */}
                            <Grid item xs={4} sm={4} md={3} sx={{ display: 'flex', alignItems: 'flex-end' }}>
                                <Button
                                    fullWidth
                                    onClick={(e) => setAssetSortMenuAnchor(e.currentTarget)}
                                    startIcon={<SwapVertIcon sx={{ fontSize: 18 }} />}
                                    sx={{
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        color: '#1A335E',
                                        backgroundColor: '#ffffff',
                                        border: '1px solid rgba(0, 0, 0, 0.4)',
                                        borderRadius: '12px',
                                        height: filterInputHeight,
                                        '&:hover': { backgroundColor: '#F5F9FF', borderColor: '#0085db' }
                                    }}
                                >
                                    Sort
                                </Button>
                                <Menu
                                    anchorEl={assetSortMenuAnchor}
                                    open={Boolean(assetSortMenuAnchor)}
                                    onClose={() => setAssetSortMenuAnchor(null)}
                                    PaperProps={{ sx: { borderRadius: '16px', minWidth: '220px', mt: 1, boxShadow: '0 10px 30px rgba(15,23,42,0.15)' } }}
                                >
                                    <Typography sx={{ px: 2, pt: 1.5, pb: 0.5, fontSize: '11px', fontWeight: 800, color: '#94A3B8', letterSpacing: '0.08em' }}>
                                        SORT BY
                                    </Typography>
                                    {[
                                        { key: 'station', label: 'Station Name' },
                                        { key: 'assignedTo', label: 'Assigned To' },
                                        { key: 'assetCode', label: 'Asset Code' },
                                        { key: 'category', label: 'Category' },
                                        { key: 'purchaseDate', label: 'Purchase Date' },
                                    ].map((opt) => (
                                        <MenuItem
                                            key={opt.key}
                                            onClick={() => { setAssetSortBy(opt.key); setCurrentPage(1); }}
                                            sx={{ fontWeight: 600, fontSize: '14px', color: '#1E293B', py: 1 }}
                                        >
                                            {assetSortBy === opt.key && <CheckIcon sx={{ fontSize: 16, color: '#0085db', mr: 1 }} />}
                                            <span style={{ marginLeft: assetSortBy === opt.key ? 0 : 24 }}>{opt.label}</span>
                                        </MenuItem>
                                    ))}
                                    <Divider sx={{ my: 0.5 }} />
                                    {[
                                        { key: 'asc', label: 'Ascending' },
                                        { key: 'desc', label: 'Descending' },
                                    ].map((opt) => (
                                        <MenuItem
                                            key={opt.key}
                                            onClick={() => { setAssetSortOrder(opt.key); setCurrentPage(1); }}
                                            sx={{ fontWeight: 600, fontSize: '14px', color: '#1E293B', py: 1 }}
                                        >
                                            {assetSortOrder === opt.key && <CheckIcon sx={{ fontSize: 16, color: '#0085db', mr: 1 }} />}
                                            <span style={{ marginLeft: assetSortOrder === opt.key ? 0 : 24 }}>{opt.label}</span>
                                        </MenuItem>
                                    ))}
                                </Menu>

                            </Grid>
                        </Grid>

                    </Box>

                    <TableContainer
                        component={Paper}
                        className="mesh-surface"
                        sx={{
                            borderRadius: '16px',
                            boxShadow: 'none',
                            border: '1px solid rgba(255, 255, 255, 0.4)',
                            backgroundColor: 'transparent',
                            overflowX: 'auto'
                        }}
                    >
                        <Table sx={{ minWidth: { lg: 1000 } }}>
                            <TableHead sx={{
                                '& .MuiTableCell-head': {
                                    backgroundColor: '#0085db !important',
                                    color: 'white !important',
                                    fontWeight: 700,
                                    borderBottom: 'none',
                                    textTransform: 'uppercase',
                                    fontSize: isUltraCompact ? '10px' : '13px',
                                    letterSpacing: isUltraCompact ? '0.02em' : '0.05em'
                                }
                            }}>
                                <TableRow>
                                    {/* S.No — hidden on mobile only */}
                                    <TableCell align="center" sx={{ display: { xs: 'none', sm: 'table-cell' }, py: 2.5, px: 2.5, borderTopLeftRadius: { xs: '0px', sm: '16px' } }}>
                                        S.No
                                    </TableCell>

                                    {/* Station Name — always visible */}
                                    <TableCell align="center" sx={{ px: { xs: 1.5, sm: 2.5 }, borderTopLeftRadius: { xs: '16px', sm: '0px' } }}>
                                        Station Name
                                    </TableCell>

                                    {/* Asset Details — always visible */}
                                    <TableCell align="center" sx={{ px: { xs: 1.5, sm: 2.5 } }}>Asset Details</TableCell>

                                    {/* Assigned To header */}
                                    {!isIphoneCompact && (
                                        <TableCell align="center" sx={{ px: { xs: 1.5, sm: 2.5 } }}>
                                            Assigned To
                                        </TableCell>
                                    )}

                                    {/* Assigned By — visible on tablet+ */}
                                    <TableCell align="center" sx={{ display: { xs: 'none', sm: 'table-cell', lg: 'table-cell' }, px: 2.5 }}>Assigned By</TableCell>

                                    {/* Location — visible on tablet+ */}
                                    <TableCell align="center" sx={{ display: { xs: 'none', sm: 'table-cell' }, px: 2.5 }}>Location</TableCell>

                                    {/* Status — desktop only */}
                                    <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' }, px: 2.5 }}>Status</TableCell>

                                    {/* Action — desktop only */}
                                    <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' }, px: 2.5 }}>Action</TableCell>

                                    {/* View All — desktop only */}
                                    <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' }, px: 2.5, borderTopRightRadius: '16px' }}>View</TableCell>

                                    {/* Expand toggle — mobile and tablet */}
                                    <TableCell align="center" sx={{ display: { xs: 'table-cell', lg: 'none' }, px: 1, borderTopRightRadius: { xs: '16px', lg: '0px' } }} />
                                </TableRow>
                            </TableHead>

                            <TableBody>
                                {groupedAssets.length > 0 ? (
                                    groupedAssets.map((group, groupIndex) =>
                                        group.assets.map((asset, assetIndex) => (
                                            <React.Fragment key={`${groupIndex}-${assetIndex}`}>
                                                <TableRow sx={{ '&:hover': { backgroundColor: '#F8FAFC' } }}>

                                                    {assetIndex === 0 && (
                                                        <>
                                                            {/* S.No — hidden on mobile */}
                                                            <TableCell
                                                                align="center"
                                                                rowSpan={
                                                                    isMobile
                                                                        ? group.assets.length * 2
                                                                        : isTablet
                                                                            ? group.assets.length * 2
                                                                            : group.assets.length
                                                                }
                                                                sx={{
                                                                    display: { xs: 'none', sm: 'table-cell' },
                                                                    px: 2.5,
                                                                    py: 3,
                                                                    fontSize: '14px',
                                                                    verticalAlign: 'middle'
                                                                }}
                                                            >
                                                                {groupIndex + 1}
                                                            </TableCell>

                                                            {/* Station Name */}
                                                            <TableCell
                                                                align="center"
                                                                rowSpan={
                                                                    isMobile
                                                                        ? group.assets.length * 2
                                                                        : isTablet
                                                                            ? group.assets.length * 2
                                                                            : group.assets.length
                                                                }
                                                                sx={{
                                                                    fontWeight: 600,
                                                                    color: '#2A3547',
                                                                    px: { xs: 1.5, sm: 2.5 },
                                                                    py: { xs: 1.5, sm: 3 },
                                                                    fontSize: { xs: '13px', sm: '14px' },
                                                                    verticalAlign: 'middle',
                                                                }}
                                                            >
                                                                {(() => {
                                                                    const hasRecentTransfer = (group.assets || []).some((asset) => {
                                                                        return (asset.AssetsassignmentHistory || []).some((history) => isRecentTransferHistory(history));
                                                                    });

                                                                    return (
                                                                        <Typography sx={{
                                                                            fontWeight: hasRecentTransfer ? 700 : 600,
                                                                            color: hasRecentTransfer ? '#0085db' : '#2A3547',
                                                                            fontSize: { xs: '13px', sm: '14px' }
                                                                        }}>
                                                                            {group.station_name || "N/A"}
                                                                        </Typography>
                                                                    );
                                                                })()}
                                                            </TableCell>
                                                        </>
                                                    )}

                                                    {/* Asset Details — always */}
                                                    <TableCell align="center" sx={{ px: { xs: 1.5, sm: 2.5 }, py: { xs: 1.5, sm: 3 } }}>
                                                        <Typography sx={{ fontWeight: 600, color: '#2A3547', fontSize: { xs: '13px', sm: '14px' } }}>
                                                            {asset.assets_type}
                                                        </Typography>
                                                        <Typography sx={{ color: '#5A6A85', fontSize: { xs: '12px', sm: '13px' } }}>
                                                            {asset.assets_code}
                                                        </Typography>
                                                    </TableCell>

                                                    {/* Assigned To — hidden on ≤301px */}
                                                    {!isIphoneCompact && (
                                                        <TableCell align="center" sx={{ px: { xs: 1.5, sm: 2.5 }, py: { xs: 1.5, sm: 3 } }}>
                                                            {(() => {
                                                                const lastTransfer = asset.AssetsassignmentHistory?.[0];
                                                                const isRecentTransfer = isRecentTransferHistory(lastTransfer);

                                                                return (
                                                                    <Box>
                                                                        <Typography sx={{ fontWeight: isRecentTransfer ? 700 : 600, color: isRecentTransfer ? '#0085db' : '#2A3547', fontSize: { xs: '13px', sm: '14px' } }}>
                                                                            {asset.assignedUser ? `${asset.assignedUser.firstName} ${asset.assignedUser.lastName}` : '—'}
                                                                        </Typography>
                                                                        {isRecentTransfer && (
                                                                            <Typography sx={{ fontSize: '11px', color: '#0085db', fontWeight: 600, mt: 0.2 }}>
                                                                                Recently Transferred
                                                                            </Typography>
                                                                        )}
                                                                    </Box>
                                                                );
                                                            })()}
                                                        </TableCell>
                                                    )}
                                                    {/* Assigned By — tablet+ */}
                                                    <TableCell align="center" sx={{ display: { xs: 'none', sm: 'table-cell' }, px: 2.5, py: 3 }}>
                                                        <Typography sx={{ fontWeight: 500, color: '#2A3547', fontSize: '14px' }}>
                                                            {asset.assigned_by || '—'}
                                                        </Typography>
                                                    </TableCell>

                                                    {/* Location — tablet+ */}
                                                    <TableCell align="center" sx={{ display: { xs: 'none', sm: 'table-cell' }, px: 2.5, py: 3 }}>
                                                        <Typography sx={{ color: '#2A3547', fontSize: '14px', fontWeight: 500 }}>{asset.state}</Typography>
                                                        <Typography sx={{ color: '#5A6A85', fontSize: '13px' }}>{asset.division}</Typography>
                                                    </TableCell>

                                                    {/* Status — desktop only */}
                                                    <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' }, px: 2.5, py: 3 }}>
                                                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
                                                            <Chip
                                                                label={asset.status || 'Unknown'} size="medium"
                                                                sx={{
                                                                    borderRadius: '8px', fontWeight: 600, fontSize: '13px', px: 1,
                                                                    backgroundColor:
                                                                        asset.status === 'Available' ? '#E8F7FF' :
                                                                            asset.status === 'Assigned' ? '#ECF2FF' :
                                                                                asset.status === 'In Repair' ? '#FEF5E5' : '#FDE9E9',
                                                                    color:
                                                                        asset.status === 'Available' ? '#49BEFF' :
                                                                            asset.status === 'Assigned' ? '#5D87FF' :
                                                                                asset.status === 'In Repair' ? '#FFAE1F' : '#FA896B',
                                                                }}
                                                            />
                                                            {asset.status === 'In Repair' && asset.repairHistory?.[0] && (
                                                                <Typography sx={{ fontSize: '10px', color: '#FFAE1F', fontWeight: 600, letterSpacing: '0.02em' }}>
                                                                    {asset.repairHistory.find(r => !['Returned', 'Unrepairable'].includes(r.repair_status))?.repair_status || ''}
                                                                </Typography>
                                                            )}
                                                        </Box>
                                                    </TableCell>

                                                    {/* Action — desktop only */}
                                                    <TableCell align="center" sx={{ display: { xs: 'none', lg: 'table-cell' }, px: 2.5, py: 3 }}>
                                                        <Stack direction="row" spacing={1} justifyContent="center">
                                                            <IconButton onClick={() => handleViewClick(asset)} sx={{ color: '#5D87FF', '&:hover': { backgroundColor: '#ECF2FF' } }}>
                                                                <VisibilityIcon size={18} />
                                                            </IconButton>
                                                            <IconButton onClick={() => handleEditClick(asset)} sx={{ color: '#34d399', '&:hover': { backgroundColor: '#f0fdf4' } }}>
                                                                <CustomEditIcon size={18} />
                                                            </IconButton>
                                                            <IconButton onClick={() => handleDeleteClick(asset)} sx={{ color: '#fa896b', '&:hover': { backgroundColor: '#fff5f2' } }}>
                                                                <CustomDeleteIcon size={18} />
                                                            </IconButton>
                                                            <Tooltip title={asset.status === 'In Repair' ? 'View Repair Workflow' : (canRaiseRepairFor(asset) ? 'Send for Repair' : 'Only the assigned user can raise this')}>
                                                                <IconButton onClick={() => handleRepairClick(asset)}
                                                                    sx={{
                                                                        color: asset.status === 'In Repair' ? '#FFAE1F' : '#b4adb1ff',
                                                                        bgcolor: asset.status === 'In Repair' ? '#FEF5E5' : 'transparent',
                                                                        opacity: (asset.status !== 'In Repair' && !canRaiseRepairFor(asset)) ? 0.4 : 1,
                                                                        '&:hover': { backgroundColor: asset.status === 'In Repair' ? '#FEE8B0' : '#fff5f2' }
                                                                    }}>
                                                                    <BuildIcon size={18} />
                                                                </IconButton>
                                                            </Tooltip>
                                                        </Stack>
                                                    </TableCell>

                                                    {/* View All — desktop only */}
                                                    {assetIndex === 0 && (
                                                        <TableCell align="center" rowSpan={group.assets.length} sx={{ display: { xs: 'none', lg: 'table-cell' }, px: 2.5, py: 3 }}>
                                                            <Link component="button" underline="none" onClick={() => handleViewAllGroup(group)}
                                                                sx={{
                                                                    fontSize: "14px", fontWeight: 600, color: '#5D87FF',
                                                                    backgroundColor: '#ECF2FF', px: 2, py: 1, borderRadius: '8px', cursor: "pointer",
                                                                    '&:hover': { backgroundColor: '#5D87FF', color: 'white' }
                                                                }}>
                                                                View All
                                                            </Link>
                                                        </TableCell>
                                                    )}

                                                    {/* Expand toggle — mobile & tablet */}
                                                    <TableCell align="center" sx={{ display: { xs: 'table-cell', lg: 'none' }, px: 1 }}>
                                                        <IconButton size="small" onClick={() => setExpandedRow(expandedRow === asset.id ? null : asset.id)}>
                                                            {expandedRow === asset.id ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                                                        </IconButton>
                                                    </TableCell>

                                                </TableRow>

                                                {/* Expanded row — mobile & tablet, but different content */}
                                                <TableRow sx={{ display: { xs: 'table-row', lg: 'none' } }}>
                                                    <TableCell
                                                        style={{ paddingBottom: 0, paddingTop: 0, borderBottom: expandedRow === asset.id ? '1px solid rgba(224,224,224,1)' : 'none' }}
                                                        colSpan={isMobile ? 3 : 4}
                                                    >
                                                        <Collapse in={expandedRow === asset.id} timeout="auto" unmountOnExit>
                                                            <Box sx={{ margin: 1, p: 2, bgcolor: '#F8FAFC', borderRadius: '12px', border: '1px solid #EAEFF4' }}>
                                                                <Grid container spacing={2}>

                                                                    {/* Mobile only — Assigned By & Location (tablet shows these in main row) */}
                                                                    {isMobile && (
                                                                        <>
                                                                            {/* Assigned To — only inside expand on ≤301px */}
                                                                            {isIphoneCompact && (
                                                                                <Grid item xs={6}>
                                                                                    <Typography sx={{ fontSize: '11px', color: '#5A6A85', mb: 0.5 }}>Assigned To</Typography>
                                                                                    <Typography sx={{ fontSize: '13px', fontWeight: 600, color: '#2A3547' }}>
                                                                                        {asset.assignedUser?.firstName + " " + asset.assignedUser?.lastName}
                                                                                    </Typography>
                                                                                </Grid>
                                                                            )}
                                                                            <Grid item xs={6}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#5A6A85', mb: 0.5 }}>Assigned By</Typography>
                                                                                <Typography sx={{ fontSize: '13px', fontWeight: 600, color: '#2A3547' }}>{asset.assigned_by || '—'}</Typography>
                                                                            </Grid>
                                                                            <Grid item xs={6}>
                                                                                <Typography sx={{ fontSize: '11px', color: '#5A6A85', mb: 0.5 }}>Location</Typography>
                                                                                <Typography sx={{ fontSize: '13px', fontWeight: 600, color: '#2A3547' }}>{asset.state}</Typography>
                                                                                <Typography sx={{ fontSize: '12px', color: '#5A6A85' }}>{asset.division}</Typography>
                                                                            </Grid>
                                                                        </>
                                                                    )}

                                                                    {/* Both mobile & tablet — Status, Action, View All */}
                                                                    <Grid item xs={6}>
                                                                        <Typography sx={{ fontSize: '11px', color: '#5A6A85', mb: 0.5 }}>Status</Typography>
                                                                        <Chip
                                                                            label={asset.status || 'Unknown'} size="small"
                                                                            sx={{
                                                                                borderRadius: '4px', fontWeight: 600, fontSize: '11px', height: '20px',
                                                                                backgroundColor:
                                                                                    asset.status === 'Available' ? '#E8F7FF' :
                                                                                        asset.status === 'Assigned' ? '#ECF2FF' :
                                                                                            asset.status === 'In Repair' ? '#FEF5E5' : '#FDE9E9',
                                                                                color:
                                                                                    asset.status === 'Available' ? '#49BEFF' :
                                                                                        asset.status === 'Assigned' ? '#5D87FF' :
                                                                                            asset.status === 'In Repair' ? '#FFAE1F' : '#FA896B',
                                                                            }}
                                                                        />
                                                                    </Grid>

                                                                    <Grid item xs={6}>
                                                                        <Typography sx={{ fontSize: '11px', color: '#5A6A85', mb: 0.5 }}>Action</Typography>
                                                                        <Stack direction="row" spacing={isIphoneCompact ? 0 : 1} sx={{ ml: isIphoneCompact ? 0 : undefined }}>
                                                                            <IconButton
                                                                                size="small"
                                                                                onClick={() => handleViewClick(asset)}
                                                                                sx={{
                                                                                    color: '#5D87FF',
                                                                                    bgcolor: isIphoneCompact ? 'transparent' : '#ECF2FF',
                                                                                    padding: isIphoneCompact ? 1 : undefined
                                                                                }}
                                                                            >
                                                                                <VisibilityIcon fontSize="small" />
                                                                            </IconButton>
                                                                            <IconButton
                                                                                size="small"
                                                                                onClick={() => handleEditClick(asset)}
                                                                                sx={{
                                                                                    color: '#34d399',
                                                                                    bgcolor: isIphoneCompact ? 'transparent' : '#f0fdf4',
                                                                                    padding: isIphoneCompact ? 1 : undefined
                                                                                }}
                                                                            >
                                                                                <CustomEditIcon size={16} />
                                                                            </IconButton>
                                                                            <IconButton
                                                                                size="small"
                                                                                onClick={() => handleDeleteClick(asset)}
                                                                                sx={{
                                                                                    color: '#fa896b',
                                                                                    bgcolor: isIphoneCompact ? 'transparent' : '#fff5f2',
                                                                                    padding: isIphoneCompact ? 1 : undefined
                                                                                }}
                                                                            >
                                                                                <CustomDeleteIcon size={16} />
                                                                            </IconButton>
                                                                            <Tooltip title={asset.status === 'In Repair' ? 'View Repair Workflow' : 'Send for Repair'}>
                                                                                <IconButton
                                                                                    size="small"
                                                                                    onClick={() => handleRepairClick(asset)}
                                                                                    sx={{
                                                                                        color: asset.status === 'In Repair' ? '#FFAE1F' : '#b4adb1ff',
                                                                                        bgcolor: asset.status === 'In Repair' ? '#FEF5E5' : (isIphoneCompact ? 'transparent' : '#f0fdf4'),
                                                                                        padding: isIphoneCompact ? 1 : undefined
                                                                                    }}
                                                                                >
                                                                                    <BuildIcon size={16} />
                                                                                </IconButton>
                                                                            </Tooltip>
                                                                        </Stack>
                                                                    </Grid>
                                                                    {assetIndex === 0 && (
                                                                        <Grid item xs={12} sx={{ mt: 1 }}>
                                                                            <Button fullWidth variant="outlined" size="small" onClick={() => handleViewAllGroup(group)}
                                                                                sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}>
                                                                                View All from this Station
                                                                            </Button>
                                                                        </Grid>
                                                                    )}
                                                                </Grid>
                                                            </Box>
                                                        </Collapse>
                                                    </TableCell>
                                                </TableRow>

                                            </React.Fragment>
                                        ))
                                    )
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={7} align="center" sx={{ py: 8 }}>
                                            <Typography variant="body1" sx={{ color: '#5A6A85' }}>No Assets Found</Typography>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    {/* Pagination Section */}
                    <Box sx={{ mt: isUltraCompact ? 2.5 : 4, display: 'flex', justifyContent: 'end', alignItems: 'center', gap: isUltraCompact ? 1 : 3, flexWrap: 'wrap' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="body2" sx={{ color: '#64748B', fontWeight: 600, fontSize: isUltraCompact ? '12px' : '14px' }}>
                                Rows per page:
                            </Typography>
                            <Select
                                value={itemsPerPage}
                                onChange={(e) => {
                                    setItemsPerPage(e.target.value);
                                    setCurrentPage(1);
                                }}
                                MenuProps={selectMenuProps}
                                size="small"
                                sx={{
                                    height: isUltraCompact ? '30px' : '32px',
                                    borderRadius: '8px',
                                    backgroundColor: 'white',
                                    fontSize: isUltraCompact ? '12px' : '13px',
                                    fontWeight: 600,
                                    '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E2E8F0' },
                                    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0085db' },
                                }}
                            >
                                {[5, 10, 50, 100].map(option => (
                                    <MenuItem key={option} value={option} sx={{ fontSize: '13px', fontWeight: 600 }}>
                                        {option}
                                    </MenuItem>
                                ))}
                            </Select>
                        </Box>

                        <Pagination
                            count={Math.max(1, totalPages)}
                            page={currentPage}
                            onChange={(e, value) => setCurrentPage(value)}
                            color="primary"
                            sx={{
                                '& .MuiPaginationItem-root': {
                                    borderRadius: '8px',
                                    fontWeight: 600
                                }
                            }}
                        />
                    </Box>
                </Box>


                {/* Add Dialog */}
                {showAssetForm && (
                    <Dialog
                        open={dialogOpen}
                        onClose={handleCloseDialog}
                        maxWidth="lg"
                        fullWidth
                        PaperProps={{
                            sx: { borderRadius: '16px', backgroundColor: 'transparent', overflow: 'visible' }
                        }}
                    >
                        <DialogTitle sx={{
                            p: 3,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            borderBottom: '1px solid rgba(255,255,255,0.2)',
                        }}>
                            <Typography variant="h5" sx={{ fontWeight: 800, color: 'white', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                                Add New Asset
                            </Typography>
                            <IconButton
                                onClick={handleCloseDialog}
                                sx={{ color: 'white', '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' } }}
                            >
                                <CloseIcon />
                            </IconButton>
                        </DialogTitle>
                        <DialogContent sx={{ overflow: 'visible' }}>
                            <Grid container spacing={3}>

                                {/* LEFT : Asset Basic Info */}
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
                                        Asset Basic Information
                                    </Typography>

                                    <Grid container spacing={2}>
                                        {/* Asset Type */}
                                        <Grid item xs={12}>
                                            <FormControl fullWidth>
                                                <InputLabel>Asset Type</InputLabel>
                                                <Select
                                                    value={selectedAssetsType || ''}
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
                                        {selectedAssetsType === 'SIM' && (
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

                                                <Grid item xs={6}>
                                                    <FormControl fullWidth>
                                                        <InputLabel>Plan Type</InputLabel>
                                                        <Select
                                                            value={formData.plan_type || ''}
                                                            label="Plan Type"
                                                            MenuProps={selectMenuProps}
                                                            onOpen={handleSelectOpen}
                                                            onChange={(e) =>
                                                                setFormData({ ...formData, plan_type: e.target.value })
                                                            }
                                                        >
                                                            <MenuItem value="Monthly">Monthly</MenuItem>
                                                            <MenuItem value="Yearly">Yearly</MenuItem>
                                                            <MenuItem value="Day Pack">Day Pack</MenuItem>
                                                            <MenuItem value="Custom">Custom</MenuItem>
                                                        </Select>
                                                    </FormControl>
                                                </Grid>

                                                <Grid item xs={6}>
                                                    <TextField
                                                        fullWidth
                                                        type="number"
                                                        label="Plan Amount"
                                                        value={formData.plan_amount || ''}
                                                        onChange={(e) =>
                                                            setFormData({ ...formData, plan_amount: e.target.value })
                                                        }
                                                        inputProps={{ min: 0 }}
                                                    />
                                                </Grid>

                                                {(formData.plan_type === "Custom") && (
                                                    <Grid item xs={6}>
                                                        <TextField
                                                            fullWidth
                                                            type="number"
                                                            label="Validity (Days)"
                                                            value={formData.validity_days || ''}
                                                            onChange={(e) =>
                                                                setFormData({ ...formData, validity_days: e.target.value })
                                                            }
                                                        />
                                                    </Grid>
                                                )}

                                            </>
                                        )}

                                        {selectedAssetsType !== 'SIM' && (
                                            <>
                                                <Grid item xs={6}>
                                                    <TextField
                                                        fullWidth
                                                        label="Model"
                                                        value={formData.model}
                                                        onChange={(e) =>
                                                            setFormData({ ...formData, model: e.target.value })
                                                        }
                                                        required
                                                    />
                                                </Grid>
                                                <Grid item xs={12} md={6}>
                                                    <TextField
                                                        fullWidth
                                                        label="Brand"
                                                        value={formData.brand}
                                                        onChange={(e) =>
                                                            setFormData({ ...formData, brand: e.target.value })
                                                        }
                                                        required
                                                    />
                                                </Grid>
                                            </>

                                        )}

                                        {/* Asset Code */}
                                        <Grid item xs={6} md={6}>
                                            <TextField
                                                fullWidth
                                                label="Asset Code"
                                                value={formData.assets_code}
                                                InputProps={{ readOnly: true }}
                                            />
                                        </Grid>


                                        <Grid item xs={12} md={6}>
                                            <TextField
                                                fullWidth
                                                type="file"
                                                label="Assets Document"
                                                InputLabelProps={{ shrink: true }}
                                                onChange={(e) =>
                                                    setFormData({
                                                        ...formData,
                                                        assets_document: e.target.files[0]
                                                    })
                                                }
                                            />
                                        </Grid>


                                        {/* Category */}
                                        <Grid item xs={6}>
                                            <FormControl fullWidth>
                                                <InputLabel>Category</InputLabel>
                                                <Select
                                                    value={formData.category || ""}
                                                    label="Category"
                                                    MenuProps={selectMenuProps}
                                                    onOpen={handleSelectOpen}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, category: e.target.value })
                                                    }
                                                    required
                                                >
                                                    <MenuItem value="">
                                                        <em>Select Category</em>
                                                    </MenuItem>
                                                    <MenuItem value="IT Equipment">IT Equipment</MenuItem>
                                                    <MenuItem value="Office Equipment">Office Equipment</MenuItem>
                                                    <MenuItem value="Networking">Networking</MenuItem>
                                                    <MenuItem value="Electronics">Electronics</MenuItem>
                                                </Select>
                                            </FormControl>
                                        </Grid>


                                        {/* Status */}
                                        <Grid item xs={6}>
                                            <FormControl fullWidth>
                                                <InputLabel>Status</InputLabel>
                                                <Select
                                                    value={formData.status || ''}
                                                    label="Status"
                                                    MenuProps={selectMenuProps}
                                                    onOpen={handleSelectOpen}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, status: e.target.value })
                                                    }
                                                    required
                                                >
                                                    <MenuItem value="">
                                                        <em>Select Status</em>
                                                    </MenuItem>
                                                    <MenuItem value="Available">Available</MenuItem>
                                                    <MenuItem value="Assigned">Assigned</MenuItem>
                                                    <MenuItem value="In Repair">In Repair</MenuItem>
                                                    <MenuItem value="Damaged">Damaged</MenuItem>
                                                    <MenuItem value="Retired">Retired</MenuItem>
                                                </Select>

                                            </FormControl>
                                        </Grid>

                                        {/* Assignment */}
                                        <Grid item xs={12} sm={6}>
                                            <FormControl fullWidth>
                                                <InputLabel>Assigned To</InputLabel>
                                                <Select
                                                    name="users"
                                                    value={formData.assigned_to ?? ""}
                                                    label="Users"
                                                    MenuProps={selectMenuProps}
                                                    onOpen={handleSelectOpen}
                                                    onChange={handleUserChange}
                                                >
                                                    <MenuItem value="">
                                                        <em>Select Users</em>
                                                    </MenuItem>
                                                    {Array.isArray(assetUsers) && assetUsers.map((user) => (
                                                        <MenuItem key={user.id} value={user.id}>
                                                            {user.firstName} {user.lastName}
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                        </Grid>

                                        {/* Department */}
                                        <Grid item xs={6}>
                                            <FormControl fullWidth>
                                                <InputLabel>Department</InputLabel>
                                                <Select
                                                    value={formData.department || ""}
                                                    label="Department"
                                                    name='department'
                                                    MenuProps={selectMenuProps}
                                                    onOpen={handleSelectOpen}
                                                    onChange={(e) =>
                                                        setFormData({ ...formData, department: e.target.value })
                                                    }
                                                    required
                                                >
                                                    <MenuItem value="">
                                                        <em>Select Department</em>
                                                    </MenuItem>
                                                    {/* {assetsdepartment.map((department) => (
                                                                                        <MenuItem key={department.id} value={department.id}>
                                                                                            {department.name}
                                                                                        </MenuItem>
                                                                                    ))} */}
                                                    {allDepartments.map((department) => (
                                                        <MenuItem key={department.id} value={department.id}>
                                                            {department.name}
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                        </Grid>

                                        {/* Location */}
                                        <Grid item xs={6}>
                                            <TextField
                                                fullWidth
                                                label="Location"
                                                value={formData.location || ""}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, location: e.target.value })
                                                }
                                                placeholder="Auto-filled from selected user"
                                            />
                                        </Grid>

                                        <Grid item xs={6}>
                                            <TextField
                                                fullWidth
                                                label="Assigned By"
                                                value={formData.assigned_by}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, assigned_by: e.target.value })
                                                }
                                                required
                                            />
                                        </Grid>
                                    </Grid>
                                </Grid>

                                {/* RIGHT : Location & Purchase */}
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>
                                        Location & Ownership
                                    </Typography>

                                    <Grid container spacing={2}>
                                        <Grid item xs={6}>
                                            <FormControl fullWidth required>
                                                <InputLabel>State</InputLabel>
                                                <Select
                                                    value={selectedState || ''}
                                                    label="State"
                                                    MenuProps={selectMenuProps}
                                                    onOpen={handleSelectOpen}
                                                    onChange={(e) => {
                                                        setSelectedState(e.target.value);
                                                        setSelectedDivision('');
                                                        setSelectedStationName('');
                                                        setSelectedStationCode('');
                                                    }}
                                                >
                                                    {/* ✅ EMPTY OPTION */}
                                                    <MenuItem value="">
                                                        <em>Select Asset Type</em>
                                                    </MenuItem>
                                                    {states.map((state) => (
                                                        <MenuItem key={state} value={state}>
                                                            {state}
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <FormControl fullWidth required disabled={!selectedState}>
                                                <InputLabel>Division</InputLabel>
                                                <Select
                                                    value={selectedDivision || ''}
                                                    label="Division"
                                                    MenuProps={selectMenuProps}
                                                    onOpen={handleSelectOpen}
                                                    onChange={(e) => {
                                                        setSelectedDivision(e.target.value);
                                                        setSelectedStationName('');
                                                        setSelectedStationCode('');
                                                    }}
                                                >
                                                    {divisionsForState.map((div, i) => (
                                                        <MenuItem key={i} value={div}>
                                                            {div}
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                            </FormControl>
                                        </Grid>

                                        <Grid container spacing={2} style={{ marginTop: "0%", paddingLeft: "16px" }}>
                                            <Grid item xs={6}>
                                                <FormControl fullWidth required disabled={!selectedDivision}>
                                                    <InputLabel>Station Name</InputLabel>
                                                    <Select
                                                        value={selectedStationName || ''}
                                                        label="Station Name"
                                                        MenuProps={selectMenuProps}
                                                        onOpen={handleSelectOpen}
                                                        onChange={(e) => {
                                                            setSelectedStationName(e.target.value);
                                                            // Auto-fill station code based on selected station
                                                            const station = stationNames.find(
                                                                s => s.state === selectedState &&
                                                                    s.division === selectedDivision &&
                                                                    s.station_name === e.target.value
                                                            );
                                                            if (station) {
                                                                setSelectedStationCode(station.station_code || '');
                                                            }
                                                        }}
                                                    >
                                                        {stationNames
                                                            .filter(s => s.state === selectedState && s.division === selectedDivision)
                                                            .map((s, i) => (
                                                                <MenuItem key={i} value={s.station_name}>
                                                                    {s.station_name}
                                                                </MenuItem>
                                                            ))
                                                        }
                                                    </Select>
                                                </FormControl>
                                            </Grid>

                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Station Code"
                                                    required
                                                    value={selectedStationCode || ''}
                                                    InputProps={{ readOnly: true }}
                                                />
                                            </Grid>
                                        </Grid>
                                    </Grid>

                                    <Typography variant="subtitle1" fontWeight={600} sx={{ mt: 1, mb: 1 }}>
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
                                                onChange={(e) =>
                                                    setFormData({ ...formData, purchase_date: e.target.value })
                                                }
                                                required
                                            />
                                        </Grid>

                                        <Grid item xs={6}>
                                            <TextField
                                                fullWidth
                                                label="Purchase Cost"
                                                value={formData.purchase_cost}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, purchase_cost: e.target.value })
                                                }
                                                required
                                            />
                                        </Grid>

                                        <Grid item xs={6}>
                                            <TextField
                                                fullWidth
                                                label="Who Purchased"
                                                value={formData.purchased_by}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, purchased_by: e.target.value })
                                                }
                                            />
                                        </Grid>

                                        <Grid item xs={6}>
                                            <TextField
                                                fullWidth
                                                label="Vendor / Supplier"
                                                value={formData.vendor_supplier}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, vendor_supplier: e.target.value })
                                                }
                                                required
                                            />
                                        </Grid>

                                        <Grid item xs={6}>
                                            <TextField
                                                fullWidth
                                                type="file"
                                                label="Billing Document"
                                                InputLabelProps={{ shrink: true }}
                                                onChange={(e) =>
                                                    setFormData({
                                                        ...formData,
                                                        billing_document: e.target.files[0]
                                                    })
                                                }
                                            />
                                        </Grid>

                                        <Grid item xs={6}>
                                            <TextField
                                                fullWidth
                                                type="file"
                                                label="Warranty Document"
                                                InputLabelProps={{ shrink: true }}
                                                onChange={(e) =>
                                                    setFormData({
                                                        ...formData,
                                                        warranty_document: e.target.files[0]
                                                    })
                                                }
                                            />
                                        </Grid>

                                        {/* Warranty Option */}
                                        <Grid item xs={6}>
                                            <FormControl>
                                                <FormLabel id="warranty-label">
                                                    Assets Have a Warranty?
                                                </FormLabel>

                                                <RadioGroup
                                                    row                         // ✅ makes radios horizontal
                                                    aria-labelledby="warranty-label"
                                                    name="warranty_details"
                                                    value={formData.warranty_details}
                                                    onChange={(e) =>
                                                        setFormData({
                                                            ...formData,
                                                            warranty_details: e.target.value
                                                        })
                                                    }
                                                >
                                                    <FormControlLabel
                                                        value="Yes"
                                                        control={<Radio />}
                                                        label="Yes"
                                                    />
                                                    <FormControlLabel
                                                        value="No"
                                                        control={<Radio />}
                                                        label="No"
                                                    />
                                                </RadioGroup>
                                            </FormControl>
                                        </Grid>

                                        {formData.warranty_details == "Yes" && (
                                            <>
                                                <Grid item xs={6}>
                                                    <TextField
                                                        fullWidth
                                                        type="date"
                                                        label="Warranty Start Date"
                                                        InputLabelProps={{ shrink: true }}
                                                        value={formData.warranty_start_date}
                                                        onChange={handleStartDateChange}
                                                    />
                                                </Grid>

                                                <Grid item xs={6}>
                                                    <TextField
                                                        fullWidth
                                                        type="date"
                                                        label="Warranty End Date"
                                                        InputLabelProps={{ shrink: true }}
                                                        value={formData.warranty_end_date}
                                                        onChange={handleEndDateChange}
                                                    />
                                                </Grid>
                                                {daysDifference >= 0 && (
                                                    <h3>
                                                        Warranty Period : {daysDifference} days
                                                    </h3>
                                                )}
                                                {daysDifference < 0 && startDate && endDate && (
                                                    <p style={{ color: 'red' }}>End date must be after the start date.</p>
                                                )}
                                            </>
                                        )}
                                    </Grid>
                                </Grid>
                            </Grid>

                        </DialogContent>

                        <DialogActions sx={{ px: 3, pb: 3 }}>
                            <Button
                                type='submit'
                                onClick={handleSubmit}
                                variant="contained"
                                startIcon={<SaveIcon />}
                            // disabled={loading}
                            >Create</Button>
                            <Button onClick={handleCloseDialog} startIcon={<CloseIcon />}>
                                Cancel
                            </Button>
                        </DialogActions>
                    </Dialog>
                )}


                {/* View All Assets Dialog */}
                <Dialog
                    open={openGroupAllDialog}
                    onClose={() => setOpenGroupAllDialog(false)}
                    fullWidth
                    maxWidth="sm"
                    PaperProps={{
                        sx: { borderRadius: '16px' }
                    }}
                >{selectedAsset && (
                    <>
                        <DialogTitle sx={{
                            p: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            background: 'linear-gradient(135deg, #0085db 0%, #1e40af 100%)',
                            position: 'relative',
                            mb: 0
                        }}>
                            <Box sx={{ p: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="h5" sx={{
                                    fontWeight: 700,
                                    color: 'white',
                                    letterSpacing: '-0.02em',
                                    fontFamily: "'IBM Plex Sans Condensed', sans-serif"
                                }}>
                                    Assets at {selectedAsset.station_name}
                                </Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Button
                                        onClick={() => generateAssetPDF(selectedAsset.assets, null, selectedAsset.station_name)}
                                        sx={{
                                            color: 'white',
                                            backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                            borderRadius: '8px',
                                            px: 1.5,
                                            py: 0.5,
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            fontSize: '0.75rem',
                                            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.2)' }
                                        }}
                                        startIcon={<AssetDownloadIcon size={18} />}
                                    >
                                        Download All
                                    </Button>
                                    <Button
                                        onClick={() => window.print()}
                                        sx={{
                                            color: 'white',
                                            backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                            borderRadius: '8px',
                                            px: 1.5,
                                            py: 0.5,
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            fontSize: '0.75rem',
                                            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.2)' }
                                        }}
                                        startIcon={<AssetPrintIcon size={18} />}
                                    >
                                        Print
                                    </Button>
                                    <IconButton
                                        onClick={() => setOpenGroupAllDialog(false)}
                                        sx={{
                                            color: 'rgba(255, 255, 255, 0.8)',
                                            '&:hover': { color: 'white', backgroundColor: 'rgba(255, 255, 255, 0.1)' }
                                        }}
                                    >
                                        <CloseIcon />
                                    </IconButton>
                                </Box>
                            </Box>
                        </DialogTitle>

                        <DialogContent sx={{ p: 4 }}>
                            {selectedAsset.assets?.map((asset, index) => (
                                <Box key={index} sx={{ mb: 6, mt: index === 0 ? 2 : 0 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, borderLeft: '4px solid #0085db', pl: 1.5 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                            Asset {index + 1}
                                        </Typography>
                                    </Box>

                                    <Grid container spacing={2.5}>
                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Asset Type</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.assets_type}</Typography>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Asset Code</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.assets_code}</Typography>
                                        </Grid>

                                        {asset.assets_type === "SIM" && (
                                            <>
                                                <Grid item xs={6}>
                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>SIM Name</Typography>
                                                    <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.sim_name}</Typography>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Mobile Number</Typography>
                                                    <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.mobile_number}</Typography>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Plan Type</Typography>
                                                    <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.plan_type}</Typography>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Recharge Amount</Typography>
                                                    <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>₹{asset.plan_amount}</Typography>
                                                </Grid>
                                                {asset.plan_type === "Custom" && (
                                                    <Grid item xs={6}>
                                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Validity Days</Typography>
                                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.validity_days}</Typography>
                                                    </Grid>
                                                )}
                                            </>
                                        )}

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Model</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.model || 'N/A'}</Typography>
                                        </Grid>
                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Brand</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.brand || 'N/A'}</Typography>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Categories</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>
                                                {typeof asset.category === 'object' && asset.category !== null
                                                    ? asset.category.name || JSON.stringify(asset.category)
                                                    : asset.category || 'N/A'}
                                            </Typography>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</Typography>
                                            <Box sx={{ mt: 0.5 }}>
                                                <Chip
                                                    label={asset.status}
                                                    size="small"
                                                    sx={{
                                                        backgroundColor: asset.status === 'Active' || asset.status === 'Available' ? '#EBF9F1' : '#FFF4E5',
                                                        color: asset.status === 'Active' || asset.status === 'Available' ? '#13DEB9' : '#FFAE1F',
                                                        fontWeight: 700,
                                                        borderRadius: '6px'
                                                    }}
                                                />
                                            </Box>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Assigned By</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.assigned_by || 'N/A'}</Typography>
                                        </Grid>

                                        {asset.AssetsassignmentHistory && asset.AssetsassignmentHistory.length > 0 && (
                                            <Grid item xs={12}>
                                                <Box sx={{ mt: 1, pt: 2, borderTop: '1px dashed #E2E8F0' }}>
                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 1 }}>
                                                        Transfer History ({asset.AssetsassignmentHistory.length})
                                                    </Typography>
                                                    {asset.AssetsassignmentHistory.map((h) => (
                                                        <Box
                                                            key={h.id}
                                                            sx={{
                                                                mb: 1,
                                                                p: 1.2,
                                                                backgroundColor: '#F8FAFC',
                                                                borderRadius: '8px',
                                                                border: '1px solid #EAEFF4'
                                                            }}
                                                        >
                                                            {h.SToldUser || h.STnewUser ? (
                                                                <Typography sx={{ fontSize: '13px', color: '#2A3547' }}>
                                                                    <b>{h.SToldUser ? `${h.SToldUser.firstName} ${h.SToldUser.lastName} (${h.SToldUser.department})` : 'Unassigned'}</b>
                                                                    {' → '}
                                                                    <b>{h.STnewUser ? `${h.STnewUser.firstName} ${h.STnewUser.lastName} (${h.STnewUser.department})` : 'Unassigned'}</b>
                                                                </Typography>
                                                            ) : (
                                                                <Typography sx={{ fontSize: '13px', color: '#2A3547', fontWeight: 700 }}>
                                                                    {h.remarks || 'Location transfer updated'}
                                                                </Typography>
                                                            )}
                                                            <Typography sx={{ fontSize: '11px', color: '#5A6A85', mt: 0.3 }}>
                                                                Changed by {h.STchangedByUser ? `${h.STchangedByUser.firstName} ${h.STchangedByUser.lastName}` : '-'} on{' '}
                                                                {h.transferred_at ? new Date(h.transferred_at).toLocaleDateString('en-GB') : '-'}
                                                            </Typography>
                                                        </Box>
                                                    ))}
                                                </Box>
                                            </Grid>
                                        )}

                                        {asset.locationTransferHistory && asset.locationTransferHistory.length > 0 && (
                                            <Grid item xs={12}>
                                                <Box sx={{ mt: 1, pt: 2, borderTop: '1px dashed #E2E8F0' }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, borderLeft: '4px solid #0085db', pl: 1.5 }}>
                                                        <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                                            Station Transfer History
                                                        </Typography>
                                                    </Box>
                                                    {asset.locationTransferHistory.map((h) => (
                                                        <Box key={h.id} sx={{ mb: 1.5, p: 1.5, backgroundColor: '#F8FAFC', borderRadius: '8px' }}>
                                                            <Grid container spacing={1.5}>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 700 }}>From</Typography>
                                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>State: {h.old_state || '-'}</Typography>
                                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Division: {h.old_division || '-'}</Typography>
                                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Name: {h.old_station_name || '-'}</Typography>
                                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Code: {h.old_station_code || '-'}</Typography>
                                                                </Grid>
                                                                <Grid item xs={6}>
                                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 700 }}>To</Typography>
                                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>State: {h.new_state || '-'}</Typography>
                                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Division: {h.new_division || '-'}</Typography>
                                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Name: {h.new_station_name || '-'}</Typography>
                                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Code: {h.new_station_code || '-'}</Typography>
                                                                </Grid>
                                                            </Grid>
                                                            {h.remarks && (
                                                                <Typography sx={{ fontSize: '12px', color: '#5A6A85', mt: 1, fontStyle: 'italic' }}>
                                                                    Remarks: {h.remarks}
                                                                </Typography>
                                                            )}
                                                            <Typography sx={{ fontSize: '11px', color: '#5A6A85', mt: 0.3 }}>
                                                                Changed by {h.LTchangedByUser ? `${h.LTchangedByUser.firstName} ${h.LTchangedByUser.lastName}` : '-'} on {h.transferred_at ? new Date(h.transferred_at).toLocaleDateString('en-GB') : '-'}
                                                            </Typography>
                                                        </Box>
                                                    ))}
                                                </Box>
                                            </Grid>
                                        )}

                                        {(() => {
                                            const filteredRepairs = (asset.repairHistory || []).filter(
                                                r => user?.role?.toUpperCase() === 'CEO' || !r.is_deleted
                                            );
                                            if (filteredRepairs.length === 0) return null;
                                            return (
                                                <Grid item xs={12}>
                                                    <Box sx={{ mt: 1, pt: 2, borderTop: '1px dashed #E2E8F0' }}>
                                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 1.5 }}>
                                                            Repair Details ({filteredRepairs.length})
                                                        </Typography>
                                                        {filteredRepairs.map((r) => {
                                                            const hideDetails = isRepairCreatorStaff(r);
                                                            return (
                                                                <Box key={r.id} sx={{ mb: 2, p: 1.5, backgroundColor: '#F8FAFC', borderRadius: '10px', border: '1px solid #EAEFF4' }}>
                                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                                        <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#2A3547', flex: 1, pr: 1 }}>
                                                                            {r.issue_description}
                                                                        </Typography>
                                                                        <Chip
                                                                            label={r.repair_status}
                                                                            size="small"
                                                                            sx={{
                                                                                fontWeight: 600, fontSize: '11px',
                                                                                backgroundColor: REPAIR_STEP_BG[r.repair_status] || '#f5f5f5',
                                                                                color: REPAIR_STEP_COLORS[r.repair_status] || '#666'
                                                                            }}
                                                                        />
                                                                    </Box>

                                                                    {renderRepairStepper(r)}

                                                                    {!hideDetails && (
                                                                        <Box sx={{ display: 'flex', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
                                                                            {r.bill_document && (
                                                                                <Chip label="Bill" size="small" clickable component="a"
                                                                                    href={`${API_BASE}/${r.bill_document}`} target="_blank"
                                                                                    sx={{ bgcolor: '#EBF9F1', color: '#13DEB9', fontWeight: 600, fontSize: '11px' }} />
                                                                            )}
                                                                            {r.invoice_document && (
                                                                                <Chip label="Invoice" size="small" clickable component="a"
                                                                                    href={`${API_BASE}/${r.invoice_document}`} target="_blank"
                                                                                    sx={{ bgcolor: '#EBF9F1', color: '#13DEB9', fontWeight: 600, fontSize: '11px' }} />
                                                                            )}
                                                                            {r.repair_document && (
                                                                                <Chip label="Doc" size="small" clickable component="a"
                                                                                    href={`${API_BASE}/${r.repair_document}`} target="_blank"
                                                                                    sx={{ bgcolor: '#ECF2FF', color: '#5D87FF', fontWeight: 600, fontSize: '11px' }} />
                                                                            )}
                                                                        </Box>
                                                                    )}
                                                                </Box>
                                                            );
                                                        })}
                                                    </Box>
                                                </Grid>
                                            );
                                        })()}

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Asset Document</Typography>
                                            <Box sx={{ mt: 0.5 }}>
                                                {asset.assets_document ? (
                                                    <Link
                                                        href={`${API_BASE}/${asset.assets_document}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        sx={{
                                                            color: '#0085db',
                                                            fontWeight: 600,
                                                            textDecoration: 'none',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: 1,
                                                            '&:hover': { textDecoration: 'underline' }
                                                        }}
                                                    >
                                                        <AssetDocIcon size={18} color="#0085db" />
                                                        View Document
                                                    </Link>
                                                ) : (
                                                    <Typography sx={{ color: '#5A6A85', fontSize: '0.875rem' }}>N/A</Typography>
                                                )}
                                            </Box>
                                        </Grid>

                                        <Grid item xs={12}>
                                            <Box sx={{ height: '1px', backgroundColor: '#eee', my: 2 }} />
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Location Info</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>
                                                {asset.station_name} ({asset.station_code}), {asset.division}, {asset.state}
                                            </Typography>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Purchase Info</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>
                                                ₹{asset.purchase_cost} • {asset.purchase_date ? new Date(asset.purchase_date).toLocaleDateString('en-GB') : 'N/A'}
                                            </Typography>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Purchased By</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.purchased_by || 'N/A'}</Typography>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Vendor & Supplier</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.vendor_supplier || 'N/A'}</Typography>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Has Warranty?</Typography>
                                            <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{asset.warranty_details || 'No'}</Typography>
                                        </Grid>

                                        {asset.warranty_details === 'Yes' && (
                                            <Grid item xs={6}>
                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Warranty Period</Typography>
                                                <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>
                                                    {asset.warranty_start_date ? new Date(asset.warranty_start_date).toLocaleDateString('en-GB') : '-'}
                                                    {' — '}
                                                    {asset.warranty_end_date ? new Date(asset.warranty_end_date).toLocaleDateString('en-GB') : '-'}
                                                </Typography>
                                            </Grid>
                                        )}

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Billing Document</Typography>
                                            <Box sx={{ mt: 0.5 }}>
                                                {asset.billing_document ? (
                                                    <Link
                                                        href={`${API_BASE}/${asset.billing_document}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        sx={{
                                                            color: '#0085db',
                                                            fontWeight: 600,
                                                            textDecoration: 'none',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: 1,
                                                            '&:hover': { textDecoration: 'underline' }
                                                        }}
                                                    >
                                                        <AssetDocIcon size={18} color="#0085db" />
                                                        View Billing
                                                    </Link>
                                                ) : (
                                                    <Typography sx={{ color: '#5A6A85', fontSize: '0.875rem' }}>N/A</Typography>
                                                )}
                                            </Box>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Warranty Document</Typography>
                                            <Box sx={{ mt: 0.5 }}>
                                                {asset.warranty_document ? (
                                                    <Link
                                                        href={`${API_BASE}/${asset.warranty_document}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        sx={{
                                                            color: '#0085db',
                                                            fontWeight: 600,
                                                            textDecoration: 'none',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: 1,
                                                            '&:hover': { textDecoration: 'underline' }
                                                        }}
                                                    >
                                                        <AssetDocIcon size={18} color="#0085db" />
                                                        View Warranty
                                                    </Link>
                                                ) : (
                                                    <Typography sx={{ color: '#5A6A85', fontSize: '0.875rem' }}>N/A</Typography>
                                                )}
                                            </Box>
                                        </Grid>
                                    </Grid>
                                </Box>
                            ))}
                        </DialogContent>

                        <DialogActions sx={{ p: 4, pt: 0 }} />
                    </>
                )}
                </Dialog>

                {/* View All Assets Dialog */}
                <Dialog
                    open={openViewAllDialog}
                    onClose={() => setOpenViewAllDialog(false)}
                    fullWidth
                    maxWidth="sm"
                    PaperProps={{
                        sx: { borderRadius: '16px' }
                    }}
                >{selectedAsset && (
                    <>
                        <DialogTitle sx={{
                            p: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            background: 'linear-gradient(135deg, #0085db 0%, #1e40af 100%)',
                            position: 'relative',
                            mb: 0
                        }}>
                            <Box sx={{ p: { xs: '18px', sm: '24px' }, display: { xs: 'block', sm: 'flex' }, justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography variant="h5" sx={{
                                    fontWeight: 700,
                                    color: 'white',
                                    letterSpacing: '-0.02em',
                                    mb: { xs: '10px' }
                                }}>
                                    Asset {selectedAsset.assets_code} Details
                                </Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Button
                                        onClick={downloadAssetPDF}
                                        sx={{
                                            color: 'white',
                                            backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                            borderRadius: '8px',
                                            px: 1.5,
                                            py: 0.5,
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            fontSize: '0.75rem',
                                            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.2)' }
                                        }}
                                        startIcon={<AssetDownloadIcon size={18} />}
                                    >
                                        Download PDF
                                    </Button>
                                    <Button
                                        onClick={() => window.print()}
                                        sx={{
                                            color: 'white',
                                            backgroundColor: 'rgba(255, 255, 255, 0.1)',
                                            borderRadius: '8px',
                                            px: 1.5,
                                            py: 0.5,
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            fontSize: '0.75rem',
                                            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.2)' }
                                        }}
                                        startIcon={<AssetPrintIcon size={18} />}
                                    >
                                        Print
                                    </Button>
                                    <IconButton
                                        onClick={() => setOpenViewAllDialog(false)}
                                        sx={{
                                            color: 'rgba(255, 255, 255, 0.8)',
                                            '&:hover': { color: 'white', backgroundColor: 'rgba(255, 255, 255, 0.1)' }
                                        }}
                                    >
                                        <CloseIcon />
                                    </IconButton>
                                </Box>
                            </Box>
                            {/* Decorative Wave or Shape can be added here if needed */}
                        </DialogTitle>

                        <DialogContent sx={{ p: 4 }}>
                            <Box sx={{ mb: 4, mt: 2 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, borderLeft: '4px solid #0085db', pl: 1.5 }}>
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                        Station Details
                                    </Typography>
                                </Box>
                                <Grid container spacing={2.5}>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>State</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.state || 'N/A'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Division</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.division || 'N/A'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Station Name</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.station_name || 'N/A'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Station Code</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.station_code || 'N/A'}</Typography>
                                    </Grid>
                                </Grid>
                            </Box>

                            <Box sx={{ mb: 4, mt: 2 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, borderLeft: '4px solid #0085db', pl: 1.5 }}>
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                        Asset Details
                                    </Typography>
                                </Box>
                                <Grid container spacing={2.5}>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Asset Type</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.assets_type}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Asset Code</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.assets_code}</Typography>
                                    </Grid>
                                    {selectedAsset.assets_type == "SIM" && (
                                        <>
                                            <Grid item xs={6}>
                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Mobile Number</Typography>
                                                <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.mobile_number}</Typography>
                                            </Grid>
                                            <Grid item xs={6}>
                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>SIM name</Typography>
                                                <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.sim_name}</Typography>
                                            </Grid>
                                            <Grid item xs={6}>
                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Plan Type</Typography>
                                                <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.plan_type}</Typography>
                                            </Grid>
                                            <Grid item xs={6}>
                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Recharge Amount</Typography>
                                                <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>₹{selectedAsset.plan_amount}</Typography>
                                            </Grid>
                                            {selectedAsset.plan_type === "Custom" && (
                                                <Grid item xs={6}>
                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Validity Days</Typography>
                                                    <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.validity_days} Days</Typography>
                                                </Grid>
                                            )}
                                        </>
                                    )}
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Categories</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.category?.name || 'Uncategorized'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Asset Document</Typography>
                                        <Box sx={{ mt: 0.5 }}>
                                            {selectedAsset.assets_document ? (
                                                <Link
                                                    href={`${API_BASE}/${selectedAsset.assets_document}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    sx={{
                                                        color: '#0085db',
                                                        fontWeight: 600,
                                                        textDecoration: 'none',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: 1,
                                                        '&:hover': { textDecoration: 'underline' }
                                                    }}
                                                >
                                                    <AssetDocIcon size={18} color="#0085db" />
                                                    View Document
                                                </Link>
                                            ) : (
                                                <Typography sx={{ color: '#5A6A85', fontSize: '0.875rem' }}>N/A</Typography>
                                            )}
                                        </Box>
                                    </Grid>
                                    {selectedAsset.assets_type !== "SIM" && (
                                        <>
                                            <Grid item xs={6}>
                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Model</Typography>
                                                <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.model || 'N/A'}</Typography>
                                            </Grid>
                                            <Grid item xs={6}>
                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Brand</Typography>
                                                <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.brand || 'N/A'}</Typography>
                                            </Grid>
                                        </>
                                    )}
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</Typography>
                                        <Box sx={{ mt: 0.5 }}>
                                            <Chip
                                                label={selectedAsset.status}
                                                size="small"
                                                sx={{
                                                    backgroundColor: selectedAsset.status === 'Active' ? '#EBF9F1' : '#FFF4E5',
                                                    color: selectedAsset.status === 'Active' ? '#13DEB9' : '#FFAE1F',
                                                    fontWeight: 700,
                                                    borderRadius: '6px'
                                                }}
                                            />
                                        </Box>
                                    </Grid>
                                </Grid>
                            </Box>

                            <Box sx={{ mb: 4 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, borderLeft: '4px solid #0085db', pl: 1.5 }}>
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                        Users Details
                                    </Typography>
                                </Box>
                                <Grid container spacing={2.5}>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Assigned To</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.assignedUser?.firstName} {selectedAsset.assignedUser?.lastName || ''}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Department</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.departmentInfo?.name || 'N/A'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Assigned By</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.assigned_by || 'N/A'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Locations</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.location || 'N/A'}</Typography>
                                    </Grid>
                                </Grid>
                            </Box>

                            {selectedAsset.AssetsassignmentHistory && selectedAsset.AssetsassignmentHistory.length > 0 && (
                                <Box sx={{ mb: 4 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, borderLeft: '4px solid #0085db', pl: 1.5 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                            Transfer History
                                        </Typography>
                                    </Box>
                                    {selectedAsset.AssetsassignmentHistory.map((h, idx) => {
                                        const locationTransfer = parseLocationTransferRemarks(h.remarks);

                                        return (
                                            <Box key={h.id} sx={{ mb: 1.5, p: 1.5, backgroundColor: '#F8FAFC', borderRadius: '8px' }}>
                                                {h.SToldUser || h.STnewUser ? (
                                                    <Typography sx={{ fontSize: '13px', color: '#2A3547' }}>
                                                        <b>{h.SToldUser ? `${h.SToldUser.firstName} ${h.SToldUser.lastName} (${h.SToldUser.department})` : 'Unassigned'}</b>
                                                        {' → '}
                                                        <b>{h.STnewUser ? `${h.STnewUser.firstName} ${h.STnewUser.lastName} (${h.STnewUser.department})` : 'Unassigned'}</b>
                                                    </Typography>
                                                ) : locationTransfer ? (
                                                    <Box sx={{ display: 'grid', gap: 1 }}>
                                                        <Typography sx={{ fontSize: '13px', color: '#2A3547', fontWeight: 700 }}>
                                                            Station transfer details
                                                        </Typography>
                                                        <Grid container spacing={1.5}>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 700 }}>From</Typography>
                                                                <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>State: {locationTransfer.from.state}</Typography>
                                                                <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Division: {locationTransfer.from.division}</Typography>
                                                                <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Name: {locationTransfer.from.station_name}</Typography>
                                                                <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Code: {locationTransfer.from.station_code}</Typography>
                                                            </Grid>
                                                            <Grid item xs={6}>
                                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 700 }}>To</Typography>
                                                                <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>State: {locationTransfer.to.state}</Typography>
                                                                <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Division: {locationTransfer.to.division}</Typography>
                                                                <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Name: {locationTransfer.to.station_name}</Typography>
                                                                <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Code: {locationTransfer.to.station_code}</Typography>
                                                            </Grid>
                                                        </Grid>
                                                    </Box>
                                                ) : (
                                                    <Typography sx={{ fontSize: '13px', color: '#2A3547', fontWeight: 700 }}>
                                                        {h.remarks || 'Location transfer updated'}
                                                    </Typography>
                                                )}
                                                <Typography sx={{ fontSize: '11px', color: '#5A6A85', mt: 0.3 }}>
                                                    Changed by {h.STchangedByUser ? `${h.STchangedByUser.firstName} ${h.STchangedByUser.lastName}` : '-'} on {new Date(h.transferred_at).toLocaleDateString('en-GB')}
                                                </Typography>
                                            </Box>
                                        );
                                    })}
                                </Box>
                            )}

                            {selectedAsset.locationTransferHistory && selectedAsset.locationTransferHistory.length > 0 && (
                                <Box sx={{ mb: 4 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, borderLeft: '4px solid #0085db', pl: 1.5 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                            Station Transfer History
                                        </Typography>
                                    </Box>
                                    {selectedAsset.locationTransferHistory.map((h) => (
                                        <Box key={h.id} sx={{ mb: 1.5, p: 1.5, backgroundColor: '#F8FAFC', borderRadius: '8px' }}>
                                            <Grid container spacing={1.5}>
                                                <Grid item xs={6}>
                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 700 }}>From</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>State: {h.old_state || '-'}</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Division: {h.old_division || '-'}</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Name: {h.old_station_name || '-'}</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Code: {h.old_station_code || '-'}</Typography>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 700 }}>To</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>State: {h.new_state || '-'}</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Division: {h.new_division || '-'}</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Name: {h.new_station_name || '-'}</Typography>
                                                    <Typography sx={{ fontSize: '12px', color: '#2A3547' }}>Station Code: {h.new_station_code || '-'}</Typography>
                                                </Grid>
                                            </Grid>
                                            {h.remarks && (
                                                <Typography sx={{ fontSize: '12px', color: '#5A6A85', mt: 1, fontStyle: 'italic' }}>
                                                    Remarks: {h.remarks}
                                                </Typography>
                                            )}
                                            <Typography sx={{ fontSize: '11px', color: '#5A6A85', mt: 0.3 }}>
                                                Changed by {h.LTchangedByUser ? `${h.LTchangedByUser.firstName} ${h.LTchangedByUser.lastName}` : '-'} on {h.transferred_at ? new Date(h.transferred_at).toLocaleDateString('en-GB') : '-'}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Box>
                            )}

                            {selectedAsset.repairHistory && selectedAsset.repairHistory.length > 0 && (
                                <Box sx={{ mb: 4 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, borderLeft: '4px solid #FFAE1F', pl: 1.5 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                            Repair History
                                        </Typography>
                                    </Box>
                                    {selectedAsset.repairHistory.map((r) => {
                                        const hideDetails = isRepairCreatorStaff(r);
                                        return (
                                            <Box key={r.id} sx={{ mb: 2, p: 2, backgroundColor: '#F8FAFC', borderRadius: '10px', border: '1px solid #EAEFF4' }}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                    <Typography sx={{ fontSize: '14px', fontWeight: 700, color: '#2A3547', flex: 1, pr: 1 }}>
                                                        {r.issue_description}
                                                    </Typography>
                                                    <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                                                        {r.is_deleted && (
                                                            <Chip
                                                                label="Removed by requester"
                                                                size="small"
                                                                sx={{ fontWeight: 700, fontSize: '10px', bgcolor: '#F1F5F9', color: '#64748B' }}
                                                            />
                                                        )}
                                                        <Chip
                                                            label={r.repair_status}
                                                            size="small"
                                                            sx={{
                                                                fontWeight: 700, fontSize: '11px',
                                                                backgroundColor: REPAIR_STEP_BG[r.repair_status] || '#f5f5f5',
                                                                color: REPAIR_STEP_COLORS[r.repair_status] || '#666'
                                                            }}
                                                        />
                                                    </Box>
                                                </Box>

                                                {renderRepairStepper(r)}

                                                {!hideDetails && (
                                                    <Box sx={{ display: 'flex', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
                                                        {r.bill_document && (
                                                            <Chip label="Bill" size="small" clickable component="a"
                                                                href={`${API_BASE}/${r.bill_document}`} target="_blank"
                                                                sx={{ bgcolor: '#EBF9F1', color: '#13DEB9', fontWeight: 600, fontSize: '11px' }} />
                                                        )}
                                                        {r.invoice_document && (
                                                            <Chip label="Invoice" size="small" clickable component="a"
                                                                href={`${API_BASE}/${r.invoice_document}`} target="_blank"
                                                                sx={{ bgcolor: '#EBF9F1', color: '#13DEB9', fontWeight: 600, fontSize: '11px' }} />
                                                        )}
                                                        {r.repair_document && (
                                                            <Chip label="Doc" size="small" clickable component="a"
                                                                href={`${API_BASE}/${r.repair_document}`} target="_blank"
                                                                sx={{ bgcolor: '#ECF2FF', color: '#5D87FF', fontWeight: 600, fontSize: '11px' }} />
                                                        )}
                                                    </Box>
                                                )}

                                                {!['Returned', 'Unrepairable'].includes(r.repair_status) && (
                                                    <Box sx={{ mt: 1.5 }}>
                                                        <Button size="small" variant="outlined"
                                                            onClick={() => handleRepairClick(selectedAsset)}
                                                            startIcon={<BuildIcon />}
                                                            sx={{ borderRadius: '8px', textTransform: 'none', fontSize: '12px', color: '#FFAE1F', borderColor: '#FFAE1F' }}>
                                                            View Workflow
                                                        </Button>
                                                    </Box>
                                                )}
                                            </Box>
                                        );
                                    })}
                                </Box>
                            )}

                            <Box sx={{ mb: 0 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, borderLeft: '4px solid #0085db', pl: 1.5 }}>
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547' }}>
                                        Purchasing & Warranty
                                    </Typography>
                                </Box>
                                <Grid container spacing={2.5}>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Purchase Date</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.purchase_date ? new Date(selectedAsset.purchase_date).toLocaleDateString('en-GB') : 'N/A'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Purchase Cost</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>₹{selectedAsset.purchase_cost || '0'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Purchased By</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.purchased_by || 'N/A'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Vendor & Suppliers</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.vendor_supplier || 'N/A'}</Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Billing Document</Typography>
                                        <Box sx={{ mt: 0.5 }}>
                                            {selectedAsset.billing_document ? (
                                                <Link
                                                    href={`${API_BASE}/${selectedAsset.billing_document}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    sx={{
                                                        color: '#0085db',
                                                        fontWeight: 600,
                                                        textDecoration: 'none',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: 1
                                                    }}
                                                >
                                                    <AssetDocIcon size={18} color="#0085db" />
                                                    View Billing
                                                </Link>
                                            ) : (
                                                <Typography sx={{ color: '#5A6A85', fontSize: '0.875rem' }}>N/A</Typography>
                                            )}
                                        </Box>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Warranty Document</Typography>
                                        <Box sx={{ mt: 0.5 }}>
                                            {selectedAsset.warranty_document ? (
                                                <Link
                                                    href={`${API_BASE}/${selectedAsset.warranty_document}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    sx={{
                                                        color: '#0085db',
                                                        fontWeight: 600,
                                                        textDecoration: 'none',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: 1
                                                    }}
                                                >
                                                    <AssetDocIcon size={18} color="#0085db" />
                                                    View Warranty
                                                </Link>
                                            ) : (
                                                <Typography sx={{ color: '#5A6A85', fontSize: '0.875rem' }}>N/A</Typography>
                                            )}
                                        </Box>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Has Warranty?</Typography>
                                        <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>{selectedAsset.warranty_details}</Typography>
                                    </Grid>
                                    {selectedAsset.warranty_details == "Yes" && (
                                        <>
                                            <Grid item xs={6}>
                                                <Typography variant="caption" sx={{ color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Warranty Period</Typography>
                                                <Typography sx={{ color: '#2A3547', fontWeight: 500, mt: 0.5 }}>
                                                    {selectedAsset.warranty_start_date ? new Date(selectedAsset.warranty_start_date).toLocaleDateString('en-GB') : '-'}
                                                    {' — '}
                                                    {selectedAsset.warranty_end_date ? new Date(selectedAsset.warranty_end_date).toLocaleDateString('en-GB') : '-'}
                                                </Typography>
                                            </Grid>
                                        </>
                                    )}
                                </Grid>
                            </Box>
                        </DialogContent>

                        <DialogActions sx={{ p: 4, pt: 0 }} />
                    </>
                )}
                </Dialog>

                {/* Edit Assets Dialog */}
                <Dialog
                    open={openEditDialog}
                    onClose={() => setOpenEditDialog(false)}
                    fullWidth
                    maxWidth="md"
                    PaperProps={{ sx: { overflow: 'visible' } }}
                >{selectedAsset && (
                    <>
                        <DialogTitle>
                            Choose Update Type for {selectedAsset.assets_code}
                        </DialogTitle>
                        <DialogContent sx={{ overflow: 'visible' }}>
                            <Box sx={{ mb: 3, p: 2, border: '1px solid #dbeafe', borderRadius: 2, bgcolor: '#f8fbff' }}>
                                <FormControl>
                                    <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Update Type</Typography>
                                    <RadioGroup row value={editAction} onChange={(e) => setEditAction(e.target.value)}>
                                        <FormControlLabel value="asset" control={<Radio />} label="Assets Update" />
                                        {user?.role !== 'STAFF' && (
                                            <FormControlLabel value="transfer" control={<Radio />} label="Transfer Updation" />
                                        )}
                                    </RadioGroup>
                                </FormControl>

                                {editAction === 'transfer' && (
                                    <Box sx={{ mt: 2 }}>
                                        <FormControl>
                                            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Transfer Type</Typography>
                                            <RadioGroup row value={transferMode} onChange={(e) => setTransferMode(e.target.value)}>
                                                <FormControlLabel value="person" control={<Radio />} label="Person" />
                                                <FormControlLabel value="location" control={<Radio />} label="Location" />
                                            </RadioGroup>
                                        </FormControl>
                                    </Box>
                                )}
                            </Box>

                            {editAction === 'transfer' && (
                                <Box sx={{ mb: 3, p: 2, border: '1px solid #e2e8f0', borderRadius: 2, bgcolor: '#fff' }}>
                                    {transferMode === 'person' ? (
                                        <Grid container spacing={2}>
                                            <Grid item xs={12} sm={4}>
                                                <TextField
                                                    fullWidth
                                                    label="Assigned To"
                                                    value={assetUsers.find(u => Number(u.id) === Number(formData.assigned_to)) ? `${assetUsers.find(u => Number(u.id) === Number(formData.assigned_to)).firstName} ${assetUsers.find(u => Number(u.id) === Number(formData.assigned_to)).lastName}` : 'Unassigned'}
                                                    InputProps={{ readOnly: true }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={4}>
                                                <FormControl fullWidth>
                                                    <InputLabel>Transfer To</InputLabel>
                                                    <Select
                                                        value={transferToUserId || ''}
                                                        label="Transfer To"
                                                        onChange={(e) => setTransferToUserId(e.target.value)}
                                                    >
                                                        <MenuItem value=""><em>Select User</em></MenuItem>
                                                        {assetUsers.map((user) => (
                                                            <MenuItem key={user.id} value={user.id}>
                                                                {user.firstName} {user.lastName} ({user.role || 'User'})
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                            <Grid item xs={12} sm={4}>
                                                <TextField
                                                    fullWidth
                                                    label="Remarks"
                                                    value={transferRemarks}
                                                    onChange={(e) => setTransferRemarks(e.target.value)}
                                                />
                                            </Grid>
                                        </Grid>
                                    ) : (
                                        <Grid container spacing={2}>
                                            <Grid item xs={12} sm={4}>
                                                <TextField
                                                    fullWidth
                                                    label="Current Location"
                                                    value={formData.station_name || 'Not Available'}
                                                    InputProps={{ readOnly: true }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={4}>
                                                <FormControl fullWidth>
                                                    <InputLabel>Transfer To Location</InputLabel>
                                                    <Select
                                                        value={selectedTransferLocationId || ''}
                                                        label="Transfer To Location"
                                                        onChange={(e) => {
                                                            const locationId = e.target.value;
                                                            const selectedLocation = locationOptions.find(loc => String(loc.id) === String(locationId));
                                                            setSelectedTransferLocationId(locationId);
                                                            if (selectedLocation) {
                                                                setFormData(prev => ({
                                                                    ...prev,
                                                                    state: selectedLocation.state || '',
                                                                    division: selectedLocation.division || '',
                                                                    station_name: selectedLocation.stationName || '',
                                                                    station_code: selectedLocation.stationCode || ''
                                                                }));
                                                            }
                                                        }}
                                                    >
                                                        <MenuItem value=""><em>Select Location</em></MenuItem>
                                                        {locationOptions.map((loc) => (
                                                            <MenuItem key={loc.id} value={loc.id}>
                                                                {loc.stationName} ({loc.stationCode}) - {loc.division}, {loc.state}
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                            <Grid item xs={12} sm={4}>
                                                <TextField
                                                    fullWidth
                                                    label="Remarks"
                                                    value={transferRemarks}
                                                    onChange={(e) => setTransferRemarks(e.target.value)}
                                                />
                                            </Grid>
                                        </Grid>
                                    )}
                                </Box>
                            )}

                            {false && (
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

                                                    <Grid item xs={6}>
                                                        <FormControl fullWidth>
                                                            <InputLabel>Plan Type</InputLabel>
                                                            <Select
                                                                value={formData.plan_type || ''}
                                                                label="Plan Type"
                                                                MenuProps={selectMenuProps}
                                                                onOpen={handleSelectOpen}
                                                                onChange={(e) =>
                                                                    setFormData({ ...formData, plan_type: e.target.value })
                                                                }
                                                            >
                                                                <MenuItem value="Monthly">Monthly</MenuItem>
                                                                <MenuItem value="Yearly">Yearly</MenuItem>
                                                                <MenuItem value="Day Pack">Day Pack</MenuItem>
                                                                <MenuItem value="Custom">Custom</MenuItem>
                                                            </Select>
                                                        </FormControl>
                                                    </Grid>

                                                    <Grid item xs={6}>
                                                        <TextField
                                                            fullWidth
                                                            type="number"
                                                            label="Plan Amount"
                                                            value={formData.plan_amount || ''}
                                                            onChange={(e) =>
                                                                setFormData({ ...formData, plan_amount: e.target.value })
                                                            }
                                                            inputProps={{ min: 0 }}
                                                        />
                                                    </Grid>

                                                    {(formData.plan_type === "Custom") && (
                                                        <Grid item xs={6}>
                                                            <TextField
                                                                fullWidth
                                                                type="number"
                                                                label="Validity (Days)"
                                                                value={formData.validity_days || ''}
                                                                onChange={(e) =>
                                                                    setFormData({ ...formData, validity_days: e.target.value })
                                                                }
                                                            />
                                                        </Grid>
                                                    )}
                                                </>
                                            )}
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
                                                    <InputLabel>Category</InputLabel>
                                                    <Select
                                                        value={formData.category}
                                                        label="Category"
                                                        MenuProps={selectMenuProps}
                                                        onOpen={handleSelectOpen}
                                                        onChange={(e) =>
                                                            setFormData({ ...formData, category: e.target.value })
                                                        }
                                                        required
                                                    >
                                                        <MenuItem value="IT Equipment">IT Equipment</MenuItem>
                                                        <MenuItem value="Office Equipment">Office Equipment</MenuItem>
                                                        <MenuItem value="Networking">Networking</MenuItem>
                                                        <MenuItem value="Electronics">Electronics</MenuItem>
                                                    </Select>
                                                </FormControl>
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
                                                    label="Assigned To"
                                                    value={formData.assigned_to}
                                                    onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })}
                                                />
                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Assigned By"
                                                    value={formData.assigned_by}
                                                    onChange={(e) => setFormData({ ...formData, assigned_by: e.target.value })}
                                                />
                                            </Grid>

                                            {/* Location */}
                                            <Grid item xs={6}>
                                                <FormControl fullWidth>
                                                    <InputLabel>State *</InputLabel>
                                                    <Select
                                                        value={formData.state}
                                                        label="State *"
                                                        MenuProps={selectMenuProps}
                                                        onOpen={handleSelectOpen}
                                                        onChange={(e) => {
                                                            const state = e.target.value;
                                                            setFormData({
                                                                ...formData,
                                                                state,
                                                                division: "",
                                                                station_name: "",
                                                                station_code: ""
                                                            });
                                                        }}
                                                    >
                                                        {states.map((s) => (
                                                            <MenuItem key={s} value={s}>{s}</MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>

                                            </Grid>
                                            <Grid item xs={6}>
                                                <FormControl fullWidth disabled={!formData.state}>
                                                    <InputLabel>Division</InputLabel>
                                                    <Select
                                                        value={formData.division}
                                                        label="Division"
                                                        MenuProps={selectMenuProps}
                                                        onOpen={handleSelectOpen}
                                                        onChange={(e) => {
                                                            const division = e.target.value;
                                                            setFormData({
                                                                ...formData,
                                                                division,
                                                                station_name: "",
                                                                station_code: ""
                                                            });
                                                        }}
                                                    >
                                                        {uniqueDivisions.map((division) => (
                                                            <MenuItem key={division} value={division}>
                                                                {division}
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>

                                            </Grid>
                                            <Grid item xs={6}>
                                                <FormControl fullWidth disabled={!formData.division}>
                                                    <InputLabel>Station Name</InputLabel>
                                                    <Select
                                                        value={formData.station_name || ''}
                                                        label="Station Name"
                                                        MenuProps={selectMenuProps}
                                                        onOpen={handleSelectOpen}
                                                        onChange={handleupdateStationChange} // just call function
                                                    >
                                                        {uniqueStations.map((station_name) => (
                                                            <MenuItem key={station_name} value={station_name}>
                                                                {station_name}
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>

                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    label="Station Code"
                                                    value={formData.station_code || ''}
                                                    InputProps={{ readOnly: true }}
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
                                                    label="Who Purchased"
                                                    value={formData.purchased_by}
                                                    onChange={(e) => setFormData({ ...formData, purchased_by: e.target.value })}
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
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    type="file"
                                                    label="Billing Document"
                                                    InputLabelProps={{ shrink: true }}
                                                    onChange={(e) => setFiles(e.target.files[0])}
                                                />

                                                {formData.billing_document === null && (
                                                    <Typography variant="caption">
                                                        Existing file will be kept
                                                    </Typography>
                                                )}
                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    type="file"
                                                    label="Warranty Document"
                                                    InputLabelProps={{ shrink: true }}
                                                    onChange={(e) => setFiles(e.target.files[0])}
                                                />

                                                {formData.warranty_document === null && (
                                                    <Typography variant="caption">
                                                        Existing file will be kept
                                                    </Typography>
                                                )}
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
                                                            const value = e.target.value;
                                                            setHasWarranty(value);

                                                            if (value === 'no') {
                                                                setFormData(prev => ({
                                                                    ...prev,
                                                                    warranty_details: "No",
                                                                    warranty_start_date: '',
                                                                    warranty_end_date: ''
                                                                }));
                                                            } else {
                                                                setFormData(prev => ({
                                                                    ...prev,
                                                                    warranty_details: "Yes"
                                                                }));
                                                            }
                                                        }}
                                                    >
                                                        <FormControlLabel value="yes" control={<Radio />} label="Yes" />
                                                        <FormControlLabel value="no" control={<Radio />} label="No" />
                                                    </RadioGroup>
                                                </FormControl>
                                            </Grid>


                                            {/* Extend / Cancel Buttons */}
                                            {hasWarranty === "yes" && !isExtending && (
                                                <Grid item xs={12}>
                                                    <Button
                                                        variant="outlined"
                                                        color="primary"
                                                        onClick={() => {
                                                            setOldEndDate(formData.warranty_end_date);
                                                            setIsExtending(true);
                                                        }}
                                                    >
                                                        Extend Warranty
                                                    </Button>
                                                    <Button
                                                        variant="outlined"
                                                        color="primary"
                                                        onClick={() => {
                                                            setOldEndDate(formData.warranty_end_date);
                                                            setIsExtending(true);
                                                            setWarrantyChange(null);
                                                        }}
                                                    >
                                                        Modify Warranty
                                                    </Button>
                                                </Grid>
                                            )}

                                            {isExtending && (
                                                <Grid item xs={12}>
                                                    <Button
                                                        variant="text"
                                                        color="error"
                                                        onClick={() => {
                                                            setIsExtending(false);
                                                            setExtensionInfo(null);
                                                            setFormData({
                                                                ...formData,
                                                                warranty_end_date: oldEndDate // reset back
                                                            });
                                                        }}
                                                    >
                                                        Cancel Extension
                                                    </Button>
                                                </Grid>
                                            )}

                                            {/* Warranty Dates - Only show if warranty is Yes */}
                                            {hasWarranty === 'yes' && (
                                                <>
                                                    <Grid item xs={6}>
                                                        <TextField
                                                            fullWidth
                                                            type="date"
                                                            label="Warranty Start Date"
                                                            InputLabelProps={{ shrink: true }}
                                                            value={formData.warranty_start_date || ""}
                                                            onChange={(e) => setFormData({ ...formData, warranty_start_date: e.target.value })}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={6}>
                                                        <TextField
                                                            fullWidth
                                                            type="date"
                                                            label="Warranty End Date"
                                                            InputLabelProps={{ shrink: true }}
                                                            value={formData.warranty_end_date || ""}
                                                            onChange={(e) => {
                                                                const newDateValue = e.target.value;

                                                                setFormData(prev => ({
                                                                    ...prev,
                                                                    warranty_end_date: newDateValue
                                                                }));

                                                                if (!originalEndDate || !newDateValue) return;

                                                                const oldDate = new Date(originalEndDate);
                                                                const newDate = new Date(newDateValue);

                                                                const diffTime = newDate - oldDate;
                                                                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

                                                                if (diffDays > 0) {
                                                                    setWarrantyChange({
                                                                        type: "EXTENSION",
                                                                        days: diffDays
                                                                    });
                                                                } else if (diffDays < 0) {
                                                                    setWarrantyChange({
                                                                        type: "REDUCTION",
                                                                        days: Math.abs(diffDays)
                                                                    });
                                                                } else {
                                                                    setWarrantyChange(null);
                                                                }
                                                            }}
                                                        />
                                                    </Grid>
                                                    {/* 🔥 Extension Display */}
                                                    {isExtending && warrantyChange && (
                                                        <Grid item xs={12}>
                                                            <Typography
                                                                variant="subtitle2"
                                                                sx={{
                                                                    color: warrantyChange.type === "EXTENSION" ? "green" : "red",
                                                                    fontWeight: 600,
                                                                    mt: 1
                                                                }}
                                                            >
                                                                {warrantyChange.type === "EXTENSION"
                                                                    ? `Extended by ${warrantyChange.days} days`
                                                                    : `Reduced by ${warrantyChange.days} days`}
                                                            </Typography>
                                                        </Grid>
                                                    )}
                                                </>
                                            )}

                                        </Grid>
                                    </Grid>
                                </Grid>
                            )}

                        </DialogContent>
                        <DialogActions>
                            <Button
                                onClick={() => {
                                    if (editAction === 'asset') {
                                        setOpenEditDialog(false);
                                        navigate(`/inventory/update_assets/${selectedAsset?.id}`);
                                        return;
                                    }
                                    handleUpdate();
                                }}
                                variant="contained"
                                color="primary"
                            >{editAction === 'transfer' ? 'Transfer' : 'Open Update Page'}</Button>
                            <Button
                                onClick={() => setOpenEditDialog(false)}
                                variant="outlined"
                                color="secondary"
                            >Cancel</Button>
                        </DialogActions>
                    </>
                )}


                </Dialog>

                {/* Delete Assets Dialog */}
                <Dialog open={openDeleteDialog} onClose={() => setOpenDeleteDialog(false)}>
                    <DialogTitle>Confirm Delete</DialogTitle>

                    <DialogContent>
                        <Typography>
                            Are you sure you want to delete this asset record?
                        </Typography>
                    </DialogContent>

                    <DialogActions>
                        <Button onClick={() => setOpenDeleteDialog(false)}>
                            Cancel
                        </Button>
                        <Button color="error" variant="contained" onClick={handleConfirmDelete}>
                            Delete
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* Repair Asset Dialog — simplified: only Issue Description */}
                <Dialog open={openRepairDialog} onClose={() => setOpenRepairDialog(false)} fullWidth maxWidth="sm"
                    PaperProps={{ sx: { borderRadius: '16px', overflow: 'hidden' } }}>
                    <DialogTitle sx={{
                        p: 0,
                        background: 'linear-gradient(135deg, #0085db 0%, #1e40af 100%)',
                    }}>
                        <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Box>
                                <Typography variant="h6" fontWeight={700} color="white">Send Asset for Repair</Typography>
                                <Typography variant="caption" color="rgba(255,255,255,0.8)">
                                    {selectedAsset?.assets_code} • {selectedAsset?.assets_type}
                                </Typography>
                            </Box>
                            <IconButton onClick={() => setOpenRepairDialog(false)} sx={{ color: 'white' }}>
                                <CloseIcon />
                            </IconButton>
                        </Box>
                    </DialogTitle>
                    <DialogContent sx={{ p: 3 }}>
                        <Box sx={{ mt: 1 }}>
                            <Typography variant="body2" color="#5A6A85" sx={{ mb: 2 }}>
                                Describe the issue with the asset. The manager and assigned user will be notified and admin will upload repair quotes.
                            </Typography>
                            <TextField
                                fullWidth
                                multiline
                                rows={4}
                                label="Issue Description *"
                                placeholder="Describe the problem in detail..."
                                value={repairForm.issue_description}
                                onChange={(e) => setRepairForm({ issue_description: e.target.value })}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                            />
                        </Box>
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
                        <Button variant="contained" onClick={handleRepairSubmit}
                            sx={{ borderRadius: '10px', textTransform: 'none', bgcolor: '#0085db', px: 3 }}>
                            Raise Repair Request
                        </Button>
                        <Button onClick={() => setOpenRepairDialog(false)} variant="outlined"
                            sx={{ borderRadius: '10px', textTransform: 'none' }}>
                            Cancel
                        </Button>
                    </DialogActions>
                </Dialog>

                <Dialog open={openUpdateRepairDialog} onClose={() => setOpenUpdateRepairDialog(false)} fullWidth maxWidth="sm">
                    <DialogTitle>Update Repair Status</DialogTitle>
                    <DialogContent>
                        <Grid container spacing={2} sx={{ mt: 0.5 }}>
                            <Grid item xs={12}>
                                <FormControl fullWidth>
                                    <InputLabel>Repair Status</InputLabel>
                                    <Select
                                        value={updateRepairForm.repair_status}
                                        label="Repair Status"
                                        onChange={(e) => setUpdateRepairForm({ ...updateRepairForm, repair_status: e.target.value })}
                                    >
                                        <MenuItem value="Sent">Sent</MenuItem>
                                        <MenuItem value="In Progress">In Progress</MenuItem>
                                        <MenuItem value="Returned">Returned</MenuItem>
                                        <MenuItem value="Unrepairable">Unrepairable</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={6}>
                                <TextField fullWidth type="date" label="Actual Return Date" InputLabelProps={{ shrink: true }}
                                    value={updateRepairForm.actual_return_date}
                                    onChange={(e) => setUpdateRepairForm({ ...updateRepairForm, actual_return_date: e.target.value })} />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField fullWidth type="number" label="Repair Cost"
                                    value={updateRepairForm.repair_cost}
                                    onChange={(e) => setUpdateRepairForm({ ...updateRepairForm, repair_cost: e.target.value })} />
                            </Grid>
                        </Grid>
                    </DialogContent>
                    <DialogActions>
                        <Button variant="contained" onClick={handleUpdateRepairSubmit}>Update</Button>
                        <Button onClick={() => setOpenUpdateRepairDialog(false)}>Cancel</Button>
                    </DialogActions>
                </Dialog>

                {/* Repair Workflow Dialog (for assets already In Repair) */}
                {openRepairWorkflowDialog && (
                    <RepairWorkflowDialog
                        open={openRepairWorkflowDialog}
                        onClose={() => setOpenRepairWorkflowDialog(false)}
                        asset={selectedAsset}
                        repair={activeRepair}
                        user={user}
                        onRefresh={() => dispatch(fetchAssets())}
                        setSnackbar={setSnackbar}
                        onSoftDeleted={handleSoftDeleteReopen}
                    />
                )}

                {/* Snackbar */}
                <Snackbar
                    open={snackbar.open}
                    autoHideDuration={4000}
                    onClose={handleCloseSnackbar}
                    anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                >
                    <Alert
                        onClose={handleCloseSnackbar}
                        severity={snackbar.severity}
                        sx={{ width: '100%' }}
                    >
                        {snackbar.message}
                    </Alert>
                </Snackbar>
            </Box >
        </>
    )
}

export default React.memo(AssestsDetails);
