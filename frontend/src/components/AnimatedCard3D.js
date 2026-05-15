import React from 'react';
import { Box, Card, CardContent, Typography, useTheme } from '@mui/material';
import { keyframes } from '@mui/system';

// 3D Card Component with Advanced Animations
const AnimatedCard3D = ({ 
  children, 
  gradient = 'linear-gradient(135deg, #1f6feb 0%, #9333ea 100%)',
  delay = 0,
  className = '',
  ...props 
}) => {
  const theme = useTheme();

  const fadeInUp = keyframes`
    from {
      opacity: 0;
      transform: translateY(30px) rotateX(-10deg);
    }
    to {
      opacity: 1;
      transform: translateY(0) rotateX(0deg);
    }
  `;

  const float = keyframes`
    0%, 100% {
      transform: translateY(0px) rotateX(0deg);
    }
    50% {
      transform: translateY(-10px) rotateX(2deg);
    }
  `;

  const shine = keyframes`
    0% {
      left: -100%;
    }
    100% {
      left: 100%;
    }
  `;

  return (
    <Card
      className={className}
      {...props}
      sx={{
        background: gradient,
        color: 'white',
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 4,
        perspective: '1000px',
        transformStyle: 'preserve-3d',
        animation: `${fadeInUp} 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${delay}s both, ${float} 6s ease-in-out infinite`,
        boxShadow: theme.palette.mode === 'dark'
          ? '0 20px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.1)'
          : '0 20px 60px rgba(31,111,235,0.3), 0 0 0 1px rgba(255,255,255,0.2)',
        transition: 'all 0.6s cubic-bezier(0.23, 1, 0.32, 1)',
        
        '&::before': {
          content: '""',
          position: 'absolute',
          top: '-50%',
          left: '-50%',
          width: '200%',
          height: '200%',
          background: 'linear-gradient(135deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0) 100%)',
          transform: 'rotate(45deg)',
          animation: `${shine} 3s ease-in-out infinite`,
        },

        '&::after': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.2) 0%, transparent 60%)',
          opacity: 0,
          transition: 'opacity 0.4s ease',
        },

        '&:hover': {
          transform: 'translateY(-15px) rotateY(5deg) rotateX(5deg) scale(1.03)',
          boxShadow: theme.palette.mode === 'dark'
            ? '0 30px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.2)'
            : '0 30px 80px rgba(31,111,235,0.4), 0 0 0 1px rgba(255,255,255,0.3)',
          
          '&::after': {
            opacity: 1,
          },
        },

        '& .MuiCardContent-root': {
          position: 'relative',
          zIndex: 1,
        },
        ...props.sx,
      }}
    >
      {children}
    </Card>
  );
};

