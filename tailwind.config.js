/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        ink: '#051224',
        navy: {
          DEFAULT: '#0a2540',
          50: '#eef4fa',
          100: '#d8e4f0',
          300: '#7a9cc4',
          500: '#164a7b',
          700: '#10345c',
          800: '#0a2540',
          900: '#051224',
        },
        jade: {
          50: '#e7f6f7',
          100: '#c9eaea',
          400: '#3aa6b2',
          500: '#14909c',
          600: '#0e7480',
          700: '#0a5e68',
          800: '#084a52',
        },
        paper: '#f5f8fa',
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
