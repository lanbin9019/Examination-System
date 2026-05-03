const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/my', requireRole('student'), async (req, res) => {
  try {
    const studentId = req.user.id;
    const { exam_id } = req.query;
    
    let sql = `SELECT es.*, e.title, e.subject, e.total_score, c.name as class_name
               FROM exam_submissions es 
               JOIN exams e ON es.exam_id = e.id 
               JOIN classes c ON e.class_id = c.id 
               WHERE es.student_id = ?`;
    const params = [studentId];
    
    if (exam_id) {
      sql += ' AND es.exam_id = ?';
      params.push(exam_id);
    }
    
    sql += ' ORDER BY es.submitted_at DESC';
    
    const scores = await db.all(sql, params);
    
    res.json(scores);
  } catch (err) {
    console.error('获取我的成绩错误:', err);
    res.status(500).json({ error: '获取成绩失败' });
  }
});

router.get('/my/detail/:submission_id', requireRole('student'), async (req, res) => {
  try {
    const { submission_id } = req.params;
    const studentId = req.user.id;
    
    const submission = await db.get(
      `SELECT es.*, e.title, e.subject, e.total_score, e.duration, c.name as class_name
       FROM exam_submissions es 
       JOIN exams e ON es.exam_id = e.id 
       JOIN classes c ON e.class_id = c.id 
       WHERE es.id = ? AND es.student_id = ?`,
      [submission_id, studentId]
    );
    
    if (!submission) {
      return res.status(404).json({ error: '成绩记录不存在' });
    }
    
    const examQuestions = await db.all(
      `SELECT eq.*, q.subject, q.type, q.difficulty, q.content, q.options, q.correct_answer, q.explanation 
       FROM exam_questions eq 
       JOIN questions q ON eq.question_id = q.id 
       WHERE eq.exam_id = ?
       ORDER BY eq.order_index`,
      [submission.exam_id]
    );
    
    const answers = JSON.parse(submission.answers || '{}');
    const questionResults = [];
    
    for (const eq of examQuestions) {
      if (eq.options) {
        eq.options = JSON.parse(eq.options);
      }
      
      const studentAnswer = answers[eq.question_id];
      const isCorrect = checkAnswer(studentAnswer, eq.correct_answer, eq.type);
      
      questionResults.push({
        ...eq,
        student_answer: studentAnswer,
        is_correct: isCorrect,
        earned_score: isCorrect ? eq.score : 0
      });
    }
    
    submission.questions = questionResults;
    
    res.json(submission);
  } catch (err) {
    console.error('获取成绩详情错误:', err);
    res.status(500).json({ error: '获取成绩详情失败' });
  }
});

router.get('/wrong-questions', requireRole('student'), async (req, res) => {
  try {
    const studentId = req.user.id;
    const { subject, page = 1, pageSize = 20 } = req.query;
    
    let sql = `SELECT wq.*, q.subject, q.type, q.difficulty, q.content, q.options, q.explanation,
               e.title as exam_title, e.id as exam_id
               FROM wrong_questions wq 
               JOIN questions q ON wq.question_id = q.id 
               JOIN exams e ON wq.exam_id = e.id 
               WHERE wq.student_id = ?`;
    const params = [studentId];
    
    if (subject) {
      sql += ' AND q.subject = ?';
      params.push(subject);
    }
    
    const countSql = sql.replace('SELECT wq.*, q.subject, q.type, q.difficulty, q.content, q.options, q.explanation, e.title as exam_title, e.id as exam_id', 'SELECT COUNT(*) as total');
    const countResult = await db.get(countSql, params);
    const total = countResult.total;
    
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    sql += ' ORDER BY wq.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(pageSize), offset);
    
    const wrongQuestions = await db.all(sql, params);
    
    for (const wq of wrongQuestions) {
      if (wq.options) {
        wq.options = JSON.parse(wq.options);
      }
    }
    
    res.json({
      wrong_questions: wrongQuestions,
      pagination: {
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        total,
        totalPages: Math.ceil(total / parseInt(pageSize))
      }
    });
  } catch (err) {
    console.error('获取错题集错误:', err);
    res.status(500).json({ error: '获取错题集失败' });
  }
});

