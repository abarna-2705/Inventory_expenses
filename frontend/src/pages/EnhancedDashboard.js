import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Grid, Typography, Box, Container, Grow, Fade } from '@mui/material';
import {
  TrendingUp,
  ShoppingCart,
  Inventory2,
  AttachMoney,
  Warning,
  CheckCircle,
  LocalShipping,
} from '@mui/icons-material';
import { fetchDashboardData } from '../store/slices/dashboardSlice';
import AnimatedCard3D, { 
  FloatingIcon, 
  GlowProgressBar, 
  AnimatedCounter,
  MorphingBlob,
  Particle 
} from '../components/AnimatedCard3D';

const EnhancedDashboard = () => {
  const dispatch = useDispatch();
  const { overview, inventorySummary, procurementSummary } = useSelector((state) => state.dashboard);

  useEffect(() => {
    dispatch(fetchDashboardData());
  }, [dispatch]);

  const kpis = overview?.kpis || {};
  const inventoryData = inventorySummary?.data || {};
  const procurementData = procurementSummary?.data || {};

  const statsCards = [
    {
      title: 'Total Inventory Value',
      value: kpis.totalInventoryValue || 0,
      icon: Inventory2,
      gradient: 'linear-gradient(135deg, #1f6feb 0%, #0a4cb3 100%)',
      prefix: '₹',
      delay: 0,
    },
    {
      title: 'Active Purchase Requests',
      value: kpis.activePurchaseRequests || 0,
      icon: ShoppingCart,
      gradient: 'linear-gradient(135deg, #9333ea 0%, #6b21a8 100%)',
      delay: 0.1,
    },
    {
      title: 'Total Suppliers',
      value: kpis.totalSuppliers || 0,
      icon: LocalShipping,
      gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
      delay: 0.2,
    },
    {
      title: 'Monthly Spending',
      value: kpis.monthlySpending || 0,
      icon: AttachMoney,
      gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
      prefix: '₹',
      delay: 0.3,
    },
  ];

  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-IN').format(num || 0);
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        position: 'relative',
        overflow: 'hidden',
        py: 4,
      }}
    >
      {/* Background Elements */}
      <MorphingBlob color="rgba(31, 111, 235, 0.08)" size={500} top="-10%" right="-10%" />
      <MorphingBlob color="rgba(147, 51, 234, 0.08)" size={400} bottom="-5%" left="-5%" />
      
      {/* Floating Particles */}
      {[...Array(20)].map((_, i) => (
        <Particle key={i} index={i} color="rgba(255, 255, 255, 0.05)" />
      ))}

      <Container maxWidth="xl" sx={{ position: 'relative', zIndex: 1 }}>
        {/* Header */}
        <Fade in timeout={800}>
          <Box sx={{ mb: 6, textAlign: 'center' }}>
            <Typography
              variant="h3"
              sx={{
                fontWeight: 800,
                mb: 2,
                background: 'linear-gradient(135deg, #fff 0%, #e0e0e0 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                letterSpacing: '-1px',
              }}
            >
              Dashboard Overview
            </Typography>
            <Typography
              variant="h6"
              sx={{
                color: 'rgba(255, 255, 255, 0.6)',
                fontWeight: 400,
              }}
            >
              Real-time insights into your inventory system
            </Typography>
          </Box>
        </Fade>

        {/* Stats Cards */}
        <Grid container spacing={4} sx={{ mb: 6 }}>
          {statsCards.map((card, index) => (
            <Grid item xs={12} sm={6} lg={3} key={index}>
              <AnimatedCard3D gradient={card.gradient} delay={card.delay}>
                <Box sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
                    <Box>
                      <Typography
                        variant="body2"
                        sx={{
                          color: 'rgba(255, 255, 255, 0.8)',
                          fontWeight: 600,
                          mb: 1,
                          textTransform: 'uppercase',
                          fontSize: '0.75rem',
                          letterSpacing: '1px',
                        }}
                      >
                        {card.title}
                      </Typography>
                      <Typography
                        variant="h4"
                        sx={{
                          fontWeight: 800,
                          color: 'white',
                        }}
                      >
                        <AnimatedCounter
                          value={card.value}
                          prefix={card.prefix || ''}
                          duration={2000}
                        />
                      </Typography>
                    </Box>
                    <FloatingIcon icon={card.icon} color={card.gradient.match(/#[0-9a-f]{6}/i)?.[0] || '#1f6feb'} size={60} />
                  </Box>
                  
                  <GlowProgressBar
                    value={Math.min((card.value / 1000) * 10, 100)}
                    color="rgba(255, 255, 255, 0.9)"
                    height={6}
                  />
                </Box>
              </AnimatedCard3D>
            </Grid>
          ))}
        </Grid>

        {/* Inventory & Procurement Section */}
        <Grid container spacing={4}>
          {/* Low Stock Items */}
          <Grid item xs={12} md={6}>
            <Grow in timeout={1200}>
              <AnimatedCard3D 
                gradient="linear-gradient(135deg, #ef4444 0%, #dc2626 100%)"
                delay={0.4}
              >
                <Box sx={{ p: 4 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                    <Warning sx={{ fontSize: 40, mr: 2 }} />
                    <Box>
                      <Typography variant="h5" sx={{ fontWeight: 700 }}>
                        Low Stock Alert
                      </Typography>
                      <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.8)' }}>
                        Items requiring attention
                      </Typography>
                    </Box>
                  </Box>
                  
                  <Typography variant="h2" sx={{ fontWeight: 900, mb: 2 }}>
                    <AnimatedCounter value={inventoryData.lowStockCount || 0} />
                  </Typography>
                  
                  <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.9)' }}>
                    Items below minimum stock level
                  </Typography>
                </Box>
              </AnimatedCard3D>
            </Grow>
          </Grid>

          {/* Approved Requests */}
          <Grid item xs={12} md={6}>
            <Grow in timeout={1400}>
              <AnimatedCard3D 
                gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
                delay={0.5}
              >
                <Box sx={{ p: 4 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                    <CheckCircle sx={{ fontSize: 40, mr: 2 }} />
                    <Box>
                      <Typography variant="h5" sx={{ fontWeight: 700 }}>
                        Approved Requests
                      </Typography>
                      <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.8)' }}>
                        Ready for processing
                      </Typography>
                    </Box>
                  </Box>
                  
                  <Typography variant="h2" sx={{ fontWeight: 900, mb: 2 }}>
                    <AnimatedCounter value={procurementData.approvedCount || 0} />
                  </Typography>
                  
                  <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.9)' }}>
                    Purchase requests approved
                  </Typography>
                </Box>
              </AnimatedCard3D>
            </Grow>
          </Grid>

          {/* Performance Metrics */}
          <Grid item xs={12}>
            <Grow in timeout={1600}>
              <AnimatedCard3D 
                gradient="linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)"
                delay={0.6}
              >
                <Box sx={{ p: 4 }}>
                  <Typography variant="h5" sx={{ fontWeight: 700, mb: 4 }}>
                    System Performance Metrics
                  </Typography>
                  
                  <Grid container spacing={4}>
                    <Grid item xs={12} sm={6} md={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <TrendingUp sx={{ fontSize: 48, mb: 2, opacity: 0.9 }} />
                        <Typography variant="h4" sx={{ fontWeight: 800, mb: 1 }}>
                          <AnimatedCounter value={94} suffix="%" />
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.8)' }}>
                          System Efficiency
                        </Typography>
                      </Box>
                    </Grid>
                    
                    <Grid item xs={12} sm={6} md={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <ShoppingCart sx={{ fontSize: 48, mb: 2, opacity: 0.9 }} />
                        <Typography variant="h4" sx={{ fontWeight: 800, mb: 1 }}>
                          <AnimatedCounter value={formatNumber(kpis.totalItems || 0)} />
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.8)' }}>
                          Total Items
                        </Typography>
                      </Box>
                    </Grid>
                    
                    <Grid item xs={12} sm={6} md={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <LocalShipping sx={{ fontSize: 48, mb: 2, opacity: 0.9 }} />
                        <Typography variant="h4" sx={{ fontWeight: 800, mb: 1 }}>
                          <AnimatedCounter value={procurementData.pendingCount || 0} />
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.8)' }}>
                          Pending Orders
                        </Typography>
                      </Box>
                    </Grid>
                    
                    <Grid item xs={12} sm={6} md={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <AttachMoney sx={{ fontSize: 48, mb: 2, opacity: 0.9 }} />
                        <Typography variant="h4" sx={{ fontWeight: 800, mb: 1 }}>
                          <AnimatedCounter value={88} suffix="%" />
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.8)' }}>
                          Budget Utilization
                        </Typography>
                      </Box>
                    </Grid>
                  </Grid>
                </Box>
              </AnimatedCard3D>
            </Grow>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
};

export default EnhancedDashboard;
