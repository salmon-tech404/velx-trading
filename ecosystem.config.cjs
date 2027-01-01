const path = require('path');

module.exports = {
  apps: [
    {
      name: 'veltrix-backend',
      cwd: __dirname,
      script: 'backend/api_server.py',
      args: '--port 8000 --reload',
      interpreter: path.join(__dirname, '.venv', 'Scripts', 'python.exe'),
      env: {
        PYTHONPATH: path.join(__dirname, 'backend')
      },
      watch: false,
      autorestart: true,
      restart_delay: 2000
    },
    {
      name: 'veltrix-frontend',
      cwd: path.join(__dirname, 'frontend'),
      script: 'node_modules/vite/bin/vite.js',
      args: 'preview --host 0.0.0.0 --port 5899',
      watch: false,
      autorestart: true,
      restart_delay: 2000
    }
  ]
};