// Floating Icon Component
export const FloatingIcon = ({ icon: Icon, color = 'primary', size = 56 }) => {
  const float = keyframes`
    0%, 100% {
      transform: translateY(0) rotate(0deg);
    }
    50% {
      transform: translateY(-15px) rotate(5deg);
    }
  `;

  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: `linear-gradient(135deg, ${color} 0%, ${color}dd 100%)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: `0 10px 30px ${color}40`,
        animation: `${float} 4s ease-in-out infinite`,
        position: 'relative',
        
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: -3,
          borderRadius: '50%',
          background: `linear-gradient(135deg, ${color}80, transparent)`,
          filter: 'blur(10px)',
          opacity: 0.6,
          animation: `${float} 4s ease-in-out infinite reverse`,
        },
      }}
    >
      <Icon sx={{ fontSize: size * 0.5, color: 'white', position: 'relative', zIndex: 1 }} />
    </Box>
  );
};

// Animated Progress Bar with Glow
export const GlowProgressBar = ({ value, color = '#1f6feb', height = 8 }) => {
  const pulse = keyframes`
    0%, 100% {
      box-shadow: 0 0 10px ${color}80, 0 0 20px ${color}40;
    }
    50% {
      box-shadow: 0 0 20px ${color}, 0 0 40px ${color}80;
    }
  `;

  return (
    <Box
      sx={{
        width: '100%',
        height: height,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderRadius: height / 2,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <Box
        sx={{
          width: `${value}%`,
          height: '100%',
          background: `linear-gradient(90deg, ${color} 0%, ${color}cc 100%)`,
          borderRadius: height / 2,
          transition: 'width 1s cubic-bezier(0.4, 0, 0.2, 1)',
          animation: `${pulse} 2s ease-in-out infinite`,
          position: 'relative',
          
          '&::after': {
            content: '""',
            position: 'absolute',
            top: 0,
            right: 0,
            width: '50%',
            height: '100%',
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.3))',
          },
        }}
      />
    </Box>
  );
};

// Morphing Background Blob
export const MorphingBlob = ({ color = 'rgba(31, 111, 235, 0.2)', size = 300, top, left, right, bottom }) => {
  const morph = keyframes`
    0%, 100% {
      border-radius: 60% 40% 30% 70% / 60% 30% 70% 40%;
      transform: translate(0, 0) rotate(0deg);
    }
    25% {
      border-radius: 30% 60% 70% 40% / 50% 60% 30% 60%;
      transform: translate(20px, -20px) rotate(45deg);
    }
    50% {
      border-radius: 70% 30% 50% 50% / 30% 30% 70% 70%;
      transform: translate(-20px, 20px) rotate(90deg);
    }
    75% {
      border-radius: 40% 70% 60% 30% / 70% 50% 40% 60%;
      transform: translate(20px, 20px) rotate(135deg);
    }
  `;

  return (
    <Box
      sx={{
        position: 'absolute',
        width: size,
        height: size,
        background: color,
        filter: 'blur(60px)',
        animation: `${morph} 10s ease-in-out infinite`,
        top,
        left,
        right,
        bottom,
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
};

// Particle Effect Component
export const Particle = ({ index = 0, color = 'rgba(255, 255, 255, 0.5)' }) => {
  const float = keyframes`
    0%, 100% {
      transform: translate(0, 0) scale(1);
      opacity: 0.7;
    }
    25% {
      transform: translate(${Math.random() * 100 - 50}px, ${Math.random() * -100}px) scale(1.2);
      opacity: 0.9;
    }
    50% {
      transform: translate(${Math.random() * -100 + 50}px, ${Math.random() * -150}px) scale(0.8);
      opacity: 0.5;
    }
    75% {
      transform: translate(${Math.random() * 100 - 50}px, ${Math.random() * -100}px) scale(1.1);
      opacity: 0.8;
    }
  `;

  return (
    <Box
      sx={{
        position: 'absolute',
        width: Math.random() * 10 + 5,
        height: Math.random() * 10 + 5,
        borderRadius: '50%',
        background: color,
        top: `${Math.random() * 100}%`,
        left: `${Math.random() * 100}%`,
        animation: `${float} ${8 + Math.random() * 4}s infinite`,
        animationDelay: `${index * 0.3}s`,
        pointerEvents: 'none',
        filter: 'blur(1px)',
      }}
    />
  );
};

// Stats Counter with Animation
export const AnimatedCounter = ({ value, duration = 2000, suffix = '', prefix = '' }) => {
  const [count, setCount] = React.useState(0);

  React.useEffect(() => {
    let startTime = null;
    const startValue = 0;
    const endValue = parseFloat(value) || 0;

    const animate = (currentTime) => {
      if (!startTime) startTime = currentTime;
      const progress = Math.min((currentTime - startTime) / duration, 1);
      
      const easeOutQuart = 1 - Math.pow(1 - progress, 4);
      setCount(Math.floor(easeOutQuart * (endValue - startValue) + startValue));

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [value, duration]);

  return (
    <span>
      {prefix}
      {typeof value === 'string' && value.includes('.') 
        ? count.toFixed(1) 
        : count.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
};

// Glowing Button Component
export const GlowButton = ({ children, onClick, color = '#1f6feb', ...props }) => {
  const glow = keyframes`
    0%, 100% {
      box-shadow: 
        0 0 20px ${color}80,
        0 0 40px ${color}40,
        0 5px 15px rgba(0,0,0,0.3);
    }
    50% {
      box-shadow: 
        0 0 30px ${color},
        0 0 60px ${color}80,
        0 5px 20px rgba(0,0,0,0.4);
    }
  `;

  return (
    <Box
      component="button"
      onClick={onClick}
      {...props}
      sx={{
        padding: '12px 32px',
        fontSize: '16px',
        fontWeight: 600,
        color: 'white',
        background: `linear-gradient(135deg, ${color} 0%, ${color}cc 100%)`,
        border: 'none',
        borderRadius: '50px',
        cursor: 'pointer',
        animation: `${glow} 2s ease-in-out infinite`,
        transition: 'all 0.3s ease',
        position: 'relative',
        overflow: 'hidden',
        
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: '-100%',
          width: '100%',
          height: '100%',
          background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)',
          transition: 'left 0.5s ease',
        },
        
        '&:hover': {
          transform: 'translateY(-3px) scale(1.05)',
          
          '&::before': {
            left: '100%',
          },
        },
        
        '&:active': {
          transform: 'translateY(0) scale(0.98)',
        },
        ...props.sx,
      }}
    >
      {children}
    </Box>
  );
};

export default AnimatedCard3D;
