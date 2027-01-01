import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative paths, because GitHub Pages serves the app from a subfolder.
export default defineConfig({ base: './', plugins: [react()] })
