<template>
  <div class="page-container">
    <div class="page-header">
      <el-button @click="$router.back()">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <h2 class="page-title">班级成绩统计</h2>
    </div>
    
    <div v-if="loading">
      <el-skeleton :rows="8" animated />
    </div>
    
    <template v-else>
      <el-row :gutter="20" style="margin-bottom: 20px">
        <el-col :span="6">
          <div class="stat-card">
            <div class="stat-value" style="color: #409eff">{{ classData?.total_students }}</div>
            <div class="stat-label">班级人数</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card">
            <div class="stat-value" style="color: #67c23a">{{ classData?.exams?.length || 0 }}</div>
            <div class="stat-label">考试次数</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card">
            <div class="stat-value" style="color: #e6a23c">
              {{ classData?.student_scores?.length || 0 }}
            </div>
            <div class="stat-label">有成绩学生</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card">
            <div class="stat-value" style="color: #909399">
              {{ classData?.student_scores?.[0]?.avg_score?.toFixed(1) || 0 }}
            </div>
            <div class="stat-label">平均最高分</div>
          </div>
        </el-col>
      </el-row>
      
      <el-row :gutter="20">
        <el-col :span="16">
          <div class="card-container">
            <h3 style="margin-bottom: 20px">学生成绩排名</h3>
            <el-table :data="sortedStudents" style="width: 100%">
              <el-table-column prop="rank" label="排名" width="80">
                <template #default="{ $index }">
                  <el-tag v-if="$index < 3" :type="getRankType($index)">
                    {{ $index + 1 }}
                  </el-tag>
                  <span v-else>{{ $index + 1 }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="name" label="姓名" />
              <el-table-column prop="student_id" label="学号" />
              <el-table-column prop="exam_count" label="参加考试数" width="120">
                <template #default="{ row }">
                  {{ row.exam_count || 0 }} 次
                </template>
              </el-table-column>
              <el-table-column prop="avg_score" label="平均分" width="100">
                <template #default="{ row }">
                  <span :style="{ color: (row.avg_score || 0) >= 60 ? '#67c23a' : '#f56c6c', fontWeight: 'bold' }">
                    {{ row.avg_score?.toFixed(1) || 0 }}
                  </span>
                </template>
              </el-table-column>
              <el-table-column prop="total_score" label="总分" width="100">
                <template #default="{ row }">
                  {{ row.total_score || 0 }}
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-col>
        
        <el-col :span="8">
          <div class="card-container">
            <h3 style="margin-bottom: 20px">考试列表</h3>
            <div v-for="exam in classData?.exams || []" :key="exam.id" style="margin-bottom: 15px; padding: 15px; background: #f5f7fa; border-radius: 8px">
              <div style="display: flex; justify-content: space-between; align-items: center">
                <div>
                  <div style="font-weight: bold; margin-bottom: 5px">{{ exam.title }}</div>
                  <div style="color: #909399; font-size: 13px">
                    已提交: {{ exam.submitted_count }} 人
                  </div>
                </div>
                <el-button type="primary" link size="small" @click="viewExamStats(exam)">
                  查看详情
                </el-button>
              </div>
            </div>
            <el-empty v-if="(!classData?.exams || classData.exams.length === 0)" description="暂无考试" :image-size="80" />
          </div>
          
          <div class="card-container" style="margin-top: 20px">
            <h3 style="margin-bottom: 20px">科目统计</h3>
            <div v-for="stat in classData?.subject_statistics || []" :key="stat.subject" style="margin-bottom: 15px">
              <div style="display: flex; justify-content: space-between; margin-bottom: 5px">
                <span style="font-weight: bold">{{ stat.subject }}</span>
                <span style="color: #909399">平均分: {{ stat.avg_score?.toFixed(1) || 0 }}</span>
              </div>
              <el-progress 
                :percentage="((stat.avg_score || 0) / 100) * 100" 
                :status="(stat.avg_score || 0) >= 60 ? 'success' : 'exception'"
                :stroke-width="10"
              />
              <div style="display: flex; justify-content: space-between; margin-top: 5px; font-size: 12px; color: #909399">
                <span>考试: {{ stat.exam_count }} 次</span>
                <span>总分: {{ stat.avg_total_score?.toFixed(1) || 0 }}</span>
              </div>
            </div>
            <el-empty v-if="(!classData?.subject_statistics || classData.subject_statistics.length === 0)" description="暂无统计数据" :image-size="60" />
          </div>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import * as scoreApi from '@/api/scores'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const classData = ref(null)

const sortedStudents = computed(() => {
  if (!classData.value?.student_scores) return []
  const students = [...classData.value.student_scores]
  return students.sort((a, b) => (b.avg_score || 0) - (a.avg_score || 0))
})

const getRankType = (index) => {
  if (index === 0) return 'warning'
  if (index === 1) return 'info'
  if (index === 2) return 'danger'
  return ''
}

const viewExamStats = (exam) => {
  router.push(`/statistics/exam/${exam.id}`)
}

const loadClassData = async () => {
  loading.value = true
  try {
    classData.value = await scoreApi.getClassStatistics(route.params.classId)
  } catch (error) {
    console.error('加载班级统计失败:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadClassData()
})
</script>
