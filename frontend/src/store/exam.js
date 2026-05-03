import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useExamStore = defineStore('exam', () => {
  const currentExam = ref(null)
  const answers = ref({})
  const remainingTime = ref(0)
  const isExamActive = ref(false)
  const timerInterval = ref(null)

  const startExam = (exam) => {
    currentExam.value = exam
    remainingTime.value = exam.duration * 60
    answers.value = {}
    isExamActive.value = true
    
    if (timerInterval.value) {
      clearInterval(timerInterval.value)
    }
    
    timerInterval.value = setInterval(() => {
      if (remainingTime.value > 0) {
        remainingTime.value--
      } else {
        stopExam()
      }
    }, 1000)
  }

  const stopExam = () => {
    if (timerInterval.value) {
      clearInterval(timerInterval.value)
      timerInterval.value = null
    }
    isExamActive.value = false
  }

  const setAnswer = (questionId, answer) => {
    answers.value[questionId] = answer
  }

  const getAnswer = (questionId) => {
    return answers.value[questionId]
  }

  const clearExam = () => {
    if (timerInterval.value) {
      clearInterval(timerInterval.value)
      timerInterval.value = null
    }
    currentExam.value = null
    answers.value = {}
    remainingTime.value = 0
    isExamActive.value = false
  }

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hours > 0) {
      return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
    }
    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  return {
    currentExam,
    answers,
    remainingTime,
    isExamActive,
    startExam,
    stopExam,
    setAnswer,
    getAnswer,
    clearExam,
    formatTime
  }
})
