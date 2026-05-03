<template>
  <div class="page-container">
    <div class="page-header">
      <el-button @click="$router.back()">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <h2 class="page-title">{{ exam?.title }}</h2>
    </div>
    
    <el-row :gutter="20">
      <el-col :span="8">
        <div class="card-container">
          <h3 style="margin-bottom: 20px">考试信息</h3>
          <el-descriptions :column="1" border>
            <el-descriptions-item label="科目">{{ exam?.subject }}</el-descriptions-item>
            <el-descriptions-item label="班级">{{ exam?.class_name }}</el-descriptions-item>
            <el-descriptions-item label="时长">{{ exam?.duration }} 分钟</el-descriptions-item>
            <el-descriptions-item label="总分">{{ exam?.total_score }} 分</el-descriptions-item>
            <el-descriptions-item label="题数">{{ exam?.questions?.length || 0 }} 题</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="getStatusType(exam?.status)">{{ getStatusText(exam?.status) }}</el-tag>
            </el-descriptions-item>
          </el-descriptions>
          
          <div style="margin-top: 20px">
            <template v-if="userStore.isTeacher">
              <el-button 
                v-if="exam?.status === 'draft'" 
                type="primary" 
                @click="publishExam"
                style="width: 100%; margin-bottom: 10px"
              >
                发布考试
              </el-button>
              <el-button 
                v-if="exam?.status !== 'draft'" 
                type="success" 
                @click="viewStatistics"
                style="width: 100%; margin-bottom: 10px"
              >
                成绩统计
              </el-button>
              <el-button 
                v-if="exam?.status === 'draft'" 
                type="primary" 
                plain
                @click="editExam"
                style="width: 100%"
              >
                编辑考试
              </el-button>
            </template>
            <template v-else>
              <el-button 
                v-if="exam?.status === 'published' && !exam?.submitted" 
                type="success" 
                @click="takeExam"
                style="width: 100%"
              >
                参加考试
              </el-button>
              <el-button 
                v-if="exam?.submitted" 
                type="primary" 
                @click="viewScore"
                style="width: 100%"
              >
                查看成绩
              </el-button>
            </template>
          </div>
        </div>
      </el-col>
      
      <el-col :span="16">
        <div class="card-container">
          <h3 style="margin-bottom: 20px">题目列表</h3>
          <el-table :data="exam?.questions || []" style="width: 100%" v-loading="loading">
            <el-table-column prop="order_index" label="序号" width="60" />
            <el-table-column prop="type" label="题型" width="100">
              <template #default="{ row }">
                <span :class="`question-type type-${row.type}`">
                  {{ getTypeText(row.type) }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="content" label="题目内容" min-width="300" show-overflow-tooltip />
            <el-table-column prop="score" label="分值" width="80" />
            <el-table-column prop="difficulty" label="难度" width="80">
              <template #default="{ row }">
                <el-tag :type="getDifficultyType(row.difficulty)" size="small">
                  {{ getDifficultyText(row.difficulty) }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
        
        <div class="card-container" style="margin-top: 20px" v-if="userStore.isTeacher">
          <h3 style="margin-bottom: 20px">提交情况</h3>
          <el-table :data="submissions" style="width: 100%" v-loading="loadingSubmissions">
            <el-table-column prop="student_name" label="学生" />
            <el-table-column prop="student_id" label="学号" />
            <el-table-column prop="score" label="得分" width="100">
              <template #default="{ row }">
                <span :style="{ color: row.score >= exam?.total_score * 0.6 ? '#67c23a' : '#f56c6c' }">
                  {{ row.score }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="submitted_at" label="提交时间" width="180">
              <template #default="{ row }">
                {{ formatDate(row.submitted_at) }}
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/user'
import * as examApi from '@/api/exams'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const loadingSubmissions = ref(false)
const exam = ref(null)
const submissions = ref([])

const getStatusType = (status) => {
  const typeMap = {
    draft: 'info',
    published: 'success',
    finished: 'danger'
  }
  return typeMap[status] || 'info'
}

const getStatusText = (status) => {
  const textMap = {
    draft: '草稿',
    published: '已发布',
    finished: '已结束'
  }
  return textMap[status] || status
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

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const loadExam = async () => {
  loading.value = true
  try {
    exam.value = await examApi.getExam(route.params.id)
  } catch (error) {
    console.error('加载考试失败:', error)
  } finally {
    loading.value = false
  }
}

const loadSubmissions = async () => {
  if (!userStore.isTeacher) return
  
  loadingSubmissions.value = true
  try {
    submissions.value = await examApi.getExamSubmissions(route.params.id)
  } catch (error) {
    console.error('加载提交列表失败:', error)
  } finally {
    loadingSubmissions.value = false
  }
}

const publishExam = async () => {
  try {
    await ElMessageBox.confirm('确定要发布该考试吗？发布后学生即可参加考试。', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await examApi.updateExam(exam.value.id, { status: 'published' })
    ElMessage.success('发布成功')
    loadExam()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('发布失败:', error)
    }
  }
}

const editExam = () => {
  router.push(`/exams/edit/${exam.value.id}`)
}

const viewStatistics = () => {
  router.push(`/statistics/exam/${exam.value.id}`)
}

const takeExam = () => {
  router.push(`/exam/take/${exam.value.id}`)
}

const viewScore = () => {
  if (exam.value.submission?.id) {
    router.push(`/scores/detail/${exam.value.submission.id}`)
  }
}

onMounted(() => {
  loadExam()
  loadSubmissions()
})
</script>
