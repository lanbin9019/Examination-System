<template>
  <div class="page-container">
    <div class="page-header">
      <el-button @click="$router.back()">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <h2 class="page-title">{{ isEdit ? '编辑考试' : '新建考试' }}</h2>
    </div>
    
    <el-form :model="examForm" :rules="rules" label-width="100px" ref="examFormRef">
      <div class="card-container">
        <h3 style="margin-bottom: 20px">基本信息</h3>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="考试名称" prop="title">
              <el-input v-model="examForm.title" placeholder="请输入考试名称" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="科目" prop="subject">
              <el-select v-model="examForm.subject" placeholder="请选择科目" style="width: 100%">
                <el-option label="高等数学" value="高等数学" />
                <el-option label="线性代数" value="线性代数" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="班级" prop="class_id">
              <el-select v-model="examForm.class_id" placeholder="请选择班级" style="width: 100%">
                <el-option 
                  v-for="cls in classes" 
                  :key="cls.id" 
                  :label="`${cls.name} (${cls.subject})`" 
                  :value="cls.id" 
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="考试时长" prop="duration">
              <el-input-number v-model="examForm.duration" :min="1" :max="300" style="width: 100%">
                <template #suffix>分钟</template>
              </el-input-number>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="开始时间">
              <el-date-picker
                v-model="examForm.start_time"
                type="datetime"
                placeholder="选择开始时间"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="结束时间">
              <el-date-picker
                v-model="examForm.end_time"
                type="datetime"
                placeholder="选择结束时间"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>
      </div>
      
      <div class="card-container" style="margin-top: 20px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px">
          <h3>考试题目 (总分: {{ totalScore }})</h3>
          <el-button type="primary" @click="showQuestionSelector = true">
            <el-icon><Plus /></el-icon>
            从题库选择
          </el-button>
        </div>
        
        <el-table :data="examQuestions" style="width: 100%">
          <el-table-column prop="order_index" label="序号" width="60" />
          <el-table-column prop="type" label="题型" width="100">
            <template #default="{ row }">
              {{ getTypeText(row.type) }}
            </template>
          </el-table-column>
          <el-table-column prop="content" label="题目内容" min-width="200" show-overflow-tooltip />
          <el-table-column prop="score" label="分值" width="100">
            <template #default="{ row }">
              <el-input-number 
                v-model="row.score" 
                :min="1" 
                :max="100" 
                size="small"
                @change="updateScore(row)"
              />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100">
            <template #default="{ row, $index }">
              <el-button type="danger" link @click="removeQuestion($index)">移除</el-button>
            </template>
          </el-table-column>
        </el-table>
        
        <el-alert
          v-if="examQuestions.length === 0"
          title="暂无题目，请从题库中选择题目"
          type="info"
          show-icon
          style="margin-top: 20px"
        />
      </div>
      
      <div class="card-container" style="margin-top: 20px">
        <el-form-item>
          <el-button type="primary" @click="handleSubmit" :loading="submitting">
            {{ isEdit ? '更新考试' : '创建考试' }}
          </el-button>
          <el-button @click="$router.back()">取消</el-button>
        </el-form-item>
      </div>
    </el-form>
    
    <el-dialog
      v-model="showQuestionSelector"
      title="选择题目"
      width="800px"
    >
      <div class="search-bar">
        <el-select v-model="questionSearch.subject" placeholder="科目" clearable style="width: 120px">
          <el-option label="高等数学" value="高等数学" />
          <el-option label="线性代数" value="线性代数" />
        </el-select>
        <el-select v-model="questionSearch.type" placeholder="题型" clearable style="width: 120px">
          <el-option label="单选题" value="single" />
          <el-option label="多选题" value="multiple" />
          <el-option label="填空题" value="fill" />
          <el-option label="计算题" value="calculation" />
        </el-select>
        <el-button type="primary" @click="searchQuestions">查询</el-button>
      </div>
      
      <el-table 
        :data="availableQuestions" 
        style="width: 100%"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="50" />
        <el-table-column prop="subject" label="科目" width="100" />
        <el-table-column prop="type" label="题型" width="80">
          <template #default="{ row }">
            {{ getTypeText(row.type) }}
          </template>
        </el-table-column>
        <el-table-column prop="content" label="题目内容" show-overflow-tooltip />
      </el-table>
      
      <div class="pagination-container">
        <el-pagination
          v-model:current-page="questionPagination.page"
          v-model:page-size="questionPagination.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="questionPagination.total"
          layout="total, prev, pager, next"
          @current-change="searchQuestions"
        />
      </div>
      
      <template #footer>
        <span style="float: left">已选择 {{ selectedQuestions.length }} 道题</span>
        <el-button @click="showQuestionSelector = false">取消</el-button>
        <el-button type="primary" @click="addSelectedQuestions">确定添加</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import * as examApi from '@/api/exams'
