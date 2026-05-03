<template>
  <div class="page-container">
    <div class="page-header">
      <h2 class="page-title">{{ userStore.isTeacher ? '班级成绩' : '我的成绩' }}</h2>
    </div>
    
    <div class="card-container">
      <el-table :data="scores" style="width: 100%" v-loading="loading">
        <el-table-column prop="title" label="考试名称" />
        <el-table-column prop="subject" label="科目" />
        <el-table-column prop="class_name" label="班级" />
        <el-table-column prop="score" label="得分" width="100">
          <template #default="{ row }">
            <span :style="{ color: row.score >= row.total_score * 0.6 ? '#67c23a' : '#f56c6c', fontWeight: 'bold' }">
              {{ row.score }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="total_score" label="总分" width="80" />
        <el-table-column prop="submitted_at" label="提交时间" width="180">
          <template #default="{ row }">
            {{ formatDate(row.submitted_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150">
          <template #default="{ row }">
            <el-button type="primary" link @click="viewDetail(row)">详情</el-button>
          </template>
        </el-table-column>
      </el-table>
      
      <el-empty v-if="!loading && scores.length === 0" description="暂无成绩记录" />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/store/user'
import * as scoreApi from '@/api/scores'

const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const scores = ref([])

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const loadScores = async () => {
  loading.value = true
  try {
    scores.value = await scoreApi.getMyScores()
  } catch (error) {
    console.error('加载成绩失败:', error)
  } finally {
    loading.value = false
  }
}

const viewDetail = (row) => {
  router.push(`/scores/detail/${row.id}`)
}

onMounted(() => {
  loadScores()
})
</script>
