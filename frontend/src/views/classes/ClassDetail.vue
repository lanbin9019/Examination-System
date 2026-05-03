<template>
  <div class="page-container">
    <div class="page-header">
      <el-button @click="$router.back()">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <h2 class="page-title">{{ classInfo?.name }} - 详情</h2>
    </div>
    
    <el-row :gutter="20">
      <el-col :span="8">
        <div class="card-container">
          <h3 style="margin-bottom: 20px">班级信息</h3>
          <el-descriptions :column="1" border>
            <el-descriptions-item label="班级名称">{{ classInfo?.name }}</el-descriptions-item>
            <el-descriptions-item label="科目">{{ classInfo?.subject }}</el-descriptions-item>
            <el-descriptions-item label="教师">{{ classInfo?.teacher_name }}</el-descriptions-item>
            <el-descriptions-item label="学生人数">{{ classInfo?.students?.length || 0 }} 人</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ formatDate(classInfo?.created_at) }}</el-descriptions-item>
          </el-descriptions>
          
          <div v-if="userStore.isTeacher" style="margin-top: 20px">
            <el-button type="primary" @click="showAddStudentDialog = true">
              <el-icon><Plus /></el-icon>
              添加学生
            </el-button>
          </div>
        </div>
        
        <div class="card-container" style="margin-top: 20px">
          <h3 style="margin-bottom: 20px">快捷操作</h3>
          <el-button 
            type="primary" 
            plain 
            style="width: 100%; margin-bottom: 10px"
            @click="$router.push(`/exams/create?classId=${classInfo?.id}`)"
          >
            创建考试
          </el-button>
          <el-button 
            type="success" 
            plain 
            style="width: 100%"
            @click="$router.push(`/statistics/class/${classInfo?.id}`)"
          >
            成绩统计
          </el-button>
        </div>
      </el-col>
      
      <el-col :span="16">
        <div class="card-container">
          <h3 style="margin-bottom: 20px">学生列表</h3>
          <el-table :data="classInfo?.students || []" style="width: 100%" v-loading="loading">
            <el-table-column prop="name" label="姓名" />
            <el-table-column prop="student_id" label="学号" />
            <el-table-column prop="email" label="邮箱" />
            <el-table-column prop="joined_at" label="加入时间" width="180">
              <template #default="{ row }">
                {{ formatDate(row.joined_at) }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" v-if="userStore.isTeacher">
              <template #default="{ row }">
                <el-button type="primary" link @click="viewStudent(row)">查看成绩</el-button>
                <el-button type="danger" link @click="removeStudent(row)">移除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
    </el-row>
    
    <el-dialog
      v-model="showAddStudentDialog"
      title="添加学生"
      width="500px"
    >
      <el-form :model="addStudentForm" :rules="addStudentRules" label-width="80px">
        <el-form-item label="学号/ID" prop="student_id">
          <el-input 
            v-model="addStudentForm.student_id" 
            placeholder="请输入学生学号或用户ID" 
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showAddStudentDialog = false">取消</el-button>
        <el-button type="primary" @click="handleAddStudent" :loading="adding">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/user'
import * as classApi from '@/api/classes'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const adding = ref(false)
const classInfo = ref(null)
const showAddStudentDialog = ref(false)

const addStudentForm = reactive({
  student_id: ''
})

const addStudentRules = {
  student_id: [{ required: true, message: '请输入学号或ID', trigger: 'blur' }]
}

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const loadClassDetail = async () => {
  loading.value = true
  try {
    classInfo.value = await classApi.getClassDetail(route.params.id)
  } catch (error) {
    console.error('加载班级详情失败:', error)
  } finally {
    loading.value = false
  }
}

const viewStudent = (row) => {
  router.push(`/scores?studentId=${row.id}`)
}

const removeStudent = async (row) => {
  try {
    await ElMessageBox.confirm('确定要将该学生从班级中移除吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await classApi.removeStudentFromClass(classInfo.value.id, row.id)
    ElMessage.success('移除成功')
    loadClassDetail()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('移除失败:', error)
    }
  }
}

const handleAddStudent = async () => {
  adding.value = true
  try {
    await classApi.addStudentToClass(classInfo.value.id, addStudentForm)
    ElMessage.success('添加成功')
    showAddStudentDialog.value = false
    addStudentForm.student_id = ''
    loadClassDetail()
  } catch (error) {
    console.error('添加失败:', error)
  } finally {
    adding.value = false
  }
}

onMounted(() => {
  loadClassDetail()
})
</script>
