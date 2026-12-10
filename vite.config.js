import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' – build funguje i v podsložce (GitHub Pages /omo1-polep-prototyp/)
export default defineConfig({ plugins: [react()], base: './' });
