import { parseRoute, type Route } from './route'

let hash = $state(location.hash)
addEventListener('hashchange', () => {
  hash = location.hash
})

export const router = {
  get hash(): string {
    return hash
  },
  get route(): Route {
    return parseRoute(hash)
  },
}
