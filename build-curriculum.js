// Sinh curriculum.js từ curriculum-ktpm-2025.json (chạy: node build-curriculum.js)
const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'curriculum-ktpm-2025.json'), 'utf8'));
fs.writeFileSync(path.join(__dirname, 'curriculum.js'),
  '/* Tự sinh từ curriculum-ktpm-2025.json – không sửa tay. */\nwindow.CURRICULUM = ' + JSON.stringify(data) + ';\n');
console.log('OK:', data.courses.length, 'học phần');
