import React from 'react';
import { Box } from '@mui/material';
import PullToRefresh from '../pages/PullToRefresh';

const drawerWidth = 290;

const Layout = ({ children }) => {
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#F2F6FA' }}>
      <Box sx={{ display: { xs: 'block', md: 'none' }, background: 'linear-gradient(90deg, #0056b3 0%, #0085db 50%, #00a3ff 100%)', width: '100%', height: '50px', position: 'fixed', top: 0, left: 0, zIndex: 1000 }} />
      <PullToRefresh>
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            px: {
              xs: '15px',   // 320px - 400px → 15px
              sm: '24px',   // 400px+ → 24px (original)
              lg: '32px'    // large screens → 32px
            },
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
      </PullToRefresh>
    </Box>
  );
};

export default React.memo(Layout);