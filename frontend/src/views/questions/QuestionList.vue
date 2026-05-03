<template>
  <div class="page-container">
    <div class="page-header">
      <h2 class="page-title">题库管理</h2>
      <el-button type="primary" @click="$router.push('/questions/create')">
        <el-icon><Plus /></el-icon>
        新建题目
      </el-button>
    </div>
    
    <div class="card-container">
      <div class="search-bar">
        <el-select v-model="searchForm.subject" placeholder="科目" clearable style="width: 150px">
          <el-option label="高等数学" value="高等数学" />
          <el-option label="线性代数" value="线性代数" />
        </el-select>
        <el-select v-model="searchForm.type" placeholder="题型" clearable style="width: 150px">
          <el-option label="单选题" value="single" />
          <el-option label="多选题" value="multiple" />
          <el-option label="填空题" value="fill" />
          <el-option label="计算题" value="calculation" />
        </el-select>
        <el-select v-model="searchForm.difficulty" placeholder="难度" clearable style="width: 150px">
          <el-option label="简单" value="easy" />
          <el-option label="中等" value="medium" />
          <el-option label="困难" value="hard" />
        </el-select>
        <el-button type="primary" @click="loadQuestions">查询</el-button>
        <el-button @click="resetSearch">重置</el-button>
      </div>
      
      <el-table :data="questions" style="width: 100%" v-loading="loading">
        <el-table-column prop="order" label="序号" width="60">
          <template #default="{ $index }">
            {{ (pagination.page - 1) * pagination.pageSize + $index + 1 }}
          </template>
        </el-table-column>
        <el-table-column prop="subject" label="科目" width="100" />
        <el-table-column prop="type" label="题型" width="100">
          <template #default="{ row }">
            {{ getTypeText(row.type) }}
          </template>
        </el-table-column>
        <el-table-column prop="difficulty" label="难度" width="80">
          <template #default="{ row }">
            <el-tag :type="getDifficultyType(row.difficulty)">{{ getDifficultyText(row.difficulty) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="content" label="题目内容" min-width="300" show-overflow-tooltip />
        <el-table-column prop="creator_name" label="创建人" width="100" />
        <el-table-column label="操作" width="180">
          <template #default="{ row }">
            <el-button type="primary" link @click="viewQuestion(row)">查看</el-button>
            <el-button type="primary" link @click="editQuestion(row)">编辑</el-button>
            <el-button type="danger" link @click="deleteQuestion(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      
      <div class="pagination-container">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="loadQuestions"
          @current-change="loadQuestions"
        />
      </div>
    </div>
    
    <el-dialog v-model="showDetail" title="题目详情" width="700px">
      <el-descriptions :column="1" border>
        <el-descriptions-item label="科目">{{ currentQuestion?.subject }}</el-descriptions-item>
        <el-descriptions-item label="题型">{{ getTypeText(currentQuestion?.type) }}</el-descriptions-item>
        <el-descriptions-item label="难度">
          <el-tag :type="getDifficultyType(currentQuestion?.difficulty)">{{ getDifficultyText(currentQuestion?.difficulty) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="题目内容">
          <div style="white-space: pre-wrap">{{ currentQuestion?.content }}</div>
        </el-descriptions-item>
        <el-descriptions-item v-if="currentQuestion?.options" label="选项">
          <div v-for="(opt, idx) in currentQuestion?.options" :key="idx" style="margin-bottom: 5px">
            {{ String.fromCharCode(65 + idx) }}. {{ opt }}
          </div>
        </el-descriptions-item>
        <el-descriptions-item label="正确答案">
          <el-tag type="success">{{ formatAnswer(currentQuestion) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item v-if="currentQuestion?.explanation" label="解析">
          <div style="white-space: pre-wrap">{{ currentQuestion?.explanation }}</div>
        </el-descriptions-item>
      </el-descriptions>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as questionApi from '@/api/questions'

const router = useRouter()

const loading = ref(false)
const questions = ref([])
const showDetail = ref(false)
const currentQuestion = ref(null)

const searchForm = reactive({
  subject: '',
  type: '',
  difficulty: ''
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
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

const formatAnswer = (question) => {
  if (!question) return ''
  if (question.type === 'single' || question.type === 'multiple') {
    if (Array.isArray(question.correct_answer)) {
      return question.correct_answer.join(', ')
    }
    return question.correct_answer
  }
  return question.correct_answer
}

const loadQuestions = async () => {
  loading.value = true
  try {
    const params = {
      ...searchForm,
      page: pagination.page,
      pageSize: pagination.pageSize
    }
    
    const result = await questionApi.getQuestions(params)
    questions.value = result.questions
    pagination.total = result.pagination.total
  } catch (error) {
    console.error('加载题目失败:', error)
  } finally {
    loading.value = false
  }
}

const resetSearch = () => {
  searchForm.subject = ''
  searchForm.type = ''
  searchForm.difficulty = ''
  pagination.page = 1
  loadQuestions()
}

const viewQuestion = (row) => {
  currentQuestion.value = row
  showDetail.value = true
}

const editQuestion = (row) => {
  router.push(`/questions/edit/${row.id}`)
}

const deleteQuestion = async (row) => {
  try {
    await ElMessageBox.confirm('确定要删除该题目吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await questionApi.deleteQuestion(row.id)
    ElMessage.success('删除成功')
    loadQuestions()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除失败:', error)
    }
  }
}

onMounted(() => {
  loadQuestions()
})
</script>
