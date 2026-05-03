import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/store/user'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/auth/Login.vue'),
    meta: { requiresAuth: false, title: '登录' }
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/auth/Register.vue'),
    meta: { requiresAuth: false, title: '注册' }
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    redirect: '/dashboard',
    meta: { requiresAuth: true },
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/Dashboard.vue'),
        meta: { title: '首页' }
      },
      {
        path: 'classes',
        name: 'Classes',
        component: () => import('@/views/classes/ClassList.vue'),
        meta: { title: '班级管理' }
      },
      {
        path: 'classes/:id',
        name: 'ClassDetail',
        component: () => import('@/views/classes/ClassDetail.vue'),
        meta: { title: '班级详情' }
      },
      {
        path: 'questions',
        name: 'Questions',
        component: () => import('@/views/questions/QuestionList.vue'),
        meta: { title: '题库管理' }
      },
      {
        path: 'questions/create',
        name: 'QuestionCreate',
        component: () => import('@/views/questions/QuestionForm.vue'),
        meta: { title: '创建题目' }
      },
      {
        path: 'questions/edit/:id',
        name: 'QuestionEdit',
        component: () => import('@/views/questions/QuestionForm.vue'),
        meta: { title: '编辑题目' }
      },
      {
        path: 'exams',
        name: 'Exams',
        component: () => import('@/views/exams/ExamList.vue'),
        meta: { title: '考试管理' }
      },
      {
        path: 'exams/create',
        name: 'ExamCreate',
        component: () => import('@/views/exams/ExamForm.vue'),
        meta: { title: '创建考试' }
      },
      {
        path: 'exams/edit/:id',
        name: 'ExamEdit',
        component: () => import('@/views/exams/ExamForm.vue'),
        meta: { title: '编辑考试' }
      },
      {
        path: 'exams/:id',
        name: 'ExamDetail',
        component: () => import('@/views/exams/ExamDetail.vue'),
        meta: { title: '考试详情' }
      },
      {
        path: 'exam/take/:id',
        name: 'ExamTake',
        component: () => import('@/views/exams/ExamTake.vue'),
        meta: { title: '在线考试' }
      },
      {
        path: 'scores',
        name: 'Scores',
        component: () => import('@/views/scores/ScoreList.vue'),
        meta: { title: '成绩查看' }
      },
      {
        path: 'scores/detail/:id',
        name: 'ScoreDetail',
        component: () => import('@/views/scores/ScoreDetail.vue'),
        meta: { title: '成绩详情' }
      },
      {
        path: 'wrong-questions',
        name: 'WrongQuestions',
        component: () => import('@/views/scores/WrongQuestions.vue'),
        meta: { title: '错题集' }
      },
      {
        path: 'statistics/class/:classId',
        name: 'ClassStatistics',
        component: () => import('@/views/statistics/ClassStatistics.vue'),
        meta: { title: '班级成绩统计' }
      },
      {
        path: 'statistics/exam/:examId',
        name: 'ExamStatistics',
        component: () => import('@/views/statistics/ExamStatistics.vue'),
        meta: { title: '考试成绩统计' }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(async (to, _from, next) => {
  document.title = to.meta.title ? `${to.meta.title} - 在线考试系统` : '在线考试系统'
  
  const userStore = useUserStore()
  
  if (to.meta.requiresAuth !== false && !userStore.isLoggedIn) {
    try {
      await userStore.fetchProfile()
    } catch {
      next({ name: 'Login', query: { redirect: to.fullPath } })
      return
    }
  }
  
  if (to.meta.requiresAuth === false && userStore.isLoggedIn) {
    next({ name: 'Dashboard' })
    return
  }
  
  next()
})

export default router
