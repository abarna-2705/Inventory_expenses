import React from 'react';
import { Box, Typography, Button } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';

const SupplierPageHeader = ({ 
    title, 
    subtitle, 
    icon, 
    actionButtonText, 
    onActionClick, 
    actionIcon,
    backPath 
}) => {
    const navigate = useNavigate();

    return (
        <Box sx={{ 
            display: 'flex', 
            flexDirection: { xs: 'column', md: 'row' },
            justifyContent: 'space-between', 
            alignItems: { xs: 'flex-start', md: 'center' }, 
            gap: { xs: 3, md: 2 },
            mb: { xs: 2, md: 3 }, 
            mt: { xs: 2, md: 3 } 
        }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, md: 2.5 } }}>
                {icon && (
                    <Box 
                        component="img" 
                        src={icon} 
                        sx={{ 
                            width: { xs: 80, md: 104 }, 
                            height: { xs: 80, md: 104 }, 
                            p: 0, 
                            backgroundColor: 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            objectFit: 'contain'
                        }} 
                    />
                )}
                <Box>
                    <Typography 
                        variant="h4" 
                        sx={{ 
                            fontWeight: 700, 
                            color: '#2A3547', 
                            lineHeight: 1.2,
                            fontSize: { xs: '1.5rem', md: '2.125rem' },
                            fontFamily: "'Plus Jakarta Sans', sans-serif" 
                        }}
                    >
                        {title}
                    </Typography>
                    {subtitle && (
                        <Typography 
                            variant="body1" 
                            sx={{ 
                                color: '#5A6A85', 
                                fontWeight: 400, 
                                mt: 0.5,
                                fontSize: { xs: '0.875rem', md: '1rem' },
                                fontFamily: "'Plus Jakarta Sans', sans-serif"
                            }}
                        >
                            {subtitle}
                        </Typography>
                    )}
                </Box>
            </Box>
            <Box sx={{ 
                display: 'flex', 
                gap: 2, 
                width: { xs: '100%', md: 'auto' },
                justifyContent: { xs: 'flex-start', md: 'flex-end' } 
            }}>
                {actionButtonText && (
                    <Button
                        variant="contained"
                        onClick={onActionClick}
                        fullWidth={false}
                        startIcon={actionIcon}
                        sx={{
                            backgroundColor: '#0085db',
                            color: 'white',
                            borderRadius: '12px',
                            px: 3.5,
                            py: 1.5,
                            textTransform: 'none',
                            fontWeight: 600,
                            fontSize: '15px',
                            boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
                            flex: { xs: 1, md: 'none' },
                            '&:hover': {
                                backgroundColor: '#006bbd',
                                transform: 'translateY(-2px)'
                            }
                        }}
                    >
                        {actionButtonText}
                    </Button>
                )}
                {backPath && (
                    <Button
                        variant="outlined"
                        onClick={() => navigate(backPath)}
                        startIcon={<ArrowBackIcon />}
                        sx={{
                            borderColor: '#0085db',
                            color: '#0085db',
                            borderRadius: '12px',
                            px: 3.5,
                            py: 1.5,
                            textTransform: 'none',
                            fontWeight: 600,
                            fontSize: '15px',
                            flex: { xs: 1, md: 'none' },
                            '&:hover': {
                                borderColor: '#006bbd',
                                backgroundColor: 'rgba(0, 133, 219, 0.04)',
                                transform: 'translateY(-2px)'
                            }
                        }}
                    >
                        Back
                    </Button>
                )}
            </Box>
        </Box>
    );
};

export default SupplierPageHeader;
