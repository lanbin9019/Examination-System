import api from './index'

export function getQuestions(params = {}) {
  return api.get('/questions', { params })
}

export function getQuestion(id) {
  return api.get(`/questions/${id}`)
}

export function createQuestion(data) {
  return api.post('/questions', data)
}

export function updateQuestion(id, data) {
  return api.put(`/questions/${id}`, data)
}

export function deleteQuestion(id) {
  return api.delete(`/questions/${id}`)
}

export function batchCreateQuestions(data) {
  return api.post('/questions/batch', data)
}
