<template>
  <div class="page-container">
    <div class="page-header">
      <h2 class="page-title">欢迎回来，{{ userStore.user?.name || userStore.user?.username }}</h2>
    </div>
    
    <el-row :gutter="20" style="margin-bottom: 20px">
      <el-col :span="6">
        <div class="stat-card" @click="navigateTo('/classes')" style="cursor: pointer">
          <div class="stat-value" style="color: #409eff">{{ stats.classCount }}</div>
          <div class="stat-label">我的班级</div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card" @click="navigateTo('/exams')" style="cursor: pointer">
          <div class="stat-value" style="color: #67c23a">{{ stats.examCount }}</div>
          <div class="stat-label">考试数量</div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card" @click="navigateTo('/questions')" style="cursor: pointer">
          <div class="stat-value" style="color: #e6a23c">{{ stats.questionCount }}</div>
          <div class="stat-label">题库数量</div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="stat-value" style="color: #909399">{{ stats.studentCount }}</div>
          <div class="stat-label">学生总数</div>
        </div>
      </el-col>
    </el-row>
    
    <el-row :gutter="20">
      <el-col :span="16">
        <div class="card-container">
          <h3 style="margin-bottom: 20px">最近考试</h3>
          <el-table :data="recentExams" style="width: 100%">
            <el-table-column prop="title" label="考试名称" />
            <el-table-column prop="subject" label="科目" />
            <el-table-column prop="class_name" label="班级" />
            <el-table-column prop="question_count" label="题数">
              <template #default="{ row }">
                {{ row.question_count || 0 }} 题
              </template>
            </el-table-column>
            <el-table-column prop="status" label="状态">
              <template #default="{ row }">
                <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150">
              <template #default="{ row }">
                <el-button type="primary" link @click="viewExam(row)">查看</el-button>
                <el-button 
                  v-if="row.status === 'draft'" 
                  type="primary" 
                  link 
                  @click="editExam(row)"
                >编辑</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
      
      <el-col :span="8">
        <div class="card-container">
          <h3 style="margin-bottom: 20px">快捷操作</h3>
          <el-menu mode="vertical" background-color="#fff" text-color="#606266" active-text-color="#409eff">
            <el-menu-item @click="navigateTo('/classes')">
              <el-icon><OfficeBuilding /></el-icon>
              <span>管理班级</span>
            </el-menu-item>
            <el-menu-item @click="navigateTo('/questions/create')">
              <el-icon><CirclePlus /></el-icon>
              <span>创建题目</span>
            </el-menu-item>
            <el-menu-item @click="navigateTo('/exams/create')">
              <el-icon><Edit /></el-icon>
              <span>创建考试</span>
            </el-menu-item>
            <el-menu-item @click="navigateTo('/scores')">
              <el-icon><DataAnalysis /></el-icon>
              <span>查看成绩</span>
            </el-menu-item>
          </el-menu>
        </div>
        
        <div class="card-container" style="margin-top: 20px">
          <h3 style="margin-bottom: 20px">系统提示</h3>
          <el-alert
            title="使用说明"
            :closable="false"
            show-icon
            type="info"
            style="margin-bottom: 10px"
          >
            <template #default>
              <p>1. 先创建班级并添加学生</p>
              <p>2. 在题库中添加题目</p>
              <p>3. 创建考试并选择题目</p>
              <p>4. 发布考试后学生可参加</p>
            </template>
          </el-alert>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/store/user'
import * as classApi from '@/api/classes'
import * as examApi from '@/api/exams'
import * as questionApi from '@/api/questions'

const router = useRouter()
const userStore = useUserStore()

const stats = ref({
  classCount: 0,
  examCount: 0,
  questionCount: 0,
  studentCount: 0
})

const recentExams = ref([])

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

const navigateTo = (path) => {
  router.push(path)
}

const viewExam = (row) => {
  router.push(`/exams/${row.id}`)
}

const editExam = (row) => {
  router.push(`/exams/edit/${row.id}`)
}

const loadData = async () => {
  try {
    const [classes, exams, questions] = await Promise.all([
      classApi.getClasses(),
      examApi.getExams(),
      questionApi.getQuestions({ pageSize: 1 })
    ])
    
    stats.value.classCount = classes.length
    stats.value.examCount = exams.length
    stats.value.questionCount = questions.pagination?.total || 0
    
    let studentCount = 0
    for (const cls of classes) {
      if (cls.students?.length) {
        studentCount += cls.students.length
      }
    }
    stats.value.studentCount = studentCount
    
    recentExams.value = exams.slice(0, 5)
  } catch (error) {
    console.error('加载数据失败:', error)
  }
}

onMounted(() => {
  loadData()
})
</script>
