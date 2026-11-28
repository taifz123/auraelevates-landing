import { handleFatSecret } from '../server/fatsecret.js'

export default function fatSecretApi(req, res) {
  return handleFatSecret(req, res, process.env)
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '64kb',
    },
  },
}
