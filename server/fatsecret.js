import { timingSafeEqual } from 'node:crypto'

const TOKEN_URL = 'https://oauth.fatsecret.com/connect/token'
const API_BASE = 'https://platform.fatsecret.com/rest'
const MAX_BODY_BYTES = 64 * 1024
const MAX_FOOD_IDS = 30
const tokenCache = new Map()

class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(payload))
}

function isHosted(env) {
  return env.VERCEL === '1' || Boolean(env.VERCEL_ENV)
}

function passwordRequired(env) {
  return isHosted(env) || Boolean(env.APP_PASSWORD)
}

function providedPassword(req) {
  const value = req.headers?.['x-app-password'] ?? req.headers?.['X-App-Password']
  return Array.isArray(value) ? value[0] : String(value ?? '')
}

function passwordsMatch(actual, expected) {
  if (!actual || !expected) return false
  const actualBytes = Buffer.from(actual)
  const expectedBytes = Buffer.from(expected)
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes)
}

function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body)
  if (typeof req.body === 'string') {
    try {
      return Promise.resolve(JSON.parse(req.body))
    } catch {
      return Promise.reject(new ApiError(400, 'invalid_json', 'Send a valid JSON request.'))
    }
  }

  return new Promise((resolve, reject) => {
    const chunks = []
    let bytes = 0
    req.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > MAX_BODY_BYTES) {
        reject(new ApiError(413, 'request_too_large', 'The request is too large.'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (chunks.length === 0) return resolve({})
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new ApiError(400, 'invalid_json', 'Send a valid JSON request.'))
      }
    })
    req.on('error', () => reject(new ApiError(400, 'invalid_request', 'Could not read the request.')))
  })
}

function readCollection(value) {
  if (Array.isArray(value)) return value
  return value ? [value] : []
}

function apiCredentials(env) {
  const clientId = String(env.FATSECRET_CLIENT_ID ?? '').trim()
  const clientSecret = String(env.FATSECRET_CLIENT_SECRET ?? '').trim()
  if (!clientId || !clientSecret) {
    throw new ApiError(503, 'fatsecret_not_configured', 'Add FATSECRET_CLIENT_ID and FATSECRET_CLIENT_SECRET to the server environment.')
  }
  return { clientId, clientSecret }
}

function describeProviderError(data, status, scope) {
  const providerError = data?.error
  const code = String(providerError?.code ?? data?.error_code ?? '')
  const message = String(providerError?.message ?? data?.error_description ?? providerError ?? '')
  const combined = `${code} ${message}`

  if (scope === 'nlp' && (/scope|permission|not enabled|not entitled|invalid_scope/i.test(combined) || code === '14')) {
    return new ApiError(403, 'nlp_not_enabled', 'FatSecret natural-language meal parsing is not enabled for this API account. Use food search instead.')
  }

  if (code === '21' || /invalid ip address/i.test(combined)) {
    return new ApiError(502, 'fatsecret_ip_not_allowed', 'FatSecret rejected this server IP address. Add the deployment egress IP to the FatSecret application allow-list, or use the private Codespaces runtime.')
  }

  if (code === '13' || /invalid token|invalid consumer|client credential|allow.?list|proxy/i.test(combined)) {
    return new ApiError(502, 'fatsecret_auth_error', 'FatSecret rejected the server credentials or server IP. Check the client credentials and FatSecret proxy/IP allow-list.')
  }

  if (code === '14' || /missing scope|invalid_scope|permission|not entitled/i.test(combined)) {
    return new ApiError(403, 'fatsecret_scope_error', `The FatSecret account does not have the required ${scope} API scope.`)
  }

  if (status === 401 || status === 403) {
    return new ApiError(502, 'fatsecret_auth_error', 'FatSecret rejected the server credentials or the server IP is not allow-listed.')
  }

  return new ApiError(502, 'fatsecret_api_error', 'FatSecret could not complete that request. Check the API account and try again.')
}

async function getAccessToken(scope, env) {
  const cached = tokenCache.get(scope)
  if (cached && cached.expiresAt > Date.now()) return cached.token

  const { clientId, clientSecret } = apiCredentials(env)
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope }),
    cache: 'no-store',
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.access_token) {
    throw describeProviderError(data, response.status, scope)
  }

  const lifetime = Math.max(60, Number(data.expires_in) || 3600)
  tokenCache.set(scope, {
    token: data.access_token,
    expiresAt: Date.now() + Math.max(30, lifetime - 60) * 1000,
  })
  return data.access_token
}

async function callMethodApi(scope, method, params, env) {
  const token = await getAccessToken(scope, env)
  const form = new URLSearchParams({ method, format: 'json', ...params })
  const response = await fetch(`${API_BASE}/server.api`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: form,
    cache: 'no-store',
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.error) throw describeProviderError(data, response.status, scope)
  return data
}

async function callNlpApi(userInput, env) {
  const token = await getAccessToken('nlp', env)
  const response = await fetch(`${API_BASE}/natural-language-processing/v1`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ user_input: userInput }),
    cache: 'no-store',
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.error) throw describeProviderError(data, response.status, 'nlp')
  return data
}

function normalizeServing(serving) {
  return {
    servingId: String(serving.serving_id ?? ''),
    description: String(serving.serving_description ?? 'Serving'),
    calories: Number(serving.calories) || 0,
    carbohydrate: Number(serving.carbohydrate) || 0,
    protein: Number(serving.protein) || 0,
    fat: Number(serving.fat) || 0,
    metricAmount: Number(serving.metric_serving_amount) || 0,
    metricUnit: String(serving.metric_serving_unit ?? ''),
    default: String(serving.is_default ?? '') === '1',
  }
}

