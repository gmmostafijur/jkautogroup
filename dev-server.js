// Local test server only (Vercel uses /api functions + static public/).
const http = require('http');
const fs = require('fs');
const path = require('path');
const content = require('./api/content');
const book = require('./api/book');
const admin = require('./api/admin');
const types = { '.html': 'text/html', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.css': 'text/css', '.js': 'text/javascript' };
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/content') return content(req, res);
  if (url.pathname === '/api/book') return book(req, res);
  if (url.pathname === '/api/admin') return admin(req, res);
  let file = path.join(__dirname, 'public', url.pathname === '/' || url.pathname === '/admin' ? 'index.html' : url.pathname);
  fs.readFile(file, (err, buf) => {
    if (err) { res.statusCode = 404; return res.end('Not found'); }
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    res.end(buf);
  });
}).listen(process.env.PORT || 4173, () => console.log('http://localhost:' + (process.env.PORT || 4173)));
