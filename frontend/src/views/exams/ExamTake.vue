<template>
  <div class="exam-timer">
    <div class="exam-title">{{ exam?.title }}</div>
    <div class="timer">
      <el-icon v-if="examStore.remainingTime < 300" style="color: #f56c6c; margin-right: 8px"><Warning /></el-icon>
      {{ examStore.formatTime(examStore.remainingTime) }}
    </div>
    <div>
      <el-button type="primary" size="small" @click="showSubmitDialog = true">
        交卷
      </el-button>
    </div>
  </div>
  
  <div class="exam-content">
    <el-row :gutter="20">
      <el-col :span="18" style="padding-right: 240px">
        <div v-for="(q, idx) in examQuestions" :key="q.id" class="question-card" :id="`question-${idx}`">
          <div class="question-header">
            <div>
              <span :class="`question-type type-${q.type}`">
                {{ getTypeText(q.type) }}
              </span>
              <span style="margin-left: 10px; font-weight: bold">第 {{ idx + 1 }} 题 ({{ q.score }}分)</span>
            </div>
          </div>
          
          <div class="question-content" v-html="formatContent(q.content)"></div>
          
          <template v-if="q.type === 'single' || q.type === 'multiple'">
            <div class="question-options">
              <div 
                v-for="(opt, optIdx) in q.options" 
                :key="optIdx"
                class="option-item"
                :class="{ active: isOptionSelected(q.question_id, optIdx) }"
                @click="toggleOption(q.question_id, optIdx, q.type)"
              >
                <span class="option-label">{{ String.fromCharCode(65 + optIdx) }}.</span>
                <span class="option-text">{{ opt }}</span>
              </div>
            </div>
          </template>
          
          <template v-else>
            <div class="answer-area">
              <el-input
                v-if="q.type === 'fill'"
                :model-value="examStore.getAnswer(q.question_id)"
                @update:model-value="examStore.setAnswer(q.question_id, $event)"
                type="textarea"
                :rows="2"
                placeholder="请输入答案"
              />
              <el-input
                v-else
                :model-value="examStore.getAnswer(q.question_id)"
                @update:model-value="examStore.setAnswer(q.question_id, $event)"
                type="textarea"
                :rows="5"
                placeholder="请输入解题过程和答案"
              />
            </div>
          </template>
        </div>
      </el-col>
    </el-row>
    
    <div class="answer-card">
      <h4 style="margin-bottom: 15px; text-align: center">答题卡</h4>
      <div class="answer-card-grid">
        <div
          v-for="(q, idx) in examQuestions"
          :key="q.id"
          class="answer-item"
          :class="{
            unanswered: !examStore.getAnswer(q.question_id),
            answered: examStore.getAnswer(q.question_id),
            current: currentQuestionIndex === idx
          }"
          @click="scrollToQuestion(idx)"
        >
          {{ idx + 1 }}
        </div>
      </div>
      <div style="margin-top: 15px; font-size: 12px; color: #909399">
        <div style="display: flex; align-items: center; margin-bottom: 5px">
          <div style="width: 16px; height: 16px; background: #f0f2f5; margin-right: 8px; border-radius: 2px"></div>
          未答
        </div>
        <div style="display: flex; align-items: center">
          <div style="width: 16px; height: 16px; background: #409eff; margin-right: 8px; border-radius: 2px"></div>
          已答
        </div>
      </div>
      <div style="margin-top: 15px; text-align: center">
        <el-button type="primary" size="small" @click="showSubmitDialog = true" style="width: 100%">
          交卷
        </el-button>
      </div>
    </div>
  </div>
  
  <el-dialog
    v-model="showSubmitDialog"
    title="确认交卷"
    width="400px"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
  >
    <div style="text-align: center; margin-bottom: 20px">
      <el-icon size="48" style="color: #e6a23c"><Warning /></el-icon>
    </div>
    <p style="text-align: center; margin-bottom: 15px">
      您还有 <strong style="color: #409eff">{{ unansweredCount }}</strong> 道题未作答
    </p>
    <p style="text-align: center; color: #909399">
      确认交卷后将无法继续答题
    </p>
    <template #footer>
      <el-button @click="showSubmitDialog = false">继续答题</el-button>
      <el-button type="primary" @click="submitExam" :loading="submitting">确认交卷</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useExamStore } from '@/store/exam'
