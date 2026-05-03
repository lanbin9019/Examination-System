import api from './index'

export function getClasses(params = {}) {
  return api.get('/classes', { params })
}

export function getAllClasses() {
  return api.get('/classes/all')
}

export function getClassDetail(id) {
  return api.get(`/classes/${id}`)
}

export function createClass(data) {
  return api.post('/classes', data)
}

export function updateClass(id, data) {
  return api.put(`/classes/${id}`, data)
}

export function deleteClass(id) {
  return api.delete(`/classes/${id}`)
}

export function addStudentToClass(classId, data) {
  return api.post(`/classes/${classId}/students`, data)
}

export function removeStudentFromClass(classId, studentId) {
  return api.delete(`/classes/${classId}/students/${studentId}`)
}
