<template>
  <div class="page-container">
    <div class="page-header">
      <el-button @click="$router.back()">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <h2 class="page-title">考试成绩统计</h2>
    </div>
    
    <div v-if="loading">
      <el-skeleton :rows="8" animated />
    </div>
    
    <template v-else>
      <el-row :gutter="20" style="margin-bottom: 20px">
        <el-col :span="6">
          <div class="stat-card">
            <div class="stat-value" style="color: #409eff">{{ statistics?.submitted_count }}</div>
            <div class="stat-label">已提交</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card">
            <div class="stat-value" style="color: #e6a23c">{{ statistics?.unsubmitted_count }}</div>
            <div class="stat-label">未提交</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card">
            <div class="stat-value" style="color: #67c23a">{{ statistics?.avg_score || 0 }}</div>
            <div class="stat-label">平均分</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card">
            <div class="stat-value" style="color: #909399">
              {{ statistics ? (statistics.pass_rate * 100).toFixed(1) : 0 }}%
            </div>
            <div class="stat-label">及格率</div>
          </div>
        </el-col>
      </el-row>
      
      <el-row :gutter="20">
        <el-col :span="12">
          <div class="card-container">
            <h3 style="margin-bottom: 20px">分数段分布</h3>
            <div ref="distributionChart" class="chart-container"></div>
          </div>
        </el-col>
        <el-col :span="12">
          <div class="card-container">
            <h3 style="margin-bottom: 20px">统计数据</h3>
            <el-descriptions :column="2" border>
              <el-descriptions-item label="最高分">{{ statistics?.max_score }}</el-descriptions-item>
              <el-descriptions-item label="最低分">{{ statistics?.min_score }}</el-descriptions-item>
              <el-descriptions-item label="中位数">{{ statistics?.median_score }}</el-descriptions-item>
              <el-descriptions-item label="及格人数">
                {{ statistics?.pass_count }} / {{ statistics?.submitted_count }}
              </el-descriptions-item>
              <el-descriptions-item label="总分">{{ exam?.total_score }} 分</el-descriptions-item>
              <el-descriptions-item label="及格线">
                {{ statistics?.pass_score }} 分
              </el-descriptions-item>
            </el-descriptions>
            
            <div style="margin-top: 20px">
              <h4 style="margin-bottom: 10px">分数分布</h4>
              <div style="display: flex; gap: 10px; flex-wrap: wrap">
                <el-tag v-if="statistics?.score_distribution?.excellent > 0">
                  优秀 (90-100): {{ statistics.score_distribution.excellent }} 人
                </el-tag>
                <el-tag v-if="statistics?.score_distribution?.good > 0" type="primary">
                  良好 (80-89): {{ statistics.score_distribution.good }} 人
                </el-tag>
                <el-tag v-if="statistics?.score_distribution?.medium > 0" type="warning">
                  中等 (70-79): {{ statistics.score_distribution.medium }} 人
                </el-tag>
                <el-tag v-if="statistics?.score_distribution?.pass > 0" type="info">
                  及格 (60-69): {{ statistics.score_distribution.pass }} 人
                </el-tag>
                <el-tag v-if="statistics?.score_distribution?.fail > 0" type="danger">
                  不及格 (0-59): {{ statistics.score_distribution.fail }} 人
                </el-tag>
              </div>
            </div>
          </div>
        </el-col>
      </el-row>
      
      <div class="card-container" style="margin-top: 20px">
        <h3 style="margin-bottom: 20px">题目正确率分析</h3>
        <div ref="questionChart" class="chart-container" style="height: 400px"></div>
      </div>
      
      <div class="card-container" style="margin-top: 20px">
        <h3 style="margin-bottom: 20px">学生成绩排名</h3>
        <el-table :data="sortedScores" style="width: 100%">
          <el-table-column prop="rank" label="排名" width="80">
            <template #default="{ $index }">
              <el-tag v-if="$index < 3" :type="getRankType($index)">
                {{ $index + 1 }}
              </el-tag>
              <span v-else>{{ $index + 1 }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="student_name" label="姓名" />
          <el-table-column prop="student_id" label="学号" />
          <el-table-column prop="score" label="得分" width="100">
            <template #default="{ row }">
              <span :style="{ color: row.score >= (statistics?.pass_score || 60) ? '#67c23a' : '#f56c6c', fontWeight: 'bold' }">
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
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import * as scoreApi from '@/api/scores'
import * as echarts from 'echarts'

const route = useRoute()

const loading = ref(false)
const exam = ref(null)
const statistics = ref(null)
const distributionChart = ref(null)
const questionChart = ref(null)
let distributionChartInstance = null
let questionChartInstance = null

const sortedScores = computed(() => {
  if (!statistics.value) return []
  const scores = [...(statistics.value.exam?.submissions || [])]
  return scores.sort((a, b) => b.score - a.score)
})

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const getRankType = (index) => {
  if (index === 0) return 'warning'
  if (index === 1) return 'info'
  if (index === 2) return 'danger'
  return ''
}

const loadStatistics = async () => {
  loading.value = true
  try {
    const data = await scoreApi.getExamStatistics(route.params.examId)
    exam.value = data.exam
    statistics.value = data.statistics
    
    nextTick(() => {
      initDistributionChart()
      initQuestionChart()
    })
  } catch (error) {
    console.error('加载统计数据失败:', error)
  } finally {
    loading.value = false
  }
}

const initDistributionChart = () => {
  if (!distributionChart.value || !statistics.value) return
  
  if (distributionChartInstance) {
    distributionChartInstance.dispose()
  }
  
  distributionChartInstance = echarts.init(distributionChart.value)
  
  const dist = statistics.value.score_distribution
  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: ['优秀(90-100)', '良好(80-89)', '中等(70-79)', '及格(60-69)', '不及格(0-59)']
    },
    yAxis: {
      type: 'value',
      name: '人数'
    },
    series: [{
      name: '人数',
      type: 'bar',
      data: [
        { value: dist.excellent, itemStyle: { color: '#67c23a' } },
        { value: dist.good, itemStyle: { color: '#409eff' } },
        { value: dist.medium, itemStyle: { color: '#e6a23c' } },
        { value: dist.pass, itemStyle: { color: '#909399' } },
        { value: dist.fail, itemStyle: { color: '#f56c6c' } }
      ],
      barWidth: '50%',
      label: {
        show: true,
        position: 'top'
      }
    }]
  }
  
  distributionChartInstance.setOption(option)
}

