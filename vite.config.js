import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { handleFatSecret } from './server/fatsecret.js'

function fatSecretDevApi(env) {
  return {
    name: 'fatsecret-local-api',
    configureServer(server) {
      server.middlewares.use('/api/fatsecret', (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'POST') return next()
        void handleFatSecret(req, res, env)
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const serverEnv = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), fatSecretDevApi(serverEnv)],
    base: './',
    server: {
      host: '127.0.0.1',
    },
  }
})
