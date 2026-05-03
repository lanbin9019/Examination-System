const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const { role, id } = req.user;
    let classes;
    
    if (role === 'teacher') {
      classes = await db.all(
        `SELECT c.*, u.name as teacher_name 
         FROM classes c 
         JOIN users u ON c.teacher_id = u.id 
         WHERE c.teacher_id = ?
         ORDER BY c.created_at DESC`,
        [id]
      );
    } else {
      classes = await db.all(
        `SELECT c.*, u.name as teacher_name 
         FROM classes c 
         JOIN users u ON c.teacher_id = u.id 
         JOIN class_students cs ON c.id = cs.class_id 
         WHERE cs.student_id = ?
         ORDER BY c.created_at DESC`,
        [id]
      );
    }
    
    res.json(classes);
  } catch (err) {
    console.error('获取班级列表错误:', err);
    res.status(500).json({ error: '获取班级列表失败' });
  }
});

router.get('/all', requireRole('teacher'), async (req, res) => {
  try {
    const classes = await db.all(
      `SELECT c.*, u.name as teacher_name 
       FROM classes c 
       JOIN users u ON c.teacher_id = u.id
       ORDER BY c.created_at DESC`
    );
    
    res.json(classes);
  } catch (err) {
    console.error('获取所有班级列表错误:', err);
    res.status(500).json({ error: '获取班级列表失败' });
  }
});

router.post('/', requireRole('teacher'), async (req, res) => {
  try {
    const { name, subject } = req.body;
    const teacherId = req.user.id;
    
    if (!name || !subject) {
      return res.status(400).json({ error: '班级名称和科目不能为空' });
    }
    
    const classId = uuidv4();
    
    await db.run(
      `INSERT INTO classes (id, name, teacher_id, subject) 
       VALUES (?, ?, ?, ?)`,
      [classId, name, teacherId, subject]
    );
    
    const newClass = await db.get(
      `SELECT c.*, u.name as teacher_name 
       FROM classes c 
       JOIN users u ON c.teacher_id = u.id 
       WHERE c.id = ?`,
      [classId]
    );
    
    res.status(201).json({
      message: '班级创建成功',
      class: newClass
    });
  } catch (err) {
    console.error('创建班级错误:', err);
    res.status(500).json({ error: '创建班级失败' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { role, id: userId } = req.user;
    
    const classInfo = await db.get(
      `SELECT c.*, u.name as teacher_name 
       FROM classes c 
       JOIN users u ON c.teacher_id = u.id 
       WHERE c.id = ?`,
      [id]
    );
    
    if (!classInfo) {
      return res.status(404).json({ error: '班级不存在' });
    }
    
    if (role === 'student') {
      const studentInClass = await db.get(
        `SELECT * FROM class_students WHERE class_id = ? AND student_id = ?`,
        [id, userId]
      );
      
      if (!studentInClass && classInfo.teacher_id !== userId) {
        return res.status(403).json({ error: '您没有权限访问此班级' });
      }
    }
    
    const students = await db.all(
      `SELECT u.id, u.name, u.student_id, u.email, cs.joined_at 
       FROM class_students cs 
       JOIN users u ON cs.student_id = u.id 
       WHERE cs.class_id = ?
       ORDER BY u.name`,
      [id]
    );
    
    res.json({
      ...classInfo,
      students
    });
  } catch (err) {
    console.error('获取班级详情错误:', err);
    res.status(500).json({ error: '获取班级详情失败' });
  }
});

router.put('/:id', requireRole('teacher'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, subject } = req.body;
    const teacherId = req.user.id;
    
    const classInfo = await db.get(
      `SELECT * FROM classes WHERE id = ? AND teacher_id = ?`,
      [id, teacherId]
    );
    
    if (!classInfo) {
      return res.status(404).json({ error: '班级不存在或您没有权限修改' });
    }
    
    const updates = [];
    const values = [];
    
    if (name) {
      updates.push('name = ?');
      values.push(name);
    }
    
    if (subject) {
      updates.push('subject = ?');
      values.push(subject);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: '没有需要更新的字段' });
    }
    
    values.push(id);
    await db.run(`UPDATE classes SET ${updates.join(', ')} WHERE id = ?`, values);
    
    const updatedClass = await db.get(
      `SELECT c.*, u.name as teacher_name 
       FROM classes c 
       JOIN users u ON c.teacher_id = u.id 
       WHERE c.id = ?`,
      [id]
    );
    
    res.json({
      message: '班级更新成功',
      class: updatedClass
    });
  } catch (err) {
    console.error('更新班级错误:', err);
    res.status(500).json({ error: '更新班级失败' });
  }
});

