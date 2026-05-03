<template>
  <div class="page-container">
    <div class="page-header">
      <h2 class="page-title">考试管理</h2>
      <el-button type="primary" @click="$router.push('/exams/create')" v-if="userStore.isTeacher">
        <el-icon><Plus /></el-icon>
        新建考试
      </el-button>
    </div>
    
    <div class="card-container">
      <div class="search-bar">
        <el-select v-model="searchForm.status" placeholder="考试状态" clearable style="width: 150px">
          <el-option label="草稿" value="draft" />
          <el-option label="已发布" value="published" />
          <el-option label="已结束" value="finished" />
        </el-select>
        <el-button type="primary" @click="loadExams">查询</el-button>
      </div>
      
      <el-table :data="exams" style="width: 100%" v-loading="loading">
        <el-table-column prop="title" label="考试名称" />
        <el-table-column prop="subject" label="科目" />
        <el-table-column prop="class_name" label="班级" />
        <el-table-column prop="duration" label="时长" width="100">
          <template #default="{ row }">
            {{ row.duration }} 分钟
          </template>
        </el-table-column>
        <el-table-column prop="total_score" label="总分" width="80" />
        <el-table-column prop="question_count" label="题数" width="80">
          <template #default="{ row }">
            {{ row.question_count || 0 }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="250">
          <template #default="{ row }">
            <el-button type="primary" link @click="viewExam(row)">详情</el-button>
            <template v-if="userStore.isTeacher">
              <el-button 
                v-if="row.status === 'draft'" 
                type="primary" 
                link 
                @click="editExam(row)"
              >编辑</el-button>
              <el-button 
                v-if="row.status === 'draft'" 
                type="success" 
                link 
                @click="publishExam(row)"
              >发布</el-button>
              <el-button 
                v-if="row.status !== 'draft'" 
                type="primary" 
                link 
                @click="viewStatistics(row)"
              >统计</el-button>
            </template>
            <template v-else>
              <el-button 
                v-if="row.status === 'published' && !row.submitted" 
                type="success" 
                link 
                @click="takeExam(row)"
              >参加考试</el-button>
              <el-button 
                v-if="row.submitted" 
                type="primary" 
                link 
                @click="viewScore(row)"
              >查看成绩</el-button>
            </template>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/user'
import * as examApi from '@/api/exams'

const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const exams = ref([])

const searchForm = reactive({
  status: ''
})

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

const loadExams = async () => {
  loading.value = true
  try {
    const params = {}
    if (searchForm.status) {
      params.status = searchForm.status
    }
    exams.value = await examApi.getExams(params)
  } catch (error) {
    console.error('加载考试失败:', error)
  } finally {
    loading.value = false
  }
}

const viewExam = (row) => {
  router.push(`/exams/${row.id}`)
}

const editExam = (row) => {
  router.push(`/exams/edit/${row.id}`)
}

const publishExam = async (row) => {
  try {
    await ElMessageBox.confirm('确定要发布该考试吗？发布后学生即可参加考试。', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await examApi.updateExam(row.id, { status: 'published' })
    ElMessage.success('发布成功')
    loadExams()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('发布失败:', error)
    }
  }
}

const viewStatistics = (row) => {
  router.push(`/statistics/exam/${row.id}`)
}

const takeExam = (row) => {
  router.push(`/exam/take/${row.id}`)
}

const viewScore = (row) => {
  if (row.submission?.id) {
    router.push(`/scores/detail/${row.submission.id}`)
  }
}

onMounted(() => {
  loadExams()
})
</script>