const initQuestionChart = () => {
  if (!questionChart.value || !statistics.value?.question_analysis) return
  
  if (questionChartInstance) {
    questionChartInstance.dispose()
  }
  
  questionChartInstance = echarts.init(questionChart.value)
  
  const questions = statistics.value.question_analysis
  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: questions.map((q, idx) => `第${q.order_index || idx + 1}题`),
      axisLabel: {
        interval: 0
      }
    },
    yAxis: {
      type: 'value',
      name: '正确率',
      max: 1,
      axisLabel: {
        formatter: '{value} * 100'
      }
    },
    series: [{
      name: '正确率',
      type: 'bar',
      data: questions.map(q => ({
        value: q.correct_rate,
        itemStyle: {
          color: q.correct_rate >= 0.6 ? '#67c23a' : '#f56c6c'
        }
      })),
      barWidth: '50%',
      label: {
        show: true,
        position: 'top',
        formatter: (params) => {
          return (params.value * 100).toFixed(1) + '%'
        }
      }
    }]
  }
  
  questionChartInstance.setOption(option)
}

const handleResize = () => {
  distributionChartInstance?.resize()
  questionChartInstance?.resize()
}

onMounted(() => {
  loadStatistics()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  distributionChartInstance?.dispose()
  questionChartInstance?.dispose()
  window.removeEventListener('resize', handleResize)
})
</script>
