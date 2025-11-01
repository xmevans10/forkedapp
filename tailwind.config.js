/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all of your component files.
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Background colors
        'background-light': '#F9F5EC',
        'background-dark': '#1A1A1A',
        
        // Text colors
        'text-light': '#333333',
        'text-dark': '#F9F8F6',
        
        // Accent colors
        'accent-primary': '#004D0A',
        'accent-secondary': '#008F13',
        
        // Border colors
        'border-light': '#E5E4E2',
        'border-dark': '#2A2A2A',
        
        // Status colors
        'error': '#D97979',
        'success': '#004D0A',
      },
      fontFamily: {
        'dm-sans': ['DM Sans', 'sans-serif'],
      },
      fontSize: {
        'xs': '12px',
        'sm': '14px',
        'base': '16px',
        'lg': '18px',
        'xl': '24px',
        'xxl': '32px',
      },
      borderRadius: {
        'card': '8px',
        'button': '24px',
      },
    },
  },
  plugins: [],
}

