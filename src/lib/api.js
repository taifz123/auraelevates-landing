async function request(path, { method = 'GET', body, password = '' } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (password) headers['X-App-Password'] = password

  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error?.message || 'The request could not be completed.')
    error.code = data.error?.code || 'request_failed'
    error.status = response.status
    throw error
  }
  return data
}

export function getApiStatus(password = '') {
  return request('/api/fatsecret', { password })
}

export function getLocalSetupStatus() {
  return request('/api/local-credentials')
}

export function saveLocalCredentials(clientId, clientSecret) {
  return request('/api/local-credentials', {
    method: 'POST',
    body: { clientId, clientSecret },
  })
}

export function searchFoods(searchExpression, password = '') {
  return request('/api/fatsecret', {
    method: 'POST',
    password,
    body: { action: 'search', searchExpression },
  })
}

export function getFoodDetails(foodIds, password = '') {
  return request('/api/fatsecret', {
    method: 'POST',
    password,
    body: { action: 'details', foodIds },
  })
}

export function parseMeal(userInput, password = '') {
  return request('/api/fatsecret', {
    method: 'POST',
    password,
    body: { action: 'parse', userInput },
  })
}
