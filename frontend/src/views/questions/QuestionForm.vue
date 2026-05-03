<template>
  <div class="page-container">
    <div class="page-header">
      <el-button @click="$router.back()">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <h2 class="page-title">{{ isEdit ? '编辑题目' : '新建题目' }}</h2>
    </div>
    
    <div class="card-container form-container">
      <el-form :model="questionForm" :rules="rules" label-width="100px" ref="questionFormRef">
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="科目" prop="subject">
              <el-select v-model="questionForm.subject" placeholder="请选择科目" style="width: 100%">
                <el-option label="高等数学" value="高等数学" />
                <el-option label="线性代数" value="线性代数" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="题型" prop="type">
              <el-select v-model="questionForm.type" placeholder="请选择题型" style="width: 100%">
                <el-option label="单选题" value="single" />
                <el-option label="多选题" value="multiple" />
                <el-option label="填空题" value="fill" />
                <el-option label="计算题" value="calculation" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="难度" prop="difficulty">
              <el-select v-model="questionForm.difficulty" placeholder="请选择难度" style="width: 100%">
                <el-option label="简单" value="easy" />
                <el-option label="中等" value="medium" />
                <el-option label="困难" value="hard" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        
        <el-form-item label="题目内容" prop="content">
          <el-input
            v-model="questionForm.content"
            type="textarea"
            :rows="4"
            placeholder="请输入题目内容"
          />
        </el-form-item>
        
        <template v-if="questionForm.type === 'single' || questionForm.type === 'multiple'">
          <el-divider content-position="left">选项</el-divider>
          <div style="margin-bottom: 15px">
            <el-button type="primary" size="small" @click="addOption" :disabled="options.length >= 10">
              <el-icon><Plus /></el-icon>
              添加选项
            </el-button>
          </div>
          <div v-for="(opt, idx) in options" :key="idx" style="display: flex; align-items: center; margin-bottom: 10px">
            <span style="width: 30px; font-weight: bold">{{ String.fromCharCode(65 + idx) }}.</span>
            <el-input
              v-model="options[idx]"
              placeholder="选项内容"
              style="flex: 1; margin-right: 10px"
            />
            <el-checkbox
              v-model="selectedOptions[idx]"
              :label="String.fromCharCode(65 + idx)"
              style="margin-right: 10px"
            >
              正确
            </el-checkbox>
            <el-button
              v-if="options.length > 2"
              type="danger"
              link
              @click="removeOption(idx)"
            >
              删除
            </el-button>
          </div>
        </template>
        
        <template v-else>
          <el-form-item label="正确答案" prop="correct_answer">
            <el-input
              v-model="questionForm.correct_answer"
              type="textarea"
              :rows="2"
              placeholder="请输入正确答案"
            />
          </el-form-item>
        </template>
        
        <el-form-item label="解析">
          <el-input
            v-model="questionForm.explanation"
            type="textarea"
            :rows="3"
            placeholder="请输入答案解析（选填）"
          />
        </el-form-item>
        
        <el-form-item>
          <el-button type="primary" @click="handleSubmit" :loading="submitting">
            {{ isEdit ? '更新' : '创建' }}
          </el-button>
          <el-button @click="$router.back()">取消</el-button>
        </el-form-item>
      </el-form>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, watch, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import * as questionApi from '@/api/questions'

const route = useRoute()
const router = useRouter()

const isEdit = computed(() => !!route.params.id)
const questionFormRef = ref(null)
const submitting = ref(false)
const options = ref(['', '', '', ''])
const selectedOptions = ref({})

const questionForm = reactive({
  subject: '',
  type: 'single',
  difficulty: 'easy',
  content: '',
  correct_answer: '',
  explanation: ''
})

const rules = {
  subject: [{ required: true, message: '请选择科目', trigger: 'change' }],
  type: [{ required: true, message: '请选择题型', trigger: 'change' }],
  difficulty: [{ required: true, message: '请选择难度', trigger: 'change' }],
  content: [{ required: true, message: '请输入题目内容', trigger: 'blur' }],
  correct_answer: [{ required: true, message: '请输入正确答案', trigger: 'blur' }]
}

watch(() => questionForm.type, (newType) => {
  if (newType === 'single' || newType === 'multiple') {
    if (options.value.length < 4) {
      options.value = ['', '', '', '']
    }
  }
})

const addOption = () => {
  options.value.push('')
}

const removeOption = (idx) => {
  options.value.splice(idx, 1)
  delete selectedOptions.value[idx]
}

const loadQuestion = async () => {
  if (!isEdit.value) return
  
  try {
    const question = await questionApi.getQuestion(route.params.id)
    questionForm.subject = question.subject
    questionForm.type = question.type
    questionForm.difficulty = question.difficulty
    questionForm.content = question.content
    questionForm.explanation = question.explanation || ''
    
    if (question.options && question.options.length > 0) {
      options.value = [...question.options]
      
      if (question.type === 'single' || question.type === 'multiple') {
        const correctAnswers = Array.isArray(question.correct_answer) 
          ? question.correct_answer 
          : question.correct_answer.split(',').map(s => s.trim())
        
        selectedOptions.value = {}
        for (const ans of correctAnswers) {
          const idx = ans.charCodeAt(0) - 65
          if (idx >= 0) {
            selectedOptions.value[idx] = true
          }
        }
      }
    } else {
      questionForm.correct_answer = question.correct_answer
    }
  } catch (error) {
    console.error('加载题目失败:', error)
    ElMessage.error('加载题目失败')
  }
}

const handleSubmit = async () => {
  const valid = await questionFormRef.value.validate().catch(() => false)
  if (!valid) return
  
  let submitData = { ...questionForm }
  
  if (questionForm.type === 'single' || questionForm.type === 'multiple') {
    const validOptions = options.value.filter(opt => opt.trim())
    if (validOptions.length < 2) {
      ElMessage.error('选项至少需要2个')
      return
    }
    
    submitData.options = validOptions
    
    const selectedKeys = Object.keys(selectedOptions.value).filter(k => selectedOptions.value[k])
    if (selectedKeys.length === 0) {
      ElMessage.error('请选择正确答案')
      return
    }
    
    const correctAnswers = selectedKeys.map(k => String.fromCharCode(65 + parseInt(k)))
    submitData.correct_answer = questionForm.type === 'single' ? correctAnswers[0] : correctAnswers.join(',')
  }
  
  submitting.value = true
  try {
    if (isEdit.value) {
      await questionApi.updateQuestion(route.params.id, submitData)
      ElMessage.success('更新成功')
    } else {
      await questionApi.createQuestion(submitData)
      ElMessage.success('创建成功')
    }
    router.push('/questions')
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadQuestion()
})
</script>