router.delete('/:id', requireRole('teacher'), async (req, res) => {
  try {
    const { id } = req.params;
    const teacherId = req.user.id;
    
    const classInfo = await db.get(
      `SELECT * FROM classes WHERE id = ? AND teacher_id = ?`,
      [id, teacherId]
    );
    
    if (!classInfo) {
      return res.status(404).json({ error: '班级不存在或您没有权限删除' });
    }
    
    await db.run(`DELETE FROM class_students WHERE class_id = ?`, [id]);
    await db.run(`DELETE FROM classes WHERE id = ?`, [id]);
    
    res.json({ message: '班级删除成功' });
  } catch (err) {
    console.error('删除班级错误:', err);
    res.status(500).json({ error: '删除班级失败' });
  }
});

router.post('/:id/students', requireRole('teacher'), async (req, res) => {
  try {
    const { id } = req.params;
    const { student_id } = req.body;
    const teacherId = req.user.id;
    
    const classInfo = await db.get(
      `SELECT * FROM classes WHERE id = ? AND teacher_id = ?`,
      [id, teacherId]
    );
    
    if (!classInfo) {
      return res.status(404).json({ error: '班级不存在或您没有权限操作' });
    }
    
    if (!student_id) {
      return res.status(400).json({ error: '请提供学生ID或学号' });
    }
    
    const student = await db.get(
      `SELECT * FROM users WHERE (id = ? OR student_id = ?) AND role = 'student'`,
      [student_id, student_id]
    );
    
    if (!student) {
      return res.status(404).json({ error: '学生不存在' });
    }
    
    const existingEnrollment = await db.get(
      `SELECT * FROM class_students WHERE class_id = ? AND student_id = ?`,
      [id, student.id]
    );
    
    if (existingEnrollment) {
      return res.status(400).json({ error: '该学生已在班级中' });
    }
    
    await db.run(
      `INSERT INTO class_students (class_id, student_id) VALUES (?, ?)`,
      [id, student.id]
    );
    
    const enrolledStudent = await db.get(
      `SELECT u.id, u.name, u.student_id, u.email, cs.joined_at 
       FROM class_students cs 
       JOIN users u ON cs.student_id = u.id 
       WHERE cs.class_id = ? AND cs.student_id = ?`,
      [id, student.id]
    );
    
    res.status(201).json({
      message: '学生添加成功',
      student: enrolledStudent
    });
  } catch (err) {
    console.error('添加学生错误:', err);
    res.status(500).json({ error: '添加学生失败' });
  }
});

router.delete('/:id/students/:studentId', requireRole('teacher'), async (req, res) => {
  try {
    const { id, studentId } = req.params;
    const teacherId = req.user.id;
    
    const classInfo = await db.get(
      `SELECT * FROM classes WHERE id = ? AND teacher_id = ?`,
      [id, teacherId]
    );
    
    if (!classInfo) {
      return res.status(404).json({ error: '班级不存在或您没有权限操作' });
    }
    
    const enrollment = await db.get(
      `SELECT * FROM class_students WHERE class_id = ? AND student_id = ?`,
      [id, studentId]
    );
    
    if (!enrollment) {
      return res.status(404).json({ error: '该学生不在班级中' });
    }
    
    await db.run(
      `DELETE FROM class_students WHERE class_id = ? AND student_id = ?`,
      [id, studentId]
    );
    
    res.json({ message: '学生从班级中移除成功' });
  } catch (err) {
    console.error('移除学生错误:', err);
    res.status(500).json({ error: '移除学生失败' });
  }
});

module.exports = router;
