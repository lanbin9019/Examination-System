<template>
  <div class="page-container">
    <div class="page-header">
      <h2 class="page-title">我的错题集</h2>
    </div>
    
    <div class="card-container">
      <div class="search-bar">
        <el-select v-model="searchForm.subject" placeholder="科目" clearable style="width: 150px">
          <el-option label="高等数学" value="高等数学" />
          <el-option label="线性代数" value="线性代数" />
        </el-select>
        <el-button type="primary" @click="loadWrongQuestions">查询</el-button>
      </div>
      
      <div v-if="loading">
        <el-skeleton :rows="5" animated />
      </div>
      
      <template v-else>
        <div v-if="wrongQuestions.length === 0">
          <el-empty description="暂无错题记录，继续加油！" />
        </div>
        
        <div v-else>
          <div v-for="(q, idx) in wrongQuestions" :key="q.id" class="question-card wrong-question">
            <div class="question-header">
              <div>
                <span :class="`question-type type-${q.type}`">
                  {{ getTypeText(q.type) }}
                </span>
                <el-tag :type="getDifficultyType(q.difficulty)" size="small" style="margin-left: 10px">
                  {{ getDifficultyText(q.difficulty) }}
                </el-tag>
                <el-tag type="info" size="small" style="margin-left: 10px">
                  来源: {{ q.exam_title }}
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
                </div>
              </div>
            </template>
            
            <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #eee">
              <el-row :gutter="20">
                <el-col :span="12">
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
        
        <div class="pagination-container">
          <el-pagination
            v-model:current-page="pagination.page"
            v-model:page-size="pagination.pageSize"
            :page-sizes="[10, 20, 50]"
            :total="pagination.total"
            layout="total, prev, pager, next"
            @current-change="loadWrongQuestions"
            @size-change="loadWrongQuestions"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import * as scoreApi from '@/api/scores'

const loading = ref(false)
const wrongQuestions = ref([])

const searchForm = reactive({
  subject: ''
})

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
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

const getDifficultyText = (difficulty) => {
  const map = {
    easy: '简单',
    medium: '中等',
    hard: '困难'
  }
  return map[difficulty] || difficulty
}

const getDifficultyType = (difficulty) => {
  const map = {
    easy: 'success',
    medium: 'warning',
    hard: 'danger'
  }
  return map[difficulty] || 'info'
}

const getOptionClass = (question, optIdx) => {
  const option = String.fromCharCode(65 + optIdx)
  const classes = ['option-item']
  
  const correctAnswers = question.correct_answer.split(',').map(s => s.trim())
  
  if (correctAnswers.includes(option)) {
    classes.push('active')
  }
  
  return classes
}

const loadWrongQuestions = async () => {
  loading.value = true
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize
    }
    
    if (searchForm.subject) {
      params.subject = searchForm.subject
    }
    
    const result = await scoreApi.getWrongQuestions(params)
    wrongQuestions.value = result.wrong_questions
    pagination.total = result.pagination.total
  } catch (error) {
    console.error('加载错题集失败:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadWrongQuestions()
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