async function getFoodDetail(foodId, env) {
  const data = await callMethodApi('basic', 'food.get', { food_id: foodId }, env)
  const food = data.food
  if (!food) throw new ApiError(502, 'food_not_found', 'FatSecret did not return that food.')
  return {
    foodId: String(food.food_id ?? foodId),
    name: String(food.food_name ?? 'Food'),
    brandName: String(food.brand_name ?? ''),
    foodType: String(food.food_type ?? ''),
    foodUrl: String(food.food_url ?? ''),
    servings: readCollection(food.servings?.serving).map(normalizeServing).filter((serving) => serving.servingId),
  }
}

function normalizeParsedItem(record) {
  const suggested = record.suggested_serving ?? {}
  const eaten = record.eaten ?? {}
  const nutrients = eaten.total_nutritional_content ?? {}
  const foodId = String(record.food_id ?? '')
  const servingId = String(suggested.serving_id ?? '')
  const quantity = Number(suggested.number_of_units ?? eaten.units ?? 1)
  if (!foodId || !servingId || !Number.isFinite(quantity) || quantity <= 0) return null

  return {
    foodId,
    servingId,
    name: String(record.food_entry_name ?? eaten.food_name_singular ?? 'Food'),
    servingDescription: String(suggested.custom_serving_description ?? suggested.serving_description ?? eaten.singular_description ?? 'Serving'),
    quantity,
    calories: Number(nutrients.calories) || 0,
    carbohydrate: Number(nutrients.carbohydrate) || 0,
    protein: Number(nutrients.protein) || 0,
    fat: Number(nutrients.fat) || 0,
  }
}

async function handleAction(action, body, env) {
  if (action === 'search') {
    const searchExpression = String(body.searchExpression ?? '').trim().slice(0, 100)
    if (searchExpression.length < 2) throw new ApiError(400, 'query_too_short', 'Enter at least two characters to search.')
    const data = await callMethodApi('basic', 'foods.search', {
      search_expression: searchExpression,
      max_results: '10',
    }, env)
    const foods = readCollection(data.foods?.food).map((food) => ({
      foodId: String(food.food_id ?? ''),
      name: String(food.food_name ?? 'Food'),
      brandName: String(food.brand_name ?? ''),
      foodType: String(food.food_type ?? ''),
      foodUrl: String(food.food_url ?? ''),
      summary: String(food.food_description ?? ''),
    })).filter((food) => food.foodId)
    return { foods }
  }

  if (action === 'details') {
    const foodIds = [...new Set(readCollection(body.foodIds).map((id) => String(id).trim()).filter((id) => /^\d+$/.test(id)))].slice(0, MAX_FOOD_IDS)
    if (foodIds.length === 0) throw new ApiError(400, 'food_ids_required', 'Choose at least one valid food.')
    const details = []
    for (let index = 0; index < foodIds.length; index += 5) {
      const batch = await Promise.all(foodIds.slice(index, index + 5).map(async (foodId) => {
        try {
          return await getFoodDetail(foodId, env)
        } catch (error) {
          return { foodId, error: error.message || 'Could not load this food.' }
        }
      }))
      details.push(...batch)
    }
    return { foods: details }
  }

  if (action === 'parse') {
    const userInput = String(body.userInput ?? '').trim()
    if (!userInput || userInput.length > 1000) {
      throw new ApiError(400, 'meal_text_invalid', 'Describe a meal in 1 to 1000 characters.')
    }
    const data = await callNlpApi(userInput, env)
    const items = readCollection(data.food_response).map(normalizeParsedItem).filter(Boolean)
    return { items }
  }

  throw new ApiError(400, 'unknown_action', 'Choose search, details, or parse.')
}

export async function handleFatSecret(req, res, env = process.env) {
  try {
    const requiresPassword = passwordRequired(env)
    const hasPassword = Boolean(String(env.APP_PASSWORD ?? ''))
    if (isHosted(env) && !hasPassword) {
      return sendJson(res, 503, {
        error: { code: 'app_password_missing', message: 'Set APP_PASSWORD in the deployment environment before using the personal tracker.' },
      })
    }

    const authenticated = !requiresPassword || passwordsMatch(providedPassword(req), String(env.APP_PASSWORD ?? ''))
    if (req.method === 'GET') {
      return sendJson(res, 200, {
        apiConfigured: Boolean(env.FATSECRET_CLIENT_ID && env.FATSECRET_CLIENT_SECRET),
        authRequired: requiresPassword,
        unlocked: authenticated,
      })
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST')
      return sendJson(res, 405, { error: { code: 'method_not_allowed', message: 'Use GET or POST.' } })
    }

    if (!authenticated) {
      return sendJson(res, 401, { error: { code: 'app_password_required', message: 'Enter the app password to use food lookup.' } })
    }

    const body = await readJsonBody(req)
    const result = await handleAction(String(body.action ?? ''), body, env)
    return sendJson(res, 200, result)
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 502
    const code = error instanceof ApiError ? error.code : 'fatsecret_unavailable'
    const message = error instanceof ApiError ? error.message : 'Could not reach FatSecret. Check your connection and try again.'
    return sendJson(res, status, { error: { code, message } })
  }
}
