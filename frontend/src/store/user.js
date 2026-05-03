import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as authApi from '@/api/auth'

export const useUserStore = defineStore('user', () => {
  const token = ref(localStorage.getItem('token') || '')
  const user = ref(JSON.parse(localStorage.getItem('user') || 'null'))

  const isLoggedIn = computed(() => !!token.value)
  const isTeacher = computed(() => user.value?.role === 'teacher')
  const isStudent = computed(() => user.value?.role === 'student')
  const roleName = computed(() => {
    if (user.value?.role === 'teacher') return '教师'
    if (user.value?.role === 'student') return '学生'
    return ''
  })

  const setToken = (newToken) => {
    token.value = newToken
    if (newToken) {
      localStorage.setItem('token', newToken)
    } else {
      localStorage.removeItem('token')
    }
  }

  const setUser = (newUser) => {
    user.value = newUser
    if (newUser) {
      localStorage.setItem('user', JSON.stringify(newUser))
    } else {
      localStorage.removeItem('user')
    }
  }

  const login = async (loginData) => {
    const response = await authApi.login(loginData)
    setToken(response.token)
    setUser(response.user)
    return response
  }

  const register = async (registerData) => {
    const response = await authApi.register(registerData)
    setToken(response.token)
    setUser(response.user)
    return response
  }

  const logout = () => {
    setToken('')
    setUser(null)
  }

  const fetchProfile = async () => {
    const response = await authApi.getProfile()
    setUser(response)
    return response
  }

  return {
    token,
    user,
    isLoggedIn,
    isTeacher,
    isStudent,
    roleName,
    setToken,
    setUser,
    login,
    register,
    logout,
    fetchProfile
  }
})