router.get('/class/:class_id', requireRole('teacher'), async (req, res) => {
  try {
    const { class_id } = req.params;
    const teacherId = req.user.id;
    const { exam_id } = req.query;
    
    const classInfo = await db.get(
      `SELECT * FROM classes WHERE id = ? AND teacher_id = ?`,
      [class_id, teacherId]
    );
    
    if (!classInfo) {
      return res.status(404).json({ error: '班级不存在或您没有权限查看' });
    }
    
    let sql = `SELECT es.*, u.name as student_name, u.student_id, e.title, e.subject, e.total_score
               FROM exam_submissions es 
               JOIN users u ON es.student_id = u.id 
               JOIN exams e ON es.exam_id = e.id 
               WHERE e.class_id = ?`;
    const params = [class_id];
    
    if (exam_id) {
      sql += ' AND es.exam_id = ?';
      params.push(exam_id);
    }
    
    sql += ' ORDER BY e.created_at DESC, es.score DESC';
    
    const scores = await db.all(sql, params);
    
    res.json(scores);
  } catch (err) {
    console.error('获取班级成绩错误:', err);
    res.status(500).json({ error: '获取班级成绩失败' });
  }
});

router.get('/statistics/exam/:exam_id', requireRole('teacher'), async (req, res) => {
  try {
    const { exam_id } = req.params;
    const teacherId = req.user.id;
    
    const exam = await db.get(
      `SELECT e.*, c.name as class_name, COUNT(DISTINCT cs.student_id) as total_students
       FROM exams e 
       JOIN classes c ON e.class_id = c.id 
       LEFT JOIN class_students cs ON c.id = cs.class_id 
       WHERE e.id = ? AND e.teacher_id = ?
       GROUP BY e.id`,
      [exam_id, teacherId]
    );
    
    if (!exam) {
      return res.status(404).json({ error: '考试不存在或您没有权限查看' });
    }
    
    const submissions = await db.all(
      `SELECT es.score 
       FROM exam_submissions es 
       WHERE es.exam_id = ?
       ORDER BY es.score`,
      [exam_id]
    );
    
    const submittedCount = submissions.length;
    
    if (submittedCount === 0) {
      return res.json({
        exam,
        statistics: {
          total_students: exam.total_students,
          submitted_count: 0,
          unsubmitted_count: exam.total_students
        }
      });
    }
    
    const scores = submissions.map(s => s.score);
    const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
    const maxScore = Math.max(...scores);
    const minScore = Math.min(...scores);
    
    const medianScore = scores.length % 2 === 0 
      ? (scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2
      : scores[Math.floor(scores.length / 2)];
    
    const scoreDistribution = {
      excellent: 0,
      good: 0,
      medium: 0,
      pass: 0,
      fail: 0
    };
    
    const passScore = exam.total_score * 0.6;
    
    for (const score of scores) {
      const percentage = score / exam.total_score;
      if (percentage >= 0.9) scoreDistribution.excellent++;
      else if (percentage >= 0.8) scoreDistribution.good++;
      else if (percentage >= 0.7) scoreDistribution.medium++;
      else if (percentage >= 0.6) scoreDistribution.pass++;
      else scoreDistribution.fail++;
    }
    
    const passCount = scores.filter(s => s >= passScore).length;
    const passRate = passCount / scores.length;
    
    const examQuestions = await db.all(
      `SELECT eq.question_id, eq.score, q.content, q.type,
       COUNT(DISTINCT wq.id) as wrong_count
       FROM exam_questions eq 
       JOIN questions q ON eq.question_id = q.id 
       LEFT JOIN wrong_questions wq ON eq.question_id = wq.question_id AND wq.exam_id = ?
       WHERE eq.exam_id = ?
       GROUP BY eq.question_id
       ORDER BY eq.order_index`,
      [exam_id, exam_id]
    );
    
    const questionAnalysis = examQuestions.map(q => ({
      ...q,
      correct_rate: submittedCount > 0 ? (submittedCount - q.wrong_count) / submittedCount : 0
    }));
    
    res.json({
      exam,
      statistics: {
        total_students: exam.total_students,
        submitted_count: submittedCount,
        unsubmitted_count: exam.total_students - submittedCount,
        avg_score: parseFloat(avgScore.toFixed(2)),
        max_score: maxScore,
        min_score: minScore,
        median_score: medianScore,
        pass_score: passScore,
        pass_count: passCount,
        pass_rate: parseFloat(passRate.toFixed(4)),
        score_distribution: scoreDistribution,
        question_analysis: questionAnalysis
      }
    });
  } catch (err) {
    console.error('获取考试统计错误:', err);
    res.status(500).json({ error: '获取考试统计失败' });
  }
});

router.get('/statistics/class/:class_id', requireRole('teacher'), async (req, res) => {
  try {
    const { class_id } = req.params;
    const teacherId = req.user.id;
    
    const classInfo = await db.get(
      `SELECT c.*, u.name as teacher_name,
       COUNT(DISTINCT cs.student_id) as total_students
       FROM classes c 
       JOIN users u ON c.teacher_id = u.id 
       LEFT JOIN class_students cs ON c.id = cs.class_id 
       WHERE c.id = ? AND c.teacher_id = ?
       GROUP BY c.id`,
      [class_id, teacherId]
    );
    
    if (!classInfo) {
      return res.status(404).json({ error: '班级不存在或您没有权限查看' });
    }
    
    const exams = await db.all(
      `SELECT e.id, e.title, e.subject, e.total_score, e.created_at,
       COUNT(DISTINCT es.id) as submitted_count
       FROM exams e 
       LEFT JOIN exam_submissions es ON e.id = es.exam_id 
       WHERE e.class_id = ?
       GROUP BY e.id
       ORDER BY e.created_at DESC`,
      [class_id]
    );
    
    const studentScores = await db.all(
      `SELECT u.id, u.name, u.student_id,
       COUNT(DISTINCT es.exam_id) as exam_count,
       AVG(es.score) as avg_score,
       SUM(es.score) as total_score
       FROM users u 
       JOIN class_students cs ON u.id = cs.student_id 
       LEFT JOIN exam_submissions es ON u.id = es.student_id AND es.exam_id IN (SELECT id FROM exams WHERE class_id = ?)
       WHERE cs.class_id = ?
       GROUP BY u.id
       ORDER BY avg_score DESC`,
      [class_id, class_id]
    );
    
    const subjectStats = await db.all(
      `SELECT e.subject,
       COUNT(DISTINCT e.id) as exam_count,
       COUNT(DISTINCT es.id) as submission_count,
       AVG(es.score) as avg_score,
       AVG(e.total_score) as avg_total_score
       FROM exams e 
       LEFT JOIN exam_submissions es ON e.id = es.exam_id 
       WHERE e.class_id = ?
       GROUP BY e.subject`,
      [class_id]
    );
    
    res.json({
      class: classInfo,
      exams,
      student_scores: studentScores,
      subject_statistics: subjectStats
    });
  } catch (err) {
    console.error('获取班级统计错误:', err);
    res.status(500).json({ error: '获取班级统计失败' });
  }
});

router.get('/student/:student_id', requireRole('teacher'), async (req, res) => {
  try {
    const { student_id } = req.params;
    const teacherId = req.user.id;
    
    const student = await db.get(
      `SELECT u.id, u.name, u.student_id, u.email, u.created_at
       FROM users u 
       WHERE u.id = ? AND u.role = 'student'`,
      [student_id]
    );
    
    if (!student) {
      return res.status(404).json({ error: '学生不存在' });
    }
    
    const scores = await db.all(
      `SELECT es.*, e.title, e.subject, e.total_score, c.name as class_name
       FROM exam_submissions es 
       JOIN exams e ON es.exam_id = e.id 
       JOIN classes c ON e.class_id = c.id 
       WHERE es.student_id = ? AND e.teacher_id = ?
       ORDER BY es.submitted_at DESC`,
      [student_id, teacherId]
    );
    
    let stats = null;
    if (scores.length > 0) {
      const scoreValues = scores.map(s => s.score);
      stats = {
        exam_count: scores.length,
        avg_score: parseFloat((scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length).toFixed(2)),
        max_score: Math.max(...scoreValues),
        min_score: Math.min(...scoreValues)
      };
    }
    
    res.json({
      student,
      scores,
      statistics: stats
    });
  } catch (err) {
    console.error('获取学生成绩错误:', err);
    res.status(500).json({ error: '获取学生成绩失败' });
  }
});

function checkAnswer(studentAnswer, correctAnswer, questionType) {
  if (studentAnswer === undefined || studentAnswer === null) {
    return false;
  }
  
  const studentStr = String(studentAnswer).trim();
  const correctStr = String(correctAnswer).trim();
  
  if (questionType === 'multiple') {
    try {
      let studentArr;
      if (typeof studentAnswer === 'string') {
        studentArr = studentAnswer.split(',').map(s => s.trim()).sort();
      } else if (Array.isArray(studentAnswer)) {
        studentArr = studentAnswer.map(s => String(s).trim()).sort();
      } else {
        studentArr = [String(studentAnswer).trim()];
      }
      
      let correctArr;
      if (typeof correctAnswer === 'string') {
        correctArr = correctAnswer.split(',').map(s => s.trim()).sort();
      } else if (Array.isArray(correctAnswer)) {
        correctArr = correctAnswer.map(s => String(s).trim()).sort();
      } else {
        correctArr = [String(correctAnswer).trim()];
      }
      
      return JSON.stringify(studentArr) === JSON.stringify(correctArr);
    } catch (e) {
      return studentStr === correctStr;
    }
  }
  
  if (questionType === 'fill') {
    return studentStr.toLowerCase() === correctStr.toLowerCase();
  }
  
  if (questionType === 'calculation') {
    return studentStr === correctStr;
  }
  
  return studentStr === correctStr;
}

module.exports = router;
