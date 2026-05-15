import React from 'react';
import { Box, Skeleton, Card, CardContent, Grid } from '@mui/material';

// Dashboard cards skeleton
export const DashboardSkeleton = () => (
  <Box>
    <Grid container spacing={3}>
      {[1, 2, 3, 4].map((item) => (
        <Grid item xs={12} sm={6} md={3} key={item}>
          <Card
            sx={{
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.1) 0%, rgba(236, 72, 153, 0.1) 100%)',
              backdropFilter: 'blur(10px)',
            }}
          >
            <CardContent>
              <Skeleton variant="text" width="60%" height={30} />
              <Skeleton variant="text" width="40%" height={50} sx={{ mt: 1 }} />
              <Skeleton variant="text" width="80%" height={20} sx={{ mt: 2 }} />
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>

    <Box mt={4}>
      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Skeleton variant="text" width="30%" height={40} />
              <Skeleton variant="rectangular" width="100%" height={300} sx={{ mt: 2, borderRadius: 2 }} />
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Skeleton variant="text" width="40%" height={40} />
              {[1, 2, 3, 4, 5].map((item) => (
                <Skeleton key={item} variant="text" width="90%" height={40} sx={{ mt: 2 }} />
              ))}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  </Box>
);

// Table skeleton
export const TableSkeleton = ({ rows = 5, columns = 4 }) => (
  <Box>
    <Skeleton variant="rectangular" width="100%" height={60} sx={{ borderRadius: 2, mb: 2 }} />
    {Array.from({ length: rows }).map((_, rowIndex) => (
      <Box key={rowIndex} display="flex" gap={2} mb={2}>
        {Array.from({ length: columns }).map((_, colIndex) => (
          <Skeleton key={colIndex} variant="rectangular" width="100%" height={50} sx={{ borderRadius: 1 }} />
        ))}
      </Box>
    ))}
  </Box>
);

// Card list skeleton
export const CardListSkeleton = ({ items = 6 }) => (
  <Grid container spacing={3}>
    {Array.from({ length: items }).map((_, index) => (
      <Grid item xs={12} sm={6} md={4} key={index}>
        <Card>
          <CardContent>
            <Skeleton variant="circular" width={60} height={60} />
            <Skeleton variant="text" width="80%" height={30} sx={{ mt: 2 }} />
            <Skeleton variant="text" width="60%" height={20} sx={{ mt: 1 }} />
            <Box display="flex" gap={1} mt={2}>
              <Skeleton variant="rectangular" width={80} height={30} sx={{ borderRadius: 1 }} />
              <Skeleton variant="rectangular" width={80} height={30} sx={{ borderRadius: 1 }} />
            </Box>
          </CardContent>
        </Card>
      </Grid>
    ))}
  </Grid>
);

export default DashboardSkeleton;
