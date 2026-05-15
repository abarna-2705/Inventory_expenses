import React from 'react';
import { Box } from '@mui/material';

const drawerWidth = 290;

const SupplierLayout = ({ children }) => {
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#F2F6FA' }}>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          px: { xs: '16px', lg: '24px' },
          pb: 3,
          width: { md: `calc(100% - ${drawerWidth + 16}px)` },
          ml: { md: `${drawerWidth + 16}px` },
          minHeight: '100vh',
          pt: { xs: '80px', md: '112px' },
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div className="w-full mx-auto max-w-[1400px] flex-1 flex flex-col">
          {children}
        </div>
      </Box>
    </Box>
  );
};

export default React.memo(SupplierLayout);