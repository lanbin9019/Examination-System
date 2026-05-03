import api from './index'

export function getExams(params = {}) {
  return api.get('/exams', { params })
}

export function getExam(id) {
  return api.get(`/exams/${id}`)
}

export function createExam(data) {
  return api.post('/exams', data)
}

export function updateExam(id, data) {
  return api.put(`/exams/${id}`, data)
}

export function deleteExam(id) {
  return api.delete(`/exams/${id}`)
}

export function submitExam(id, data) {
  return api.post(`/exams/${id}/submit`, data)
}

export function getExamSubmissions(id) {
  return api.get(`/exams/${id}/submissions`)
}
