const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { generateToken, authMiddleware } = require('../middleware/auth');

router.post('/register', async (req, res) => {
  try {
    const { username, password, role, name, student_id, teacher_id, email } = req.body;
    
    if (!username || !password || !role) {
      return res.status(400).json({ error: '用户名、密码和角色不能为空' });
    }
    
    if (!['teacher', 'student'].includes(role)) {
      return res.status(400).json({ error: '角色必须是 teacher 或 student' });
    }
    
    const existingUser = await db.get('SELECT * FROM users WHERE username = ?', [username]);
    if (existingUser) {
      return res.status(400).json({ error: '用户名已存在' });
    }
    
    const hashedPassword = bcrypt.hashSync(password, 10);
    const userId = uuidv4();
    
    if (role === 'student' && !student_id) {
      return res.status(400).json({ error: '学生必须提供学号' });
    }
    
    if (role === 'teacher' && !teacher_id) {
      return res.status(400).json({ error: '教师必须提供工号' });
    }
    
    await db.run(
      `INSERT INTO users (id, username, password, role, name, student_id, teacher_id, email) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, username, hashedPassword, role, name || username, student_id, teacher_id, email]
    );
    
    const newUser = await db.get('SELECT id, username, role, name, student_id, teacher_id, email, created_at FROM users WHERE id = ?', [userId]);
    const token = generateToken(newUser);
    
    res.status(201).json({
      message: '注册成功',
      user: newUser,
      token
    });
  } catch (err) {
    console.error('注册错误:', err);
    res.status(500).json({ error: '注册失败' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' });
    }
    
    const user = await db.get('SELECT * FROM users WHERE username = ?', [username]);
    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    const isMatch = bcrypt.compareSync(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    const { password: _, ...userWithoutPassword } = user;
    const token = generateToken(user);
    
    res.json({
      message: '登录成功',
      user: userWithoutPassword,
      token
    });
  } catch (err) {
    console.error('登录错误:', err);
    res.status(500).json({ error: '登录失败' });
  }
});

router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const user = await db.get(
      'SELECT id, username, role, name, student_id, teacher_id, email, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    res.json(user);
  } catch (err) {
    console.error('获取用户信息错误:', err);
    res.status(500).json({ error: '获取用户信息失败' });
  }
});

router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const updates = [];
    const values = [];
    
    if (name) {
      updates.push('name = ?');
      values.push(name);
    }
    
    if (email) {
      updates.push('email = ?');
      values.push(email);
    }
    
    if (password) {
      const hashedPassword = bcrypt.hashSync(password, 10);
      updates.push('password = ?');
      values.push(hashedPassword);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: '没有需要更新的字段' });
    }
    
    values.push(req.user.id);
    await db.run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);
    
    const updatedUser = await db.get(
      'SELECT id, username, role, name, student_id, teacher_id, email, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    
    res.json({
      message: '更新成功',
      user: updatedUser
    });
  } catch (err) {
    console.error('更新用户信息错误:', err);
    res.status(500).json({ error: '更新用户信息失败' });
  }
});

module.exports = router;
