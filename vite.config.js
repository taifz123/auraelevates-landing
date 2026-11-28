import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { randomUUID } from 'node:crypto'
import { readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { handleFatSecret } from './server/fatsecret.js'

function jsonResponse(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(payload))
}

function isLoopbackRequest(req, requireOrigin = false) {
  const remoteAddress = (req.socket.remoteAddress || '').replace(/^::ffff:/, '')
  if (remoteAddress !== '127.0.0.1' && remoteAddress !== '::1') return false

  const host = req.headers.host
  if (!host) return false

  try {
    const parsedHost = new URL(`http://${host}`)
    const localHost = parsedHost.hostname === '127.0.0.1' || parsedHost.hostname === 'localhost' || parsedHost.hostname === '[::1]'
    if (!localHost) return false

    const origin = req.headers.origin
    if (!origin) return !requireOrigin
    const parsedOrigin = new URL(origin)
    return localHost
      && parsedOrigin.host === parsedHost.host
      && (parsedOrigin.hostname === '127.0.0.1' || parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '[::1]')
      && (parsedOrigin.protocol === 'http:' || parsedOrigin.protocol === 'https:')
  } catch {
    return false
  }
}

function readJsonBody(req, maxBytes = 8192) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let bytes = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      if (tooLarge) return
      bytes += chunk.length
      if (bytes > maxBytes) {
        tooLarge = true
        chunks.length = 0
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) {
        reject(new Error('request_too_large'))
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new Error('invalid_json'))
      }
    })
    req.on('error', () => reject(new Error('request_failed')))
  })
}

function hasControlCharacters(value) {
  return [...value].some((character) => {
    const code = character.charCodeAt(0)
    return code <= 0x1f || code === 0x7f
  })
}

async function writeCredentials(projectRoot, clientId, clientSecret) {
  const envPath = path.join(projectRoot, '.env')
  let current = ''
  try {
    current = await readFile(envPath, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  const credentialLine = /^\s*(?:export\s+)?(?:FATSECRET_CLIENT_ID|FATSECRET_CLIENT_SECRET|MACRO_LOG_FATSECRET_CLIENT_ID_B64|MACRO_LOG_FATSECRET_CLIENT_SECRET_B64)\s*=/
  const keptLines = current.split(/\r?\n/).filter((line) => !credentialLine.test(line))
  const retained = keptLines.join('\n').trimEnd()
  const newline = retained ? `${retained}\n` : ''
  const encodedClientId = Buffer.from(clientId, 'utf8').toString('base64url')
  const encodedClientSecret = Buffer.from(clientSecret, 'utf8').toString('base64url')
  const content = `${newline}MACRO_LOG_FATSECRET_CLIENT_ID_B64=${encodedClientId}\nMACRO_LOG_FATSECRET_CLIENT_SECRET_B64=${encodedClientSecret}\n`
  const tempPath = path.join(projectRoot, `.env.${randomUUID()}.tmp`)
  try {
    await writeFile(tempPath, content, { encoding: 'utf8', mode: 0o600, flag: 'wx' })
    await rename(tempPath, envPath)
  } catch (error) {
    await unlink(tempPath).catch(() => {})
    throw error
  }
}

function localCredentialsDevApi(env, projectRoot) {
  return {
    name: 'local-fatsecret-credentials',
    configureServer(server) {
      server.middlewares.use('/api/local-credentials', (req, res) => {
        if (!isLoopbackRequest(req, req.method === 'POST')) {
          jsonResponse(res, 403, { error: { code: 'local_only', message: 'Credential setup is available only from this computer.' } })
          return
        }
        if (req.method === 'GET') {
          jsonResponse(res, 200, { available: true, configured: Boolean(env.FATSECRET_CLIENT_ID && env.FATSECRET_CLIENT_SECRET) })
          return
        }
        if (req.method !== 'POST') {
          res.setHeader('Allow', 'GET, POST')
          jsonResponse(res, 405, { error: { code: 'method_not_allowed', message: 'Use GET or POST.' } })
          return
        }

        void readJsonBody(req).then(async (body) => {
          const clientId = typeof body?.clientId === 'string' ? body.clientId.trim() : ''
          const clientSecret = typeof body?.clientSecret === 'string' ? body.clientSecret.trim() : ''
          if (!clientId || !clientSecret || clientId.length > 2048 || clientSecret.length > 2048 || hasControlCharacters(clientId + clientSecret)) {
            jsonResponse(res, 400, { error: { code: 'invalid_credentials', message: 'Enter a valid client ID and client secret.' } })
            return
          }
          await writeCredentials(projectRoot, clientId, clientSecret)
          env.FATSECRET_CLIENT_ID = clientId
          env.FATSECRET_CLIENT_SECRET = clientSecret
          jsonResponse(res, 200, { saved: true })
        }).catch((error) => {
          if (res.writableEnded || res.destroyed) return
          if (error.message === 'request_too_large') {
            jsonResponse(res, 413, { error: { code: 'request_too_large', message: 'The request is too large.' } })
            return
          }
          if (error.message === 'invalid_json') {
            jsonResponse(res, 400, { error: { code: 'invalid_json', message: 'The request body must be valid JSON.' } })
            return
          }
          jsonResponse(res, 500, { error: { code: 'save_failed', message: 'Could not save credentials locally. Check the project folder permissions.' } })
        })
      })
    },
  }
}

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
  const projectRoot = process.cwd()
  const inCodespaces = process.env.CODESPACES === 'true'
  const serverEnv = loadEnv(mode, projectRoot, '')
  if (!serverEnv.FATSECRET_CLIENT_ID && serverEnv.MACRO_LOG_FATSECRET_CLIENT_ID_B64) {
    serverEnv.FATSECRET_CLIENT_ID = Buffer.from(serverEnv.MACRO_LOG_FATSECRET_CLIENT_ID_B64, 'base64url').toString('utf8')
  }
  if (!serverEnv.FATSECRET_CLIENT_SECRET && serverEnv.MACRO_LOG_FATSECRET_CLIENT_SECRET_B64) {
    serverEnv.FATSECRET_CLIENT_SECRET = Buffer.from(serverEnv.MACRO_LOG_FATSECRET_CLIENT_SECRET_B64, 'base64url').toString('utf8')
  }
  const plugins = [react(), fatSecretDevApi(serverEnv)]
  if (!inCodespaces) plugins.push(localCredentialsDevApi(serverEnv, projectRoot))

  return {
    plugins,
    base: './',
    server: {
      host: inCodespaces ? '0.0.0.0' : '127.0.0.1',
    },
  }
})
