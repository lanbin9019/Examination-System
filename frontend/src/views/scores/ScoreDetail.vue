<template>
  <div class="page-container">
    <div class="page-header">
      <el-button @click="$router.back()">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <h2 class="page-title">成绩详情</h2>
    </div>
    
    <el-row :gutter="20">
      <el-col :span="8">
        <div class="card-container">
          <div style="text-align: center; padding: 20px">
            <div :style="{ fontSize: '48px', fontWeight: 'bold', color: getScoreColor(scoreInfo?.score, scoreInfo?.total_score) }">
              {{ scoreInfo?.score }}
            </div>
            <div style="color: #909399; margin-top: 5px">
              总分 {{ scoreInfo?.total_score }}
            </div>
            <el-tag 
              :type="getScoreTagType(scoreInfo?.score, scoreInfo?.total_score)"
              size="large"
              style="margin-top: 15px"
            >
              {{ getScoreLevel(scoreInfo?.score, scoreInfo?.total_score) }}
            </el-tag>
          </div>
        </div>
        
        <div class="card-container" style="margin-top: 20px">
          <h3 style="margin-bottom: 20px">考试信息</h3>
          <el-descriptions :column="1" border>
            <el-descriptions-item label="考试名称">{{ scoreInfo?.title }}</el-descriptions-item>
            <el-descriptions-item label="科目">{{ scoreInfo?.subject }}</el-descriptions-item>
            <el-descriptions-item label="班级">{{ scoreInfo?.class_name }}</el-descriptions-item>
            <el-descriptions-item label="时长">{{ scoreInfo?.duration }} 分钟</el-descriptions-item>
            <el-descriptions-item label="提交时间">{{ formatDate(scoreInfo?.submitted_at) }}</el-descriptions-item>
          </el-descriptions>
        </div>
        
        <div class="card-container" style="margin-top: 20px">
          <h3 style="margin-bottom: 20px">答题统计</h3>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px">
            <div class="stat-card" style="background: #f0f9eb">
              <div class="stat-value" style="color: #67c23a; font-size: 24px">{{ correctCount }}</div>
              <div class="stat-label">答对</div>
            </div>
            <div class="stat-card" style="background: #fef0f0">
              <div class="stat-value" style="color: #f56c6c; font-size: 24px">{{ wrongCount }}</div>
              <div class="stat-label">答错</div>
            </div>
          </div>
          <div style="margin-top: 15px; color: #909399; font-size: 13px">
            正确率: {{ correctRate.toFixed(1) }}%
          </div>
        </div>
      </el-col>
      
      <el-col :span="16">
        <div class="card-container">
          <h3 style="margin-bottom: 20px">答题详情</h3>
          <div v-for="(q, idx) in questions" :key="q.id" class="question-card" :class="q.is_correct ? 'correct-question' : 'wrong-question'">
            <div class="question-header">
              <div>
                <span :class="`question-type type-${q.type}`">
                  {{ getTypeText(q.type) }}
                </span>
                <span style="margin-left: 10px; font-weight: bold">第 {{ idx + 1 }} 题</span>
                <el-tag 
                  :type="q.is_correct ? 'success' : 'danger'"
                  size="small"
                  style="margin-left: 10px"
                >
                  {{ q.earned_score }} / {{ q.score }} 分
                </el-tag>
              </div>
            </div>
            
            <div class="question-content">{{ q.content }}</div>
            
            <template v-if="q.type === 'single' || q.type === 'multiple'">
              <div class="question-options">
                <div 
                  v-for="(opt, optIdx) in q.options" 
                  :key="optIdx"
                  class="option-item"
                  :class="getOptionClass(q, optIdx)"
                >
                  <span class="option-label">{{ String.fromCharCode(65 + optIdx) }}.</span>
                  <span class="option-text">{{ opt }}</span>
                  <el-icon 
                    v-if="isCorrectOption(q, optIdx)" 
                    style="color: #67c23a; margin-left: auto"
                  >
                    <CircleCheckFilled />
                  </el-icon>
                  <el-icon 
                    v-else-if="isWrongOption(q, optIdx)" 
                    style="color: #f56c6c; margin-left: auto"
                  >
                    <CircleCloseFilled />
                  </el-icon>
                </div>
              </div>
            </template>
            
            <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #eee">
              <el-row :gutter="20">
                <el-col :span="12" v-if="!q.is_correct">
                  <div style="margin-bottom: 8px; color: #909399; font-size: 13px">您的答案</div>
                  <div style="color: #f56c6c; font-weight: bold">{{ q.student_answer || '(未作答)' }}</div>
                </el-col>
                <el-col :span="12">
                  <div style="margin-bottom: 8px; color: #909399; font-size: 13px">正确答案</div>
                  <div style="color: #67c23a; font-weight: bold">{{ q.correct_answer }}</div>
                </el-col>
              </el-row>
              
              <div v-if="q.explanation" style="margin-top: 15px">
                <div style="margin-bottom: 8px; color: #909399; font-size: 13px">解析</div>
                <div style="background: #f5f7fa; padding: 10px 15px; border-radius: 4px; color: #606266">
                  {{ q.explanation }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import * as scoreApi from '@/api/scores'

const route = useRoute()

const loading = ref(false)
const scoreInfo = ref(null)
const questions = ref([])

const correctCount = computed(() => questions.value.filter(q => q.is_correct).length)
const wrongCount = computed(() => questions.value.length - correctCount.value)
const correctRate = computed(() => {
  if (questions.value.length === 0) return 0
  return (correctCount.value / questions.value.length) * 100
})

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const getTypeText = (type) => {
  const map = {
    single: '单选题',
    multiple: '多选题',
    fill: '填空题',
    calculation: '计算题'
  }
  return map[type] || type
}

const getScoreColor = (score, total) => {
  if (!total) return '#909399'
  const rate = score / total
  if (rate >= 0.9) return '#67c23a'
  if (rate >= 0.8) return '#409eff'
  if (rate >= 0.6) return '#e6a23c'
  return '#f56c6c'
}

const getScoreTagType = (score, total) => {
  if (!total) return 'info'
  const rate = score / total
  if (rate >= 0.9) return 'success'
  if (rate >= 0.8) return 'primary'
  if (rate >= 0.6) return 'warning'
  return 'danger'
}

const getScoreLevel = (score, total) => {
  if (!total) return '暂无'
  const rate = score / total
  if (rate >= 0.9) return '优秀'
  if (rate >= 0.8) return '良好'
  if (rate >= 0.6) return '及格'
  return '不及格'
}

const getOptionClass = (question, optIdx) => {
  const option = String.fromCharCode(65 + optIdx)
  const classes = ['option-item']
  
  const correctAnswers = question.correct_answer.split(',').map(s => s.trim())
  const studentAnswers = question.student_answer 
    ? question.student_answer.split(',').map(s => s.trim())
    : []
  
  if (correctAnswers.includes(option)) {
    classes.push('active')
  }
  
  return classes
}

const isCorrectOption = (question, optIdx) => {
  const option = String.fromCharCode(65 + optIdx)
  const correctAnswers = question.correct_answer.split(',').map(s => s.trim())
  return correctAnswers.includes(option)
}

const isWrongOption = (question, optIdx) => {
  const option = String.fromCharCode(65 + optIdx)
  const studentAnswers = question.student_answer 
    ? question.student_answer.split(',').map(s => s.trim())
    : []
  const correctAnswers = question.correct_answer.split(',').map(s => s.trim())
  
  return studentAnswers.includes(option) && !correctAnswers.includes(option)
}

const loadScoreDetail = async () => {
  loading.value = true
  try {
    const data = await scoreApi.getScoreDetail(route.params.id)
    scoreInfo.value = data
    questions.value = data.questions || []
  } catch (error) {
    console.error('加载成绩详情失败:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadScoreDetail()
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
}

.option-item.active {
  border-color: #67c23a;
  background: #f0f9eb;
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
}
</style>
