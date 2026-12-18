/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', '"Be Vietnam Pro"', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        ink: '#123B5D',
        navy: {
          DEFAULT: '#123B5D',
          50: '#edf4f8',
          100: '#dbe8f0',
          300: '#7fa5bd',
          500: '#205D80',
          700: '#17496B',
          800: '#123B5D',
          900: '#0B253A',
        },
        jade: {
          50: '#E8F2F2',
          100: '#CDE7E5',
          400: '#55A9A0',
          500: '#0F766E',
          600: '#0B6A64',
          700: '#0B625D',
          800: '#084C49',
        },
        paper: '#F3F6F9',
        surface: '#ffffff',
        success: '#16805c',
        warning: '#b7791f',
        info: '#2563a6',
        'surface-subtle': '#f7f9fc',
      },
      borderRadius: {
        control: '6px',
        panel: '8px',
      },
      boxShadow: {
        panel: '0 1px 2px rgba(5, 18, 36, 0.04), 0 6px 18px rgba(5, 18, 36, 0.05)',
        menu: '0 12px 32px rgba(5, 18, 36, 0.14)',
        focus: '0 0 0 3px rgba(20, 144, 156, 0.16)',
      },
    },
  },
  plugins: [],
};
