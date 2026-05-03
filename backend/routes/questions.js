const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const { subject, type, difficulty, page = 1, pageSize = 20 } = req.query;
    const { role, id: userId } = req.user;
    
    let sql = `SELECT q.*, u.name as creator_name FROM questions q 
               JOIN users u ON q.created_by = u.id WHERE 1=1`;
    const params = [];
    
    if (subject) {
      sql += ' AND q.subject = ?';
      params.push(subject);
    }
    
    if (type) {
      sql += ' AND q.type = ?';
      params.push(type);
    }
    
    if (difficulty) {
      sql += ' AND q.difficulty = ?';
      params.push(difficulty);
    }
    
    const countSql = sql.replace('SELECT q.*, u.name as creator_name', 'SELECT COUNT(*) as total');
    const countResult = await db.get(countSql, params);
    const total = countResult.total;
    
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    sql += ' ORDER BY q.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(pageSize), offset);
    
    const questions = await db.all(sql, params);
    
    res.json({
      questions,
      pagination: {
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        total,
        totalPages: Math.ceil(total / parseInt(pageSize))
      }
    });
  } catch (err) {
    console.error('获取题目列表错误:', err);
    res.status(500).json({ error: '获取题目列表失败' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const question = await db.get(
      `SELECT q.*, u.name as creator_name 
       FROM questions q 
       JOIN users u ON q.created_by = u.id 
       WHERE q.id = ?`,
      [id]
    );
    
    if (!question) {
      return res.status(404).json({ error: '题目不存在' });
    }
    
    if (question.options) {
      question.options = JSON.parse(question.options);
    }
    
    res.json(question);
  } catch (err) {
    console.error('获取题目详情错误:', err);
    res.status(500).json({ error: '获取题目详情失败' });
  }
});