import * as examApi from '@/api/exams'

const route = useRoute()
const router = useRouter()
const examStore = useExamStore()

const exam = ref(null)
const examQuestions = ref([])
const currentQuestionIndex = ref(0)
const showSubmitDialog = ref(false)
const submitting = ref(false)

const unansweredCount = computed(() => {
  return examQuestions.value.filter(q => !examStore.getAnswer(q.question_id)).length
})

const getTypeText = (type) => {
  const map = {
    single: '单选题',
    multiple: '多选题',
    fill: '填空题',
    calculation: '计算题'
  }
  return map[type] || type
}

const formatContent = (content) => {
  return content.replace(/\n/g, '<br/>')
}

const isOptionSelected = (questionId, optionIndex) => {
  const answer = examStore.getAnswer(questionId)
  const option = String.fromCharCode(65 + optionIndex)
  
  if (!answer) return false
  
  if (typeof answer === 'string') {
    return answer === option || answer.split(',').includes(option)
  }
  
  if (Array.isArray(answer)) {
    return answer.includes(option)
  }
  
  return false
}

const toggleOption = (questionId, optionIndex, type) => {
  const option = String.fromCharCode(65 + optionIndex)
  const currentAnswer = examStore.getAnswer(questionId)
  
  if (type === 'single') {
    examStore.setAnswer(questionId, option)
  } else {
    let currentOptions = []
    if (currentAnswer) {
      if (typeof currentAnswer === 'string') {
        currentOptions = currentAnswer.split(',').map(s => s.trim())
      } else if (Array.isArray(currentAnswer)) {
        currentOptions = [...currentAnswer]
      }
    }
    
    const index = currentOptions.indexOf(option)
    if (index > -1) {
      currentOptions.splice(index, 1)
    } else {
      currentOptions.push(option)
    }
    
    examStore.setAnswer(questionId, currentOptions.join(','))
  }
}

const scrollToQuestion = (index) => {
  currentQuestionIndex.value = index
  const element = document.getElementById(`question-${index}`)
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

const submitExam = async () => {
  submitting.value = true
  try {
    const result = await examApi.submitExam(exam.value.id, {
      answers: examStore.answers
    })
    
    examStore.stopExam()
    ElMessage.success(`交卷成功！您的得分：${result.score} / ${exam.value.total_score}`)
    
    router.push({
      path: `/scores/detail/${result.submission.id}`
    })
  } catch (error) {
    console.error('交卷失败:', error)
    showSubmitDialog.value = false
  } finally {
    submitting.value = false
  }
}

const handleBeforeUnload = (e) => {
  e.preventDefault()
  e.returnValue = ''
}

const loadExam = async () => {
  try {
    const examData = await examApi.getExam(route.params.id)
    
    if (examData.status !== 'published') {
      ElMessage.error('考试未发布或已结束')
      router.push('/exams')
      return
    }
    
    if (examData.submitted) {
      ElMessage.error('您已提交过此考试')
      if (examData.submission?.id) {
        router.push(`/scores/detail/${examData.submission.id}`)
      } else {
        router.push('/exams')
      }
      return
    }
    
    exam.value = examData
    examQuestions.value = examData.questions || []
    
    examStore.startExam(examData)
  } catch (error) {
    console.error('加载考试失败:', error)
    ElMessage.error('加载考试失败')
    router.push('/exams')
  }
}

onMounted(() => {
  loadExam()
  window.addEventListener('beforeunload', handleBeforeUnload)
})

onUnmounted(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  examStore.clearExam()
})

watch(() => examStore.remainingTime, (newTime) => {
  if (newTime <= 0 && examStore.isExamActive) {
    showSubmitDialog.value = true
  }
})
</script>

<style scoped>
.option-item {
  display: flex;
  align-items: center;
  padding: 12px 15px;
  margin-bottom: 10px;
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
}

.option-item:hover {
  border-color: #409eff;
  background: #ecf5ff;
}

.option-item.active {
  border-color: #409eff;
  background: #409eff;
  color: #fff;
}

.option-label {
  font-weight: bold;
  margin-right: 10px;
  width: 20px;
}

.option-text {
  flex: 1;
}

.question-content {
  margin-bottom: 20px;
  line-height: 1.8;
  font-size: 16px;
}

.question-options {
  margin-top: 15px;
}

.answer-area {
  margin-top: 15px;
}
</style>
