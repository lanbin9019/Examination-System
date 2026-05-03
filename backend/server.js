const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const authRoutes = require('./routes/auth');
const classRoutes = require('./routes/classes');
const questionRoutes = require('./routes/questions');
const examRoutes = require('./routes/exams');
const scoreRoutes = require('./routes/scores');

app.use('/api/auth', authRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/scores', scoreRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '考试系统后端运行正常' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: err.message || '服务器内部错误'
  });
});

const PORT = process.env.PORT || 3000;

async function startServer() {
  const db = require('./config/database');
  await db.init();
  
  app.listen(PORT, () => {
    console.log(`服务器运行在端口 ${PORT}`);
    console.log(`访问 http://localhost:${PORT} 查看API`);
  });
}

startServer();

module.exports = app;