router.post('/', requireRole('teacher'), async (req, res) => {
  try {
    const { subject, type, difficulty, content, options, correct_answer, explanation } = req.body;
    const createdBy = req.user.id;
    
    if (!subject || !type || !difficulty || !content || !correct_answer) {
      return res.status(400).json({ error: '缺少必要字段' });
    }
    
    if (!['高等数学', '线性代数'].includes(subject)) {
      return res.status(400).json({ error: '科目必须是 高等数学 或 线性代数' });
    }
    
    if (!['single', 'multiple', 'fill', 'calculation'].includes(type)) {
      return res.status(400).json({ error: '题型必须是 single(单选), multiple(多选), fill(填空), calculation(计算题)' });
    }
    
    if (!['easy', 'medium', 'hard'].includes(difficulty)) {
      return res.status(400).json({ error: '难度必须是 easy(简单), medium(中等), hard(困难)' });
    }
    
    const questionId = uuidv4();
    const optionsJson = options ? JSON.stringify(options) : null;
    
    await db.run(
      `INSERT INTO questions (id, subject, type, difficulty, content, options, correct_answer, explanation, created_by) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [questionId, subject, type, difficulty, content, optionsJson, correct_answer, explanation, createdBy]
    );
    
    const newQuestion = await db.get(
      `SELECT q.*, u.name as creator_name 
       FROM questions q 
       JOIN users u ON q.created_by = u.id 
       WHERE q.id = ?`,
      [questionId]
    );
    
    if (newQuestion.options) {
      newQuestion.options = JSON.parse(newQuestion.options);
    }
    
    res.status(201).json({
      message: '题目创建成功',
      question: newQuestion
    });
  } catch (err) {
    console.error('创建题目错误:', err);
    res.status(500).json({ error: '创建题目失败' });
  }
});

router.put('/:id', requireRole('teacher'), async (req, res) => {
  try {
    const { id } = req.params;
    const { subject, type, difficulty, content, options, correct_answer, explanation } = req.body;
    const userId = req.user.id;
    
    const question = await db.get('SELECT * FROM questions WHERE id = ?', [id]);
    
    if (!question) {
      return res.status(404).json({ error: '题目不存在' });
    }
    
    if (question.created_by !== userId) {
      return res.status(403).json({ error: '您没有权限修改此题目' });
    }
    
    const updates = [];
    const values = [];
    
    if (subject) {
      if (!['高等数学', '线性代数'].includes(subject)) {
        return res.status(400).json({ error: '科目必须是 高等数学 或 线性代数' });
      }
      updates.push('subject = ?');
      values.push(subject);
    }
    
    if (type) {
      if (!['single', 'multiple', 'fill', 'calculation'].includes(type)) {
        return res.status(400).json({ error: '题型必须是 single, multiple, fill, calculation' });
      }
      updates.push('type = ?');
      values.push(type);
    }
    
    if (difficulty) {
      if (!['easy', 'medium', 'hard'].includes(difficulty)) {
        return res.status(400).json({ error: '难度必须是 easy, medium, hard' });
      }
      updates.push('difficulty = ?');
      values.push(difficulty);
    }
    
    if (content) {
      updates.push('content = ?');
      values.push(content);
    }
    
    if (options !== undefined) {
      updates.push('options = ?');
      values.push(options ? JSON.stringify(options) : null);
    }
    
    if (correct_answer) {
      updates.push('correct_answer = ?');
      values.push(correct_answer);
    }
    
    if (explanation !== undefined) {
      updates.push('explanation = ?');
      values.push(explanation);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: '没有需要更新的字段' });
    }
    
    values.push(id);
    await db.run(`UPDATE questions SET ${updates.join(', ')} WHERE id = ?`, values);
    
    const updatedQuestion = await db.get(
      `SELECT q.*, u.name as creator_name 
       FROM questions q 
       JOIN users u ON q.created_by = u.id 
       WHERE q.id = ?`,
      [id]
    );
    
    if (updatedQuestion.options) {
      updatedQuestion.options = JSON.parse(updatedQuestion.options);
    }
    
    res.json({
      message: '题目更新成功',
      question: updatedQuestion
    });
  } catch (err) {
    console.error('更新题目错误:', err);
    res.status(500).json({ error: '更新题目失败' });
  }
});

router.delete('/:id', requireRole('teacher'), async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const question = await db.get('SELECT * FROM questions WHERE id = ?', [id]);
    
    if (!question) {
      return res.status(404).json({ error: '题目不存在' });
    }
    
    if (question.created_by !== userId) {
      return res.status(403).json({ error: '您没有权限删除此题目' });
    }
    
    const examQuestions = await db.get(
      'SELECT COUNT(*) as count FROM exam_questions WHERE question_id = ?',
      [id]
    );
    
    if (examQuestions.count > 0) {
      return res.status(400).json({ error: '该题目已被使用于考试中，无法删除' });
    }
    
    await db.run('DELETE FROM questions WHERE id = ?', [id]);
    
    res.json({ message: '题目删除成功' });
  } catch (err) {
    console.error('删除题目错误:', err);
    res.status(500).json({ error: '删除题目失败' });
  }
});

router.post('/batch', requireRole('teacher'), async (req, res) => {
  try {
    const { questions } = req.body;
    const createdBy = req.user.id;
    
    if (!questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: '请提供题目数组' });
    }
    
    const createdQuestions = [];
    
    for (const q of questions) {
      const { subject, type, difficulty, content, options, correct_answer, explanation } = q;
      
      if (!subject || !type || !difficulty || !content || !correct_answer) {
        continue;
      }
      
      const questionId = uuidv4();
      const optionsJson = options ? JSON.stringify(options) : null;
      
      await db.run(
        `INSERT INTO questions (id, subject, type, difficulty, content, options, correct_answer, explanation, created_by) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [questionId, subject, type, difficulty, content, optionsJson, correct_answer, explanation, createdBy]
      );
      
      const newQuestion = await db.get(
        `SELECT q.*, u.name as creator_name 
         FROM questions q 
         JOIN users u ON q.created_by = u.id 
         WHERE q.id = ?`,
        [questionId]
      );
      
      if (newQuestion.options) {
        newQuestion.options = JSON.parse(newQuestion.options);
      }
      
      createdQuestions.push(newQuestion);
    }
    
    res.status(201).json({
      message: `成功创建 ${createdQuestions.length} 道题目`,
      questions: createdQuestions
    });
  } catch (err) {
    console.error('批量创建题目错误:', err);
    res.status(500).json({ error: '批量创建题目失败' });
  }
});

module.exports = router;
