import React from 'react';
import { Box, CircularProgress, Typography, keyframes } from '@mui/material';
import { styled } from '@mui/material/styles';

// Pulse animation for the outer circle
const pulse = keyframes`
  0% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(99, 102, 241, 0.7);
  }
  
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 20px rgba(99, 102, 241, 0);
  }
  
  100% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(99, 102, 241, 0);
  }
`;

// Fade in animation
const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

const LoaderContainer = styled(Box)(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: 'center',
  minHeight: '60vh',
  gap: theme.spacing(3),
  animation: `${fadeIn} 0.3s ease-in-out`,
}));

const PulseBox = styled(Box)(({ theme }) => ({
  position: 'relative',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  width: 100,
  height: 100,
  borderRadius: '50%',
  animation: `${pulse} 2s infinite`,
  background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
}));

const LoadingSpinner = ({ message = 'Loading...', size = 'medium' }) => {
  const sizeMap = {
    small: { container: 60, spinner: 30 },
    medium: { container: 100, spinner: 50 },
    large: { container: 140, spinner: 70 },
  };

  const dimensions = sizeMap[size] || sizeMap.medium;

  return (
    <LoaderContainer>
      <PulseBox
        sx={{
          width: dimensions.container,
          height: dimensions.container,
        }}
      >
        <CircularProgress
          size={dimensions.spinner}
          thickness={4}
          sx={{
            color: 'white',
            '& .MuiCircularProgress-circle': {
              strokeLinecap: 'round',
            },
          }}
        />
      </PulseBox>
      {message && (
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{
            fontWeight: 500,
            letterSpacing: '0.5px',
          }}
        >
          {message}
        </Typography>
      )}
    </LoaderContainer>
  );
};

export default LoadingSpinner;
