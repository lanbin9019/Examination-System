<template>
  <el-container class="main-layout">
    <el-header class="main-header">
      <div class="logo">
        <el-icon size="24"><Document /></el-icon>
        <span class="logo-text">在线考试系统</span>
      </div>
      <div class="header-right">
        <el-dropdown @command="handleCommand">
          <span class="user-info">
            <el-icon><User /></el-icon>
            {{ userStore.user?.name || userStore.user?.username }}
            <el-tag :type="userStore.isTeacher ? 'primary' : 'success'" size="small" style="margin-left: 8px">
              {{ userStore.roleName }}
            </el-tag>
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="profile">
                <el-icon><User /></el-icon>
                个人信息
              </el-dropdown-item>
              <el-dropdown-item divided command="logout">
                <el-icon><SwitchButton /></el-icon>
                退出登录
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </el-header>
    <el-container>
      <el-aside width="200px" class="main-aside">
        <el-menu
        :default-active="activeMenu"
        router
        background-color="#304156"
        text-color="#bfcbd9"
        active-text-color="#409eff"
      >
        <el-menu-item index="/dashboard">
          <el-icon><HomeFilled /></el-icon>
          <span>首页</span>
        </el-menu-item>
        
        <el-menu-item index="/classes" v-if="userStore.isTeacher">
          <el-icon><OfficeBuilding /></el-icon>
          <span>班级管理</span>
        </el-menu-item>
        
        <el-menu-item index="/questions" v-if="userStore.isTeacher">
          <el-icon><Collection /></el-icon>
          <span>题库管理</span>
        </el-menu-item>
        
        <el-menu-item index="/exams">
          <el-icon><DocumentCopy /></el-icon>
          <span>考试管理</span>
        </el-menu-item>
        
        <el-menu-item index="/scores">
          <el-icon><DataAnalysis /></el-icon>
          <span>成绩查看</span>
        </el-menu-item>
        
        <el-menu-item index="/wrong-questions" v-if="userStore.isStudent">
          <el-icon><Warning /></el-icon>
          <span>错题集</span>
        </el-menu-item>
      </el-menu>
      </el-aside>
      <el-main class="main-content">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/store/user'
import { ElMessageBox } from 'element-plus'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const activeMenu = computed(() => route.path)

const handleCommand = async (command) => {
  if (command === 'logout') {
    try {
      await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
      userStore.logout()
      router.push('/login')
    } catch {
    }
  } else if (command === 'profile') {
    ElMessageBox.alert(`
      <div style="text-align: left;">
        <p><strong>用户名：</strong>${userStore.user?.username}</p>
        <p><strong>姓名：</strong>${userStore.user?.name}</p>
        <p><strong>角色：</strong>${userStore.roleName}</p>
        <p v-if="userStore.user?.student_id"><strong>学号：</strong>${userStore.user?.student_id}</p>
        <p v-if="userStore.user?.teacher_id"><strong>工号：</strong>${userStore.user?.teacher_id}</p>
        <p v-if="userStore.user?.email"><strong>邮箱：</strong>${userStore.user?.email}</p>
      </div>
    `, '个人信息', {
      dangerouslyUseHTMLString: true,
      confirmButtonText: '确定'
    })
  }
}
</script>

<style scoped>
.main-layout {
  height: 100vh;
}

.main-header {
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
}

.logo {
  display: flex;
  align-items: center;
  font-size: 18px;
  font-weight: bold;
  color: #303133;
}

.logo-text {
  margin-left: 10px;
}

.header-right {
  display: flex;
  align-items: center;
}

.user-info {
  display: flex;
  align-items: center;
  cursor: pointer;
  color: #606266;
}

.user-info:hover {
  color: #409eff;
}

.main-aside {
  background: #304156;
}

.main-content {
  background: #f0f2f5;
  padding: 20px;
}
</style>
