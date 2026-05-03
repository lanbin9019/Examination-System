const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const dbPath = path.join(__dirname, '..', 'data', 'exams.db');
let db;

const init = async () => {
  const dataDir = path.join(__dirname, '..', 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const SQL = await initSqlJs();

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL,
    name TEXT,
    student_id TEXT,
    teacher_id TEXT,
    email TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS classes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    teacher_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS class_students (
    class_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (class_id, student_id),
    FOREIGN KEY (class_id) REFERENCES classes(id),
    FOREIGN KEY (student_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY,
    subject TEXT NOT NULL,
    type TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    content TEXT NOT NULL,
    options TEXT,
    correct_answer TEXT NOT NULL,
    explanation TEXT,
    created_by TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS exams (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subject TEXT NOT NULL,
    class_id TEXT NOT NULL,
    teacher_id TEXT NOT NULL,
    duration INTEGER NOT NULL,
    total_score INTEGER NOT NULL,
    start_time DATETIME,
    end_time DATETIME,
    status TEXT DEFAULT 'draft',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id),
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS exam_questions (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL,
    question_id TEXT NOT NULL,
    score INTEGER NOT NULL,
    order_index INTEGER NOT NULL,
    FOREIGN KEY (exam_id) REFERENCES exams(id),
    FOREIGN KEY (question_id) REFERENCES questions(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS exam_submissions (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    answers TEXT NOT NULL,
    score INTEGER,
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    graded_at DATETIME,
    FOREIGN KEY (exam_id) REFERENCES exams(id),
    FOREIGN KEY (student_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS wrong_questions (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    exam_id TEXT NOT NULL,
    question_id TEXT NOT NULL,
    student_answer TEXT,
    correct_answer TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(id),
    FOREIGN KEY (exam_id) REFERENCES exams(id),
    FOREIGN KEY (question_id) REFERENCES questions(id)
  )`);

  const adminResult = db.exec(`SELECT id FROM users WHERE username = 'admin'`);
  if (!adminResult.length || adminResult[0].values.length === 0) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    const adminId = uuidv4();
    
    const insertStmt = db.prepare(`
      INSERT INTO users (id, username, password, role, name, email, created_at) 
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `);
    insertStmt.run([adminId, 'admin', hashedPassword, 'teacher', '系统管理员', 'admin@example.com']);
    insertStmt.free();
    
    console.log('已创建默认管理员用户: admin / admin123');
  }

  saveDatabase();
};

const saveDatabase = () => {
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  } catch (err) {
    console.error('保存数据库失败:', err);
  }
};

const getDb = () => db;

const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    try {
      if (!db) {
        return reject(new Error('Database not initialized'));
      }
      
      const statement = db.prepare(sql);
      if (params && params.length > 0) {
        statement.bind(params);
      }
      statement.step();
      statement.free();
      
      saveDatabase();
      
      resolve({ lastID: null, changes: null });
    } catch (err) {
      console.error('Database run error:', err);
      reject(err);
    }
  });
};

const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    try {
      if (!db) {
        return reject(new Error('Database not initialized'));
      }
      
      const statement = db.prepare(sql);
      if (params && params.length > 0) {
        statement.bind(params);
      }
      
      let result = undefined;
      if (statement.step()) {
        result = statement.getAsObject();
      }
      statement.free();
      
      resolve(result);
    } catch (err) {
      console.error('Database get error:', err);
      reject(err);
    }
  });
};

const all = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    try {
      if (!db) {
        return reject(new Error('Database not initialized'));
      }
      
      const results = [];
      const statement = db.prepare(sql);
      
      if (params && params.length > 0) {
        statement.bind(params);
      }
      
      while (statement.step()) {
        results.push(statement.getAsObject());
      }
      statement.free();
      
      resolve(results);
    } catch (err) {
      console.error('Database all error:', err);
      reject(err);
    }
  });
};

module.exports = {
  init,
  getDb,
  run,
  get,
  all
};
