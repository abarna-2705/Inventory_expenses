import { Button } from '@mui/material';
import { styled } from '@mui/material/styles';

const GradientButton = styled(Button)(({ theme, gradient = 'primary' }) => {
  const gradients = {
    primary: 'linear-gradient(135deg, #1f6feb 0%, #9333ea 100%)',
    success: 'linear-gradient(135deg, #10b981 0%, #14b8a6 100%)',
    error: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
    warning: 'linear-gradient(135deg, #f59e0b 0%, #eab308 100%)',
    info: 'linear-gradient(135deg, #3b82f6 0%, #06b6d4 100%)',
    purple: 'linear-gradient(135deg, #9333ea 0%, #c026d3 100%)',
    ocean: 'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
    sunset: 'linear-gradient(135deg, #f97316 0%, #ec4899 100%)',
  };

  return {
    background: gradients[gradient] || gradients.primary,
    backgroundSize: '200% 200%',
    color: 'white',
    fontWeight: 700,
    letterSpacing: '0.5px',
    padding: '10px 24px',
    borderRadius: 14,
    boxShadow: theme.palette.mode === 'light'
      ? '0 8px 20px rgba(31,111,235,0.35)'
      : '0 8px 20px rgba(76,141,255,0.4)',
    transition: 'all 0.3s ease',
    border: 'none',
    textTransform: 'none',
    '&:hover': {
      background: gradients[gradient] || gradients.primary,
      backgroundPosition: 'right center',
      transform: 'translateY(-2px)',
      boxShadow: theme.palette.mode === 'light'
        ? '0 12px 30px rgba(31,111,235,0.45)'
        : '0 12px 30px rgba(76,141,255,0.5)',
    },
    '&:active': {
      transform: 'translateY(0)',
    },
    '&:disabled': {
      background: theme.palette.action.disabledBackground,
      color: theme.palette.action.disabled,
    },
  };
});

export default GradientButton;
