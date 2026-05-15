import React from 'react';
import { Box } from '@mui/material';

const drawerWidth = 250;

const Layout = ({ children }) => {
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#F2F6FA' }}>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          flexGrow: 1,
          px: { xs: '24px', lg: '32px' },
          pb: 3,
          pt: '112px', // Account for 88px floating header + spacing
          display: 'flex',
          flexDirection: 'column',
          width: { xs: '100%', md: `calc(100% - ${drawerWidth + 16}px)` },
          ml: { md: `${drawerWidth + 16}px` }
        }}
      >
        <div className="w-full mx-auto max-w-[1400px] flex-1 flex flex-col">
          {children}
        </div>
      </Box>
    </Box>
  );
};

export default React.memo(Layout);