import * as classApi from '@/api/classes'
import * as questionApi from '@/api/questions'

const route = useRoute()
const router = useRouter()

const isEdit = computed(() => !!route.params.id)
const examFormRef = ref(null)
const submitting = ref(false)
const classes = ref([])
const examQuestions = ref([])
const showQuestionSelector = ref(false)
const availableQuestions = ref([])
const selectedQuestions = ref([])

const examForm = reactive({
  title: '',
  subject: '',
  class_id: '',
  duration: 120,
  total_score: 100,
  start_time: null,
  end_time: null,
  questions: []
})

const questionSearch = reactive({
  subject: '',
  type: '',
  difficulty: ''
})

const questionPagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const rules = {
  title: [{ required: true, message: '请输入考试名称', trigger: 'blur' }],
  subject: [{ required: true, message: '请选择科目', trigger: 'change' }],
  class_id: [{ required: true, message: '请选择班级', trigger: 'change' }],
  duration: [{ required: true, message: '请输入考试时长', trigger: 'blur' }]
}

const totalScore = computed(() => {
  return examQuestions.value.reduce((sum, q) => sum + (q.score || 0), 0)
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

const loadClasses = async () => {
  try {
    classes.value = await classApi.getClasses()
  } catch (error) {
    console.error('加载班级失败:', error)
  }
}

const loadExam = async () => {
  if (!isEdit.value) return
  
  try {
    const exam = await examApi.getExam(route.params.id)
    examForm.title = exam.title
    examForm.subject = exam.subject
    examForm.class_id = exam.class_id
    examForm.duration = exam.duration
    examForm.total_score = exam.total_score
    examForm.start_time = exam.start_time ? new Date(exam.start_time) : null
    examForm.end_time = exam.end_time ? new Date(exam.end_time) : null
    
    examQuestions.value = (exam.questions || []).map((q, idx) => ({
      ...q,
      order_index: idx + 1
    }))
  } catch (error) {
    console.error('加载考试失败:', error)
    ElMessage.error('加载考试失败')
  }
}

const searchQuestions = async () => {
  try {
    const params = {
      ...questionSearch,
      page: questionPagination.page,
      pageSize: questionPagination.pageSize
    }
    
    const result = await questionApi.getQuestions(params)
    availableQuestions.value = result.questions
    questionPagination.total = result.pagination.total
  } catch (error) {
    console.error('搜索题目失败:', error)
  }
}

const handleSelectionChange = (selection) => {
  selectedQuestions.value = selection
}

const addSelectedQuestions = () => {
  const existingIds = examQuestions.value.map(q => q.question_id)
  
  for (const q of selectedQuestions.value) {
    if (!existingIds.includes(q.id)) {
      examQuestions.value.push({
        question_id: q.id,
        id: q.id,
        type: q.type,
        content: q.content,
        score: 10,
        order_index: examQuestions.value.length + 1
      })
    }
  }
  
  showQuestionSelector.value = false
  selectedQuestions.value = []
}

const removeQuestion = (index) => {
  examQuestions.value.splice(index, 1)
  examQuestions.value.forEach((q, idx) => {
    q.order_index = idx + 1
  })
}

const updateScore = (row) => {
}

const handleSubmit = async () => {
  const valid = await examFormRef.value.validate().catch(() => false)
  if (!valid) return
  
  if (examQuestions.value.length === 0) {
    ElMessage.error('请至少添加一道题目')
    return
  }
  
  const submitData = {
    ...examForm,
    questions: examQuestions.value.map((q, idx) => ({
      question_id: q.question_id,
      score: q.score || 10
    })),
    total_score: totalScore.value
  }
  
  submitting.value = true
  try {
    if (isEdit.value) {
      await examApi.updateExam(route.params.id, submitData)
      ElMessage.success('更新成功')
    } else {
      await examApi.createExam(submitData)
      ElMessage.success('创建成功')
    }
    router.push('/exams')
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadClasses()
  loadExam()
  
  const classId = route.query.classId
  if (classId) {
    examForm.class_id = classId
  }
})
</script>
