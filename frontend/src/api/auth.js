import api from './index'

export function login(data) {
  return api.post('/auth/login', data)
}

export function register(data) {
  return api.post('/auth/register', data)
}

export function getProfile() {
  return api.get('/auth/profile')
}

export function updateProfile(data) {
  return api.put('/auth/profile', data)
}
