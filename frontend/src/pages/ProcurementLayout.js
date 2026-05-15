import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Box, Typography, Snackbar, Alert } from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { clearStatus } from '../store/slices/procurementSlice';

// Import the existing views as they are.
// We will wrap them here. Remember: 0 changes to their hooks/api/logic outside of UI filtering!
import ProcurementVoice from './ProcurementVoice'; // Purchase Requests
import POapprovalDetails from './POapprovalDetails'; // Purchase Orders
import WorkflowStatus from './WorkflowStatus'; // Workflow Status

const ProcurementLayout = () => {
    const location = useLocation();
    const dispatch = useDispatch();
    const { success, error } = useSelector((state) => state.procurement);


    // Parse the ?tab= query parameter
    const searchParams = new URLSearchParams(location.search);
    const activeTab = searchParams.get('tab') || 'requests';

    const titles = {
        'requests': 'Purchase Requests',
        'orders': 'Purchase Orders',
        'workflow': 'Workflow Status'
    };

    const subtitles = {
        'requests': 'Manage and monitor all your departmental purchase requests in one place',
        'orders': 'Manage and monitor all your departmental purchase orders in one place',
        'workflow': 'Track the real-time approval status of your procurement workflow'
    };

    // Map query strings to tab index
    const tabMapping = {
        'requests': 0,
        'orders': 1,
        'workflow': 2
    };

    // Derived state for the Tab component value
    const [value, setValue] = useState(tabMapping[activeTab] !== undefined ? tabMapping[activeTab] : 0);

    // Sync state if query param changes (e.g., via sidebar click)
    useEffect(() => {
        if (tabMapping[activeTab] !== undefined) {
            setValue(tabMapping[activeTab]);
        } else {
            setValue(0);
        }
    }, [activeTab]);

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pb: 4, pt: 2, px: 2, backgroundColor: 'transparent' }}>
            {/* Header Area */}
            <Box sx={{ 
                display: 'flex', 
                flexDirection: { xs: 'column', md: 'row' },
                justifyContent: 'space-between', 
                alignItems: { xs: 'flex-start', md: 'center' },
                gap: 2
            }}>
                <Box sx={{ 
                    display: 'flex', 
                    flexDirection: { xs: 'column', md: 'row' },
                    alignItems: { xs: 'flex-start', md: 'center' }, 
                    gap: { xs: 2, md: 3 },
                    width: '100%'
                }}>
                    <Box
                        component="img"
                        src={`${process.env.PUBLIC_URL}/assets/PurchaseRequest.svg`}
                        sx={{
                            width: { xs: 100, md: 140 },
                            height: { xs: 100, md: 140 },
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            alignSelf: { xs: 'center', md: 'flex-start' }
                        }}
                    />
                    <Box sx={{ textAlign: { xs: 'center', md: 'left' }, width: '100%' }}>
                        <Typography variant="h4" sx={{ 
                            fontWeight: 700, 
                            color: '#1a335e', 
                            lineHeight: 1.2,
                            fontSize: { xs: '1.75rem', md: '2.125rem' }
                        }}>
                            {titles[activeTab] || 'Procurement'}
                        </Typography>
                        <Box sx={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: { xs: 'center', md: 'flex-start' },
                            gap: 2, 
                            mt: 0.5 
                        }}>
                            <Typography variant="body1" sx={{ 
                                color: '#5A6A85', 
                                fontWeight: 400,
                                fontSize: { xs: '0.875rem', md: '1rem' }
                            }}>
                                {subtitles[activeTab] || 'Manage procurement activities in one place'}
                            </Typography>
                        </Box>
                    </Box>
                    
                    {/* Global Snackbar for Notifications */}
                    <Snackbar
                        open={!!success || !!error}
                        autoHideDuration={4000}
                        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                        onClose={() => dispatch(clearStatus())}
                    >
                        <Alert 
                            severity={error ? "error" : "success"}
                            variant="filled"
                            onClose={() => dispatch(clearStatus())}
                            sx={{ width: '100%', boxShadow: 3, borderRadius: '12px' }}
                        >
                            {typeof error === 'string' ? error : (success ? "Created successfully!" : "")}
                        </Alert>
                    </Snackbar>
                </Box>
            </Box>

            {/* Content Area */}
            <Box>
                {value === 0 && <ProcurementVoice />}
                {value === 1 && <POapprovalDetails />}
                {value === 2 && <WorkflowStatus />}
            </Box>
        </Box>
    );
};

export default ProcurementLayout;
