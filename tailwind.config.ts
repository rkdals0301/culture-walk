import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class', // or 'media' or 'class'
  content: ['./src/app/**/*.{js,ts,jsx,tsx,mdx}', './src/components/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    // Posters have square corners. Only true circles keep a radius.
    borderRadius: {
      none: '0',
      sm: '0',
      DEFAULT: '0',
      md: '0',
      lg: '0',
      xl: '0',
      '2xl': '0',
      '3xl': '0',
      full: '9999px',
    },
    // The wall is flat: panels are separated by ink lines, not by shadows.
    boxShadow: {
      '2xs': '0 0 #0000',
      xs: '0 0 #0000',
      sm: '0 0 #0000',
      DEFAULT: '0 0 #0000',
      md: '0 0 #0000',
      lg: '0 0 #0000',
      xl: '0 0 #0000',
      '2xl': '0 0 #0000',
      none: 'none',
    },
    extend: {
      fontFamily: {
        body: [
          '"Wanted Sans Variable"',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          '"Apple SD Gothic Neo"',
          '"Noto Sans KR"',
          '"Malgun Gothic"',
          'sans-serif',
        ],
        poster: [
          '"Gasoek One"',
          '"Wanted Sans Variable"',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          '"Apple SD Gothic Neo"',
          '"Noto Sans KR"',
          '"Malgun Gothic"',
          'sans-serif',
        ],
      },
      width: {
        192: '48rem', // 768px
      },
      height: {
        160: '40rem', // 640px
        175: '43.75rem', // 700px
      },
      spacing: {
        '4.5': '1.125rem',
      },
    },
  },
  variants: {
    extend: {},
  },
  plugins: [],
} satisfies Config;
