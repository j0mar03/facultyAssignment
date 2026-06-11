module.exports = {
  apps: [{
    name: 'faculty-load-backend',
    script: './backend/dist/server.js',
    instances: 1,  // Single instance for 1 core CPU
    exec_mode: 'fork',
    node_args: '--max-old-space-size=512',  // Limit Node.js to 512MB
    env: {
      NODE_ENV: 'production',
      PORT: 5000
    },
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    autorestart: true,
    max_memory_restart: '500M',  // Restart if memory exceeds 500MB
    watch: false,
    // Graceful shutdown
    kill_timeout: 5000,
    wait_ready: true,
    listen_timeout: 10000
  }]
};
