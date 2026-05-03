const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const { role, id: userId } = req.user;
    const { status, class_id } = req.query;
    
    let sql = `SELECT e.*, c.name as class_name, u.name as teacher_name 
               FROM exams e 
               JOIN classes c ON e.class_id = c.id 
               JOIN users u ON e.teacher_id = u.id 
               WHERE 1=1`;
    const params = [];
    
    if (role === 'teacher') {
      sql += ' AND e.teacher_id = ?';
      params.push(userId);
    } else {
      sql += ` AND e.class_id IN (SELECT class_id FROM class_students WHERE student_id = ?)`;
      params.push(userId);
    }
    
    if (status) {
      sql += ' AND e.status = ?';
      params.push(status);
    }
    
    if (class_id) {
      sql += ' AND e.class_id = ?';
      params.push(class_id);
    }
    
    sql += ' ORDER BY e.created_at DESC';
    
    const exams = await db.all(sql, params);
    
    for (const exam of exams) {
      const questionCount = await db.get(
        `SELECT COUNT(*) as count FROM exam_questions WHERE exam_id = ?`,
        [exam.id]
      );
      exam.question_count = questionCount.count;
      
      if (role === 'student') {
        const submission = await db.get(
          `SELECT * FROM exam_submissions WHERE exam_id = ? AND student_id = ?`,
          [exam.id, userId]
        );
        exam.submitted = !!submission;
        exam.submission = submission;
      }
    }
    
    res.json(exams);
  } catch (err) {
    console.error('获取考试列表错误:', err);
    res.status(500).json({ error: '获取考试列表失败' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { role, id: userId } = req.user;
    
    let exam = await db.get(
      `SELECT e.*, c.name as class_name, u.name as teacher_name 
       FROM exams e 
       JOIN classes c ON e.class_id = c.id 
       JOIN users u ON e.teacher_id = u.id 
       WHERE e.id = ?`,
      [id]
    );
    
    if (!exam) {
      return res.status(404).json({ error: '考试不存在' });
    }
    
    if (role === 'student') {
      const studentInClass = await db.get(
        `SELECT * FROM class_students WHERE class_id = ? AND student_id = ?`,
        [exam.class_id, userId]
      );
      
      if (!studentInClass) {
        return res.status(403).json({ error: '您没有权限访问此考试' });
      }
      
      const submission = await db.get(
        `SELECT * FROM exam_submissions WHERE exam_id = ? AND student_id = ?`,
        [id, userId]
      );
      exam.submitted = !!submission;
      exam.submission = submission;
    }
    
    const examQuestions = await db.all(
      `SELECT eq.*, q.subject, q.type, q.difficulty, q.content, q.options, q.correct_answer, q.explanation 
       FROM exam_questions eq 
       JOIN questions q ON eq.question_id = q.id 
       WHERE eq.exam_id = ?
       ORDER BY eq.order_index`,
      [id]
    );
    
    for (const eq of examQuestions) {
      if (eq.options) {
        eq.options = JSON.parse(eq.options);
      }
    }
    
    exam.questions = examQuestions;
    
    res.json(exam);
  } catch (err) {
    console.error('获取考试详情错误:', err);
    res.status(500).json({ error: '获取考试详情失败' });
  }
});

