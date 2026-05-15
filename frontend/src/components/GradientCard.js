import { Card, CardContent } from '@mui/material';
import { styled } from '@mui/material/styles';

const GradientCard = styled(Card)(({ theme, gradient = 'primary' }) => {
  const gradients = {
    primary: 'linear-gradient(135deg, rgba(31,111,235,0.1) 0%, rgba(147,51,234,0.1) 100%)',
    success: 'linear-gradient(135deg, rgba(16,185,129,0.1) 0%, rgba(20,184,166,0.1) 100%)',
    error: 'linear-gradient(135deg, rgba(239,68,68,0.1) 0%, rgba(220,38,38,0.1) 100%)',
    warning: 'linear-gradient(135deg, rgba(245,158,11,0.1) 0%, rgba(234,179,8,0.1) 100%)',
    info: 'linear-gradient(135deg, rgba(59,130,246,0.1) 0%, rgba(6,182,212,0.1) 100%)',
    purple: 'linear-gradient(135deg, rgba(147,51,234,0.1) 0%, rgba(192,38,211,0.1) 100%)',
    ocean: 'linear-gradient(135deg, rgba(14,165,233,0.1) 0%, rgba(99,102,241,0.1) 100%)',
    sunset: 'linear-gradient(135deg, rgba(249,115,22,0.1) 0%, rgba(236,72,153,0.1) 100%)',
  };

  const borders = {
    primary: '1px solid rgba(31,111,235,0.2)',
    success: '1px solid rgba(16,185,129,0.2)',
    error: '1px solid rgba(239,68,68,0.2)',
    warning: '1px solid rgba(245,158,11,0.2)',
    info: '1px solid rgba(59,130,246,0.2)',
    purple: '1px solid rgba(147,51,234,0.2)',
    ocean: '1px solid rgba(14,165,233,0.2)',
    sunset: '1px solid rgba(249,115,22,0.2)',
  };

  return {
    background: gradients[gradient] || gradients.primary,
    border: borders[gradient] || borders.primary,
    borderRadius: 18,
    backdropFilter: 'blur(10px)',
    boxShadow: theme.palette.mode === 'light'
      ? '0 10px 25px rgba(15,23,42,0.08)'
      : '0 10px 25px rgba(0,0,0,0.3)',
    transition: 'all 0.3s ease',
    position: 'relative',
    overflow: 'hidden',
    '&::before': {
      content: '""',
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'linear-gradient(135deg, rgba(255,255,255,0.1) 0%, transparent 50%)',
      opacity: 0,
      transition: 'opacity 0.3s ease',
    },
    '&:hover': {
      transform: 'translateY(-4px)',
      boxShadow: theme.palette.mode === 'light'
        ? '0 20px 40px rgba(15,23,42,0.15)'
        : '0 20px 40px rgba(0,0,0,0.5)',
      '&::before': {
        opacity: 1,
      },
    },
  };
});

export const GradientCardContent = styled(CardContent)({
  position: 'relative',
  zIndex: 1,
});

export default GradientCard;
