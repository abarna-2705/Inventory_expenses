/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./src/**/*.{js,jsx,ts,tsx}",
    ],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Outfit', 'sans-serif'],
            },
            colors: {
                navy: '#1a3654',
                'cyan-accent': '#4ECDC4',
                'orange-accent': '#FF8C42',
                'brand': {
                    DEFAULT: '#0085db',
                    light: '#00a3ff',
                    pale: '#f0faff',
                    cyan: '#4fc3f7',
                },
                'page': '#f0f3ff',
                'card-text': '#1a1f36',
                'muted': '#8c9ab0',
                spike: {
                    bg: '#F2F6FA',
                    primary: '#5D87FF',
                    'primary-light': '#ECF2FF',
                    'text-dark': '#2A3547',
                    'text-muted': '#5A6A85',
                    'text-light': '#7C8FAC',
                    card: '#FFFFFF',
                    success: '#13DEB9',
                    warning: '#FFAE1F',
                    danger: '#FA896B',
                },
                vault: {
                    primary: 'rgb(var(--vault-primary) / <alpha-value>)',
                    dark: {
                        bg: '#0F1115',
                        card: '#1A1C22',
                    },
                    gray: {
                        dark: '#27272A',
                        mid: '#52525C',
                        light: '#E4E4E7',
                        soft: '#F4F4F3'
                    }
                }
            },
            borderRadius: {
                'v-sm': '12px',
                'v-md': '16px',
                'v-lg': '24px',
                'spike': '16px',
                'card': '18px',
            },
            boxShadow: {
                'card': '0 2px 12px rgba(93,135,255,0.12), 0 1px 3px rgba(93,135,255,0.08)',
                'card-hover': '0 6px 24px rgba(93,135,255,0.2)',
                'spike': '0px 4px 18px 0px rgba(47, 43, 61, 0.05)',
                'spike-soft': '0px 2px 8px 0px rgba(47, 43, 61, 0.02)',
            }
        },
    },
    plugins: [],
}
