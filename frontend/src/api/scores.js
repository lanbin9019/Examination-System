import api from './index'

export function getMyScores(params = {}) {
  return api.get('/scores/my', { params })
}

export function getScoreDetail(submissionId) {
  return api.get(`/scores/my/detail/${submissionId}`)
}

export function getWrongQuestions(params = {}) {
  return api.get('/scores/wrong-questions', { params })
}

export function getClassScores(classId, params = {}) {
  return api.get(`/scores/class/${classId}`, { params })
}

export function getExamStatistics(examId) {
  return api.get(`/scores/statistics/exam/${examId}`)
}

export function getClassStatistics(classId) {
  return api.get(`/scores/statistics/class/${classId}`)
}

export function getStudentScores(studentId) {
  return api.get(`/scores/student/${studentId}`)
}