router.post('/', requireRole('teacher'), async (req, res) => {
  try {
    const { title, subject, class_id, duration, total_score, start_time, end_time, questions } = req.body;
    const teacherId = req.user.id;
    
    if (!title || !subject || !class_id || !duration || !total_score) {
      return res.status(400).json({ error: '缺少必要字段' });
    }
    
    const classInfo = await db.get(
      `SELECT * FROM classes WHERE id = ? AND teacher_id = ?`,
      [class_id, teacherId]
    );
    
    if (!classInfo) {
      return res.status(404).json({ error: '班级不存在或您没有权限' });
    }
    
    const examId = uuidv4();
    
    await db.run(
      `INSERT INTO exams (id, title, subject, class_id, teacher_id, duration, total_score, start_time, end_time, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [examId, title, subject, class_id, teacherId, duration, total_score, start_time, end_time, 'draft']
    );
    
    if (questions && Array.isArray(questions) && questions.length > 0) {
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const eqId = uuidv4();
        await db.run(
          `INSERT INTO exam_questions (id, exam_id, question_id, score, order_index) 
           VALUES (?, ?, ?, ?, ?)`,
          [eqId, examId, q.question_id, q.score || 10, i + 1]
        );
      }
    }
    
    const newExam = await db.get(
      `SELECT e.*, c.name as class_name, u.name as teacher_name 
       FROM exams e 
       JOIN classes c ON e.class_id = c.id 
       JOIN users u ON e.teacher_id = u.id 
       WHERE e.id = ?`,
      [examId]
    );
    
    const examQuestions = await db.all(
      `SELECT eq.*, q.subject, q.type, q.difficulty, q.content, q.options, q.correct_answer, q.explanation 
       FROM exam_questions eq 
       JOIN questions q ON eq.question_id = q.id 
       WHERE eq.exam_id = ?
       ORDER BY eq.order_index`,
      [examId]
    );
    
    for (const eq of examQuestions) {
      if (eq.options) {
        eq.options = JSON.parse(eq.options);
      }
    }
    
    newExam.questions = examQuestions;
    newExam.question_count = examQuestions.length;
    
    res.status(201).json({
      message: '考试创建成功',
      exam: newExam
    });
  } catch (err) {
    console.error('创建考试错误:', err);
    res.status(500).json({ error: '创建考试失败' });
  }
});

router.put('/:id', requireRole('teacher'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, subject, duration, total_score, start_time, end_time, status, questions } = req.body;
    const teacherId = req.user.id;
    
    const exam = await db.get(
      `SELECT * FROM exams WHERE id = ? AND teacher_id = ?`,
      [id, teacherId]
    );
    
    if (!exam) {
      return res.status(404).json({ error: '考试不存在或您没有权限修改' });
    }
    
    const updates = [];
    const values = [];
    
    if (title) {
      updates.push('title = ?');
      values.push(title);
    }
    
    if (subject) {
      updates.push('subject = ?');
      values.push(subject);
    }
    
    if (duration) {
      updates.push('duration = ?');
      values.push(duration);
    }
    
    if (total_score) {
      updates.push('total_score = ?');
      values.push(total_score);
    }
    
    if (start_time !== undefined) {
      updates.push('start_time = ?');
      values.push(start_time);
    }
    
    if (end_time !== undefined) {
      updates.push('end_time = ?');
      values.push(end_time);
    }
    
    if (status) {
      if (!['draft', 'published', 'finished'].includes(status)) {
        return res.status(400).json({ error: '无效的考试状态' });
      }
      updates.push('status = ?');
      values.push(status);
    }
    
    if (updates.length > 0) {
      values.push(id);
      await db.run(`UPDATE exams SET ${updates.join(', ')} WHERE id = ?`, values);
    }
    
    if (questions && Array.isArray(questions)) {
      await db.run(`DELETE FROM exam_questions WHERE exam_id = ?`, [id]);
      
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const eqId = uuidv4();
        await db.run(
          `INSERT INTO exam_questions (id, exam_id, question_id, score, order_index) 
           VALUES (?, ?, ?, ?, ?)`,
          [eqId, id, q.question_id, q.score || 10, i + 1]
        );
      }
    }
    
    const updatedExam = await db.get(
      `SELECT e.*, c.name as class_name, u.name as teacher_name 
       FROM exams e 
       JOIN classes c ON e.class_id = c.id 
       JOIN users u ON e.teacher_id = u.id 
       WHERE e.id = ?`,
      [id]
    );
    
    const examQuestions = await db.all(
      `SELECT eq.*, q.subject, q.type, q.difficulty, q.content, q.options, q.correct_answer, q.explanation 
       FROM exam_questions eq 
       JOIN questions q ON eq.question_id = q.id 
       WHERE eq.exam_id = ?
       ORDER BY eq.order_index`,
      [id]
    );
    
    for (const eq of examQuestions) {
      if (eq.options) {
        eq.options = JSON.parse(eq.options);
      }
    }
    
    updatedExam.questions = examQuestions;
    updatedExam.question_count = examQuestions.length;
    
    res.json({
      message: '考试更新成功',
      exam: updatedExam
    });
  } catch (err) {
    console.error('更新考试错误:', err);
    res.status(500).json({ error: '更新考试失败' });
  }
});

router.delete('/:id', requireRole('teacher'), async (req, res) => {
  try {
    const { id } = req.params;
    const teacherId = req.user.id;
    
    const exam = await db.get(
      `SELECT * FROM exams WHERE id = ? AND teacher_id = ?`,
      [id, teacherId]
    );
    
    if (!exam) {
      return res.status(404).json({ error: '考试不存在或您没有权限删除' });
    }
    
    const submissions = await db.get(
      `SELECT COUNT(*) as count FROM exam_submissions WHERE exam_id = ?`,
      [id]
    );
    
    if (submissions.count > 0) {
      return res.status(400).json({ error: '该考试已有学生提交，无法删除' });
    }
    
    await db.run(`DELETE FROM exam_questions WHERE exam_id = ?`, [id]);
    await db.run(`DELETE FROM exams WHERE id = ?`, [id]);
    
    res.json({ message: '考试删除成功' });
  } catch (err) {
    console.error('删除考试错误:', err);
    res.status(500).json({ error: '删除考试失败' });
  }
});

router.post('/:id/submit', requireRole('student'), async (req, res) => {
  try {
    const { id } = req.params;
    const { answers } = req.body;
    const studentId = req.user.id;
    
    const exam = await db.get(
      `SELECT e.*, c.name as class_name 
       FROM exams e 
       JOIN classes c ON e.class_id = c.id 
       WHERE e.id = ?`,
      [id]
    );
    
    if (!exam) {
      return res.status(404).json({ error: '考试不存在' });
    }
    
    if (exam.status !== 'published') {
      return res.status(400).json({ error: '考试未发布或已结束' });
    }
    
    const studentInClass = await db.get(
      `SELECT * FROM class_students WHERE class_id = ? AND student_id = ?`,
      [exam.class_id, studentId]
    );
    
    if (!studentInClass) {
      return res.status(403).json({ error: '您没有权限参加此考试' });
    }
    
    const existingSubmission = await db.get(
      `SELECT * FROM exam_submissions WHERE exam_id = ? AND student_id = ?`,
      [id, studentId]
    );
    
    if (existingSubmission) {
      return res.status(400).json({ error: '您已提交过此考试' });
    }
    
    const examQuestions = await db.all(
      `SELECT eq.*, q.type, q.correct_answer 
       FROM exam_questions eq 
       JOIN questions q ON eq.question_id = q.id 
       WHERE eq.exam_id = ?
       ORDER BY eq.order_index`,
      [id]
    );
    
    let totalScore = 0;
    const wrongQuestions = [];
    
    const answersObj = answers || {};
    
    for (const eq of examQuestions) {
      const studentAnswer = answersObj[eq.question_id];
      const isCorrect = checkAnswer(studentAnswer, eq.correct_answer, eq.type);
      
      if (isCorrect) {
        totalScore += eq.score;
      } else {
        wrongQuestions.push({
          question_id: eq.question_id,
          student_answer: studentAnswer,
          correct_answer: eq.correct_answer,
          score: eq.score
        });
      }
    }
    
    const submissionId = uuidv4();
    
    await db.run(
      `INSERT INTO exam_submissions (id, exam_id, student_id, answers, score, submitted_at, graded_at) 
       VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
      [submissionId, id, studentId, JSON.stringify(answersObj), totalScore]
    );
    
    for (const wq of wrongQuestions) {
      const wqId = uuidv4();
      await db.run(
        `INSERT INTO wrong_questions (id, student_id, exam_id, question_id, student_answer, correct_answer) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [wqId, studentId, id, wq.question_id, wq.student_answer, wq.correct_answer]
      );
    }
    
    const submission = await db.get(
      `SELECT * FROM exam_submissions WHERE id = ?`,
      [submissionId]
    );
    
    res.status(201).json({
      message: '考试提交成功',
      submission,
      score: totalScore,
      total_score: exam.total_score
    });
  } catch (err) {
    console.error('提交考试错误:', err);
    res.status(500).json({ error: '提交考试失败' });
  }
});

router.get('/:id/submissions', requireRole('teacher'), async (req, res) => {
  try {
    const { id } = req.params;
    const teacherId = req.user.id;
    
    const exam = await db.get(
      `SELECT * FROM exams WHERE id = ? AND teacher_id = ?`,
      [id, teacherId]
    );
    
    if (!exam) {
      return res.status(404).json({ error: '考试不存在或您没有权限查看' });
    }
    
    const submissions = await db.all(
      `SELECT es.*, u.name as student_name, u.student_id 
       FROM exam_submissions es 
       JOIN users u ON es.student_id = u.id 
       WHERE es.exam_id = ?
       ORDER BY es.submitted_at`,
      [id]
    );
    
    res.json(submissions);
  } catch (err) {
    console.error('获取考试提交列表错误:', err);
    res.status(500).json({ error: '获取提交列表失败' });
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
