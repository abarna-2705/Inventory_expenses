import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { createTheme, ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

const ThemeContext = createContext();

export const useThemeMode = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeMode must be used within ThemeProvider');
  }
  return context;
};

export const ThemeProvider = ({ children }) => {
  const [mode, setMode] = useState('light');
  const ultraCompactQuery = '@media (max-width:399.95px)';

  useEffect(() => {
    const savedMode = localStorage.getItem('theme-mode');
    if (savedMode === 'dark' || savedMode === 'light') {
      setMode(savedMode);
    }
  }, []);

  const toggleTheme = () => {
    setMode((prevMode) => {
      const newMode = prevMode === 'light' ? 'dark' : 'light';
      localStorage.setItem('theme-mode', newMode);
      return newMode;
    });
  };

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: mode === 'light' ? '#2563EB' : '#60a5fa',
            light: mode === 'light' ? '#60a5fa' : '#93c5fd',
            dark: mode === 'light' ? '#1D4ED8' : '#2563EB',
            contrastText: '#ffffff',
          },
          secondary: {
            main: mode === 'light' ? '#ec4899' : '#f472b6',
            light: mode === 'light' ? '#f472b6' : '#f9a8d4',
            dark: mode === 'light' ? '#db2777' : '#ec4899',
            contrastText: '#ffffff',
          },
          tertiary: {
            main: mode === 'light' ? '#14b8a6' : '#2dd4bf',
            light: mode === 'light' ? '#2dd4bf' : '#5eead4',
            dark: mode === 'light' ? '#0d9488' : '#14b8a6',
            contrastText: '#ffffff',
          },
          success: {
            main: mode === 'light' ? '#10b981' : '#34d399',
            light: mode === 'light' ? '#34d399' : '#6ee7b7',
            dark: mode === 'light' ? '#059669' : '#10b981',
            contrastText: '#ffffff',
          },
          warning: {
            main: mode === 'light' ? '#F59E0B' : '#fbbf24',
            light: mode === 'light' ? '#fbbf24' : '#FCD34D',
            dark: mode === 'light' ? '#D97706' : '#F59E0B',
            contrastText: '#ffffff',
          },
          error: {
            main: mode === 'light' ? '#ef4444' : '#f87171',
            light: mode === 'light' ? '#f87171' : '#fca5a5',
            dark: mode === 'light' ? '#dc2626' : '#ef4444',
            contrastText: '#ffffff',
          },
          info: {
            main: mode === 'light' ? '#3b82f6' : '#60a5fa',
            light: mode === 'light' ? '#60a5fa' : '#93c5fd',
            dark: mode === 'light' ? '#2563eb' : '#3b82f6',
            contrastText: '#ffffff',
          },
          background: {
            default: mode === 'light' ? '#f8fafc' : '#0f172a',
            paper: mode === 'light' ? '#ffffff' : '#1e293b',
          },
          text: {
            primary: mode === 'light' ? '#0f172a' : '#f1f5f9',
            secondary: mode === 'light' ? '#475569' : '#94a3b8',
          },
          divider: mode === 'light' ? 'rgba(15,23,42,0.12)' : 'rgba(241,245,249,0.12)',
        },
        shape: {
          borderRadius: 4,
        },
        typography: {
          fontFamily: '"IBM Plex Sans Condensed", "IBM Plex Sans", "Plus Jakarta Sans", "Inter", "Roboto", "Helvetica", "Arial", sans-serif',
          h1: {
            fontWeight: 700,
            letterSpacing: '-0.01em',
          },
          h2: {
            fontWeight: 700,
            letterSpacing: '-0.01em',
          },
          h3: {
            fontWeight: 600,
            letterSpacing: '0em',
          },
          h4: {
            fontWeight: 600,
            letterSpacing: '0em',
          },
          h5: {
            fontWeight: 600,
          },
          h6: {
            fontWeight: 600,
          },
          subtitle1: {
            fontWeight: 500,
          },
          subtitle2: {
            fontWeight: 500,
          },
          button: {
            fontWeight: 600,
            textTransform: 'none',
            letterSpacing: 0.3,
          },
          body1: {
            lineHeight: 1.6,
            fontFamily: '"IBM Plex Sans", sans-serif',
          },
          body2: {
            lineHeight: 1.6,
            fontFamily: '"IBM Plex Sans", sans-serif',
          },
        },
        shadows: [
          'none',
          mode === 'light'
            ? '0 1px 2px 0 rgb(15 23 42 / 0.05)'
            : '0 1px 2px 0 rgb(0 0 0 / 0.5)',
          mode === 'light'
            ? '0 4px 6px -1px rgb(15 23 42 / 0.1), 0 2px 4px -2px rgb(15 23 42 / 0.1)'
            : '0 4px 6px -1px rgb(0 0 0 / 0.4), 0 2px 4px -2px rgb(0 0 0 / 0.4)',
          mode === 'light'
            ? '0 10px 15px -3px rgb(15 23 42 / 0.1), 0 4px 6px -4px rgb(15 23 42 / 0.1)'
            : '0 10px 15px -3px rgb(0 0 0 / 0.4), 0 4px 6px -4px rgb(0 0 0 / 0.4)',
          mode === 'light'
            ? '0 20px 25px -5px rgb(15 23 42 / 0.1), 0 8px 10px -6px rgb(15 23 42 / 0.1)'
            : '0 20px 25px -5px rgb(0 0 0 / 0.4), 0 8px 10px -6px rgb(0 0 0 / 0.4)',
          ...Array(20).fill(
            mode === 'light'
              ? '0 25px 50px -12px rgb(15 23 42 / 0.25)'
              : '0 25px 50px -12px rgb(0 0 0 / 0.5)'
          ),
        ],
        components: {
          MuiCssBaseline: {
            styleOverrides: {
              html: {
                WebkitTextSizeAdjust: '100%',
                textSizeAdjust: '100%',
              },
              body: {
                backgroundColor: mode === 'light' ? '#F2F6FA' : '#0f172a',
                minHeight: '100vh',
                transition: 'background-color 0.3s ease',
                [ultraCompactQuery]: {
                  fontSize: '14px',
                },
              },
            },
          },
          MuiTypography: {
            styleOverrides: {
              root: {
                [ultraCompactQuery]: {
                  lineHeight: 1.35,
                },
              },
            },
          },
          MuiAppBar: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
                boxShadow: 'none',
              },
            },
          },
          MuiDrawer: {
            styleOverrides: {
              paper: {
                backgroundImage: 'none',
                backgroundColor: mode === 'light' ? '#FFFFFF' : '#1e293b',
                color: mode === 'light' ? '#2A3547' : '#d6d3d1',
                borderRight: mode === 'light' ? '1px solid #EAEFF4' : '1px solid rgba(250,250,249,0.1)',
              },
            },
          },
          MuiPaper: {
            styleOverrides: {
              root: {
                borderRadius: 16,
                backgroundImage: 'none',
              },
            },
          },
          MuiCard: {
            styleOverrides: {
              root: {
                borderRadius: 16,
                boxShadow: mode === 'light' ? '0px 4px 18px 0px rgba(47, 43, 61, 0.05)' : 'none',
                backgroundImage: 'none',
              },
            },
          },
          MuiButton: {
            styleOverrides: {
              root: {
                textTransform: 'none',
                borderRadius: 14,
                fontWeight: 600,
                letterSpacing: 0.5,
                padding: '10px 20px',
                transition: 'all 0.2s ease',
                '&:hover': {
                  transform: 'translateY(-2px)',
                  boxShadow:
                    mode === 'light'
                      ? '0 8px 16px rgba(15,23,42,0.15)'
                      : '0 8px 16px rgba(0,0,0,0.4)',
                },
                [ultraCompactQuery]: {
                  minHeight: 36,
                  padding: '8px 12px',
                  fontSize: '0.78rem',
                  borderRadius: 10,
                },
              },
              contained: {
                boxShadow:
                  mode === 'light'
                    ? '0 4px 12px rgba(31,111,235,0.25)'
                    : '0 4px 12px rgba(76,141,255,0.35)',
              },
            },
          },
          MuiChip: {
            styleOverrides: {
              root: {
                borderRadius: 10,
                fontWeight: 600,
                transition: 'all 0.2s ease',
              },
            },
          },
          MuiTableHead: {
            styleOverrides: {
              root: {
                '& .MuiTableCell-root': {
                  fontWeight: 700,
                  color: mode === 'light' ? '#0f172a' : '#f1f5f9',
                  backgroundColor: mode === 'light' ? '#f8fafc' : '#1e293b',
                  borderBottom:
                    mode === 'light'
                      ? '2px solid rgba(31,111,235,0.2)'
                      : '2px solid rgba(76,141,255,0.3)',
                },
              },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              root: {
                borderBottom:
                  mode === 'light'
                    ? '1px solid rgba(15,23,42,0.08)'
                    : '1px solid rgba(241,245,249,0.08)',
                [ultraCompactQuery]: {
                  padding: '8px 6px',
                  fontSize: '0.75rem',
                },
              },
            },
          },
          MuiTextField: {
            styleOverrides: {
              root: {
                '& .MuiOutlinedInput-root': {
                  borderRadius: 4,
                  transition: 'all 0.1s ease-in-out',
                  backgroundColor: mode === 'light' ? '#F5F9FF' : '#1e293b',
                  '& fieldset': {
                    borderColor: mode === 'light' ? '#D1E3FF' : 'rgba(255, 255, 255, 0.1)',
                    borderWidth: '1.5px',
                  },
                  '&:hover': {
                    backgroundColor: mode === 'light' ? '#EBF4FF' : '#243049',
                    '& fieldset': {
                      borderColor: mode === 'light' ? '#2563EB' : '#4c8dff',
                    },
                  },
                  '&.Mui-focused': {
                    backgroundColor: mode === 'light' ? '#ffffff' : '#1e293b',
                    '& fieldset': {
                      borderColor: mode === 'light' ? '#2563EB' : '#4c8dff',
                      borderWidth: '2px',
                    },
                    boxShadow: mode === 'light' 
                      ? '0 0 0 4px rgba(37, 99, 235, 0.12)' 
                      : '0 0 0 4px rgba(76, 141, 255, 0.15)',
                  },
                  '& .MuiInputBase-input': {
                    padding: '10px 14px',
                    fontWeight: 500,
                  },
                  [ultraCompactQuery]: {
                    borderRadius: 10,
                    '& .MuiInputBase-input': {
                      padding: '8px 10px',
                      fontSize: '0.82rem',
                    },
                  },
                },
              },
            },
          },
          MuiLinearProgress: {
            styleOverrides: {
              root: {
                borderRadius: 8,
                height: 8,
              },
            },
          },
          MuiAlert: {
            styleOverrides: {
              root: {
                borderRadius: 12,
              },
            },
          },
        },
      }),
    [mode]
  );

  return (
    <ThemeContext.Provider value={{ mode, toggleTheme }}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ThemeContext.Provider>
  );
};
