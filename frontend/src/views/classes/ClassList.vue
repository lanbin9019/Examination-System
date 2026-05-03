<template>
  <div class="page-container">
    <div class="page-header">
      <h2 class="page-title">班级管理</h2>
      <el-button type="primary" @click="showCreateDialog = true" v-if="userStore.isTeacher">
        <el-icon><Plus /></el-icon>
        创建班级
      </el-button>
    </div>
    
    <div class="card-container">
      <el-table :data="classes" style="width: 100%" v-loading="loading">
        <el-table-column prop="name" label="班级名称" />
        <el-table-column prop="subject" label="科目" />
        <el-table-column prop="teacher_name" label="教师" v-if="userStore.isStudent" />
        <el-table-column label="学生人数">
          <template #default="{ row }">
            {{ row.students?.length || 0 }} 人
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="创建时间" width="180">
          <template #default="{ row }">
            {{ formatDate(row.created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button type="primary" link @click="viewDetail(row)">详情</el-button>
            <el-button 
              v-if="userStore.isTeacher" 
              type="primary" 
              link 
              @click="editClass(row)"
            >编辑</el-button>
            <el-button 
              v-if="userStore.isTeacher" 
              type="danger" 
              link 
              @click="deleteClass(row)"
            >删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>
    
    <el-dialog
      v-model="showCreateDialog"
      :title="editingClass ? '编辑班级' : '创建班级'"
      width="500px"
    >
      <el-form :model="classForm" :rules="classRules" label-width="80px">
        <el-form-item label="班级名称" prop="name">
          <el-input v-model="classForm.name" placeholder="请输入班级名称" />
        </el-form-item>
        <el-form-item label="科目" prop="subject">
          <el-select v-model="classForm.subject" placeholder="请选择科目" style="width: 100%">
            <el-option label="高等数学" value="高等数学" />
            <el-option label="线性代数" value="线性代数" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreateDialog = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit" :loading="submitting">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/user'
import * as classApi from '@/api/classes'

const router = useRouter()
const userStore = useUserStore()

const loading = ref(false)
const submitting = ref(false)
const classes = ref([])
const showCreateDialog = ref(false)
const editingClass = ref(null)

const classForm = reactive({
  name: '',
  subject: ''
})

const classRules = {
  name: [{ required: true, message: '请输入班级名称', trigger: 'blur' }],
  subject: [{ required: true, message: '请选择科目', trigger: 'change' }]
}

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const loadClasses = async () => {
  loading.value = true
  try {
    const data = await classApi.getClasses()
    classes.value = data
  } catch (error) {
    console.error('加载班级失败:', error)
  } finally {
    loading.value = false
  }
}

const viewDetail = (row) => {
  router.push(`/classes/${row.id}`)
}

const editClass = (row) => {
  editingClass.value = row
  classForm.name = row.name
  classForm.subject = row.subject
  showCreateDialog.value = true
}

const deleteClass = async (row) => {
  try {
    await ElMessageBox.confirm('确定要删除该班级吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await classApi.deleteClass(row.id)
    ElMessage.success('删除成功')
    loadClasses()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除失败:', error)
    }
  }
}

const handleSubmit = async () => {
  submitting.value = true
  try {
    if (editingClass.value) {
      await classApi.updateClass(editingClass.value.id, classForm)
      ElMessage.success('更新成功')
    } else {
      await classApi.createClass(classForm)
      ElMessage.success('创建成功')
    }
    
    showCreateDialog.value = false
    editingClass.value = null
    classForm.name = ''
    classForm.subject = ''
    loadClasses()
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadClasses()
})
</script>
