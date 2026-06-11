# VPS Deployment Guide - Faculty Load Management System

This guide will help you deploy the Faculty Load Management System on your VPS alongside your existing Laravel application.

## Server Specifications
- **CPU**: 1 core
- **RAM**: 2GB
- **OS**: Ubuntu 24.04
- **Disk**: 40GB
- **Existing**: Laravel app with MySQL Docker at portfolio.itechportfolio.xyz

## Architecture Overview

```
Internet
   ↓
Nginx (Reverse Proxy)
   ├── portfolio.itechportfolio.xyz → Laravel (existing)
   └── faculty.itechportfolio.xyz → Faculty Load Management (new)
         ├── Frontend (Static files served by Nginx)
         └── Backend API (Node.js on port 5000)
                └── PostgreSQL (Docker container)
```

## Prerequisites

- SSH access to your VPS
- Domain/subdomain configured (e.g., `faculty.itechportfolio.xyz`)
- Existing Laravel app running
- Basic knowledge of Linux commands

---

## Step 1: Prepare Your VPS

### 1.1 Connect to Your VPS

```bash
ssh root@your-vps-ip
# or
ssh your-user@your-vps-ip
```

### 1.2 Update System

```bash
sudo apt update && sudo apt upgrade -y
```

### 1.3 Install Required Software

```bash
# Install Node.js 18.x (LTS)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version
npm --version

# Install Docker (if not already installed)
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose plugin
sudo apt-get install docker-compose-plugin

# Install PM2 for process management
sudo npm install -g pm2

# Install Nginx (if not already installed)
sudo apt-get install -y nginx
```

### 1.4 Check Current Resource Usage

```bash
# Check memory usage
free -h

# Check disk usage
df -h

# Check running containers
docker ps

# Check Docker resource usage
docker stats --no-stream
```

---

## Step 2: Create Production Docker Compose

### 2.1 Create Production Docker Compose File

Create `docker-compose.prod.yml` in your project root:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine  # Use Alpine for smaller size
    container_name: faculty_load_postgres_prod
    environment:
      POSTGRES_DB: faculty_load_db
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${DB_PASSWORD}  # From .env
    volumes:
      - postgres_data_prod:/var/lib/postgresql/data
      - ./database/schema.sql:/docker-entrypoint-initdb.d/init.sql
    restart: unless-stopped
    networks:
      - faculty_network
    # Resource limits for small VPS
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 512M
        reservations:
          cpus: '0.25'
          memory: 256M

volumes:
  postgres_data_prod:

networks:
  faculty_network:
    driver: bridge
```

### 2.2 Optimize PostgreSQL for Low Memory

Create `postgresql.conf` optimizations:

```bash
# Create postgres config directory
mkdir -p ~/postgres-config

# Create custom postgresql.conf
cat > ~/postgres-config/postgresql.conf << EOF
# Memory settings for 2GB RAM VPS
shared_buffers = 256MB
effective_cache_size = 768MB
maintenance_work_mem = 64MB
work_mem = 8MB
max_connections = 50
EOF
```

Update `docker-compose.prod.yml` to use this config:

```yaml
volumes:
  - postgres_data_prod:/var/lib/postgresql/data
  - ./database/schema.sql:/docker-entrypoint-initdb.d/init.sql
  - ~/postgres-config/postgresql.conf:/etc/postgresql/postgresql.conf
command: postgres -c config_file=/etc/postgresql/postgresql.conf
```

---

## Step 3: Clone and Setup Project

### 3.1 Clone Repository

```bash
# Navigate to your web directory (adjust path as needed)
cd /var/www  # or wherever you keep your projects

# Clone the repository
git clone https://github.com/YOUR_USERNAME/faculty-load-management.git
cd faculty-load-management

# Or upload via SCP if not using Git
```

### 3.2 Install Dependencies

```bash
# Install root dependencies
npm install --production

# Install backend dependencies
cd backend
npm install --production
cd ..

# Build backend
cd backend
npm run build
cd ..
```

### 3.3 Create Production Environment File

```bash
# Create .env file
nano .env
```

Add the following (adjust values as needed):

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_secure_password_here
DB_NAME=faculty_load_db

# Server Configuration
PORT=5000
NODE_ENV=production
JWT_SECRET=your_very_secure_jwt_secret_minimum_32_characters_long

# Frontend API URL (will be set during build)
VITE_API_URL=https://faculty.itechportfolio.xyz/api
```

**Important**: 
- Use a strong, random password for `DB_PASSWORD`
- Use a strong, random secret for `JWT_SECRET` (at least 32 characters)
- Update `VITE_API_URL` with your actual domain

### 3.4 Update Docker Compose with Password

```bash
# Update docker-compose.prod.yml to use .env
# The file should reference ${DB_PASSWORD} which will be read from .env
```

---

## Step 4: Build Frontend

### 4.1 Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 4.2 Build Frontend for Production

```bash
# Set production API URL
export VITE_API_URL=https://faculty.itechportfolio.xyz/api

# Build
npm run build

# This creates a 'dist' folder with production-ready files
```

### 4.3 Copy Build Files

```bash
# Create directory for frontend files
sudo mkdir -p /var/www/faculty-load-management/frontend-dist

# Copy built files
cp -r dist/* /var/www/faculty-load-management/frontend-dist/
```

---

## Step 5: Setup Database

### 5.1 Start PostgreSQL Container

```bash
# Navigate to project root
cd /var/www/faculty-load-management

# Start database
docker-compose -f docker-compose.prod.yml up -d postgres

# Wait for database to initialize
sleep 10

# Check if running
docker ps | grep faculty_load_postgres_prod
```

### 5.2 Restore Your Database Backup

```bash
# If you have a backup file, restore it
docker exec -i faculty_load_postgres_prod psql -U postgres -d faculty_load_db < database-backup/your-backup.sql

# Or let the schema initialize automatically
# The schema.sql will run on first start
```

### 5.3 Verify Database

```bash
# Connect to database
docker exec -it faculty_load_postgres_prod psql -U postgres -d faculty_load_db

# Check tables
\dt

# Check data
SELECT COUNT(*) FROM faculty;
\q
```

---

## Step 6: Setup PM2 for Backend

### 6.1 Create PM2 Ecosystem File

Create `ecosystem.config.js` in project root:

```javascript
module.exports = {
  apps: [{
    name: 'faculty-load-backend',
    script: './backend/dist/server.js',
    instances: 1,  // Single instance for 1 core CPU
    exec_mode: 'fork',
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
    watch: false
  }]
};
```

### 6.2 Create Logs Directory

```bash
mkdir -p logs
```

### 6.3 Start Backend with PM2

```bash
# Start backend
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
# Follow the command it outputs

# Check status
pm2 status
pm2 logs faculty-load-backend
```

---

## Step 7: Configure Nginx

### 7.1 Create Nginx Configuration

Create `/etc/nginx/sites-available/faculty-load`:

```nginx
# Upstream for backend API
upstream faculty_backend {
    server localhost:5000;
    keepalive 64;
}

# Frontend and API server
server {
    listen 80;
    server_name faculty.itechportfolio.xyz;  # Change to your subdomain

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Frontend static files
    root /var/www/faculty-load-management/frontend-dist;
    index index.html;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/x-javascript application/xml+rss application/json;

    # Frontend routes
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://faculty_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }

    # Static assets caching
    location ~* \.(jpg|jpeg|png|gif|ico|css|js|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Deny access to hidden files
    location ~ /\. {
        deny all;
    }
}
```

### 7.2 Enable Site

```bash
# Create symbolic link
sudo ln -s /etc/nginx/sites-available/faculty-load /etc/nginx/sites-enabled/

# Test Nginx configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

### 7.3 Update Existing Nginx Config (if needed)

If your existing Laravel app uses the same Nginx config, make sure both server blocks are present:

```bash
# Check existing config
sudo nano /etc/nginx/sites-available/default
# or
sudo nano /etc/nginx/sites-available/portfolio
```

---

## Step 8: Setup SSL with Let's Encrypt

### 8.1 Install Certbot

```bash
sudo apt-get install -y certbot python3-certbot-nginx
```

### 8.2 Obtain SSL Certificate

```bash
# Get certificate for your subdomain
sudo certbot --nginx -d faculty.itechportfolio.xyz

# Follow prompts:
# - Enter email
# - Agree to terms
# - Choose to redirect HTTP to HTTPS
```

### 8.3 Auto-renewal Setup

```bash
# Test renewal
sudo certbot renew --dry-run

# Certbot automatically sets up renewal, but verify:
sudo systemctl status certbot.timer
```

---

## Step 9: Configure Firewall

### 9.1 Setup UFW (if not already configured)

```bash
# Allow SSH
sudo ufw allow 22/tcp

# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Enable firewall
sudo ufw enable

# Check status
sudo ufw status
```

**Note**: PostgreSQL port (5432) should NOT be exposed publicly. It's only accessible from localhost.

---

## Step 10: Optimize for Low Resources

### 10.1 Optimize Node.js Memory

Update `ecosystem.config.js`:

```javascript
node_args: '--max-old-space-size=512'  // Limit Node.js to 512MB
```

### 10.2 Setup Swap (if not exists)

```bash
# Check if swap exists
free -h

# Create swap file (2GB)
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# Make permanent
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 10.3 Monitor Resources

```bash
# Install monitoring tools
sudo apt-get install -y htop

# Monitor in real-time
htop

# Check Docker stats
docker stats

# Check PM2 stats
pm2 monit
```

---

## Step 11: Setup Automatic Backups

### 11.1 Create Backup Script

Create `backup-production.sh`:

```bash
#!/bin/bash
BACKUP_DIR="/var/backups/faculty-load"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/faculty_load_backup_$TIMESTAMP.sql"

mkdir -p $BACKUP_DIR

# Create database backup
docker exec faculty_load_postgres_prod pg_dump -U postgres -d faculty_load_db --clean --if-exists > $BACKUP_FILE

# Compress backup
gzip $BACKUP_FILE

# Keep only last 7 days of backups
find $BACKUP_DIR -name "*.sql.gz" -mtime +7 -delete

echo "Backup completed: $BACKUP_FILE.gz"
```

### 11.2 Make Executable

```bash
chmod +x backup-production.sh
```

### 11.3 Setup Cron Job

```bash
# Edit crontab
crontab -e

# Add daily backup at 2 AM
0 2 * * * /var/www/faculty-load-management/backup-production.sh >> /var/log/faculty-backup.log 2>&1
```

---

## Step 12: Test Deployment

### 12.1 Check Services

```bash
# Check PM2
pm2 status

# Check Docker
docker ps

# Check Nginx
sudo systemctl status nginx

# Check backend logs
pm2 logs faculty-load-backend

# Check database logs
docker logs faculty_load_postgres_prod
```

### 12.2 Test Application

1. **Open browser**: `https://faculty.itechportfolio.xyz`
2. **Test API**: `https://faculty.itechportfolio.xyz/api/faculty`
3. **Login**: Use your existing credentials
4. **Verify**: Check that data loads correctly

---

## Step 13: Maintenance Commands

### 13.1 Common Operations

```bash
# Restart backend
pm2 restart faculty-load-backend

# Restart database
docker-compose -f docker-compose.prod.yml restart postgres

# Restart Nginx
sudo systemctl restart nginx

# View backend logs
pm2 logs faculty-load-backend

# View database logs
docker logs faculty_load_postgres_prod

# Check resource usage
htop
docker stats
pm2 monit
```

### 13.2 Update Application

```bash
cd /var/www/faculty-load-management

# Pull latest changes
git pull

# Install dependencies
npm install --production
cd backend && npm install --production && npm run build && cd ..
cd frontend && npm install && npm run build && cd ..

# Copy new frontend build
cp -r frontend/dist/* frontend-dist/

# Restart backend
pm2 restart faculty-load-backend
```

---

## Troubleshooting

### Issue: Out of Memory

**Symptoms**: Application crashes, OOM errors

**Solutions**:
```bash
# Check memory usage
free -h
docker stats
pm2 monit

# Reduce PostgreSQL memory in docker-compose.prod.yml
# Reduce Node.js memory in ecosystem.config.js
# Add swap space (see Step 10.2)
```

### Issue: Database Connection Failed

**Solutions**:
```bash
# Check if database is running
docker ps | grep postgres

# Check database logs
docker logs faculty_load_postgres_prod

# Test connection
docker exec -it faculty_load_postgres_prod psql -U postgres -d faculty_load_db

# Verify .env file has correct credentials
cat .env | grep DB_
```

### Issue: 502 Bad Gateway

**Solutions**:
```bash
# Check if backend is running
pm2 status

# Check backend logs
pm2 logs faculty-load-backend

# Check Nginx error logs
sudo tail -f /var/log/nginx/error.log

# Restart backend
pm2 restart faculty-load-backend
```

### Issue: Frontend Not Loading

**Solutions**:
```bash
# Check Nginx config
sudo nginx -t

# Check file permissions
ls -la /var/www/faculty-load-management/frontend-dist/

# Verify frontend files exist
ls /var/www/faculty-load-management/frontend-dist/
```

---

## Resource Monitoring

### Expected Resource Usage

- **PostgreSQL**: ~200-400MB RAM
- **Node.js Backend**: ~150-300MB RAM
- **Nginx**: ~20-50MB RAM
- **System**: ~200-300MB RAM
- **Total**: ~600-1050MB RAM (leaves ~1GB for Laravel app)

### Monitoring Commands

```bash
# Overall system
htop

# Docker containers
docker stats

# PM2 processes
pm2 monit

# Disk usage
df -h
du -sh /var/www/faculty-load-management/*

# Network
sudo netstat -tulpn | grep LISTEN
```

---

## Security Checklist

- [ ] Strong database password set
- [ ] Strong JWT secret set
- [ ] `.env` file has correct permissions (600)
- [ ] PostgreSQL not exposed to public
- [ ] Firewall configured
- [ ] SSL certificate installed
- [ ] Regular backups configured
- [ ] PM2 auto-restart enabled
- [ ] Nginx security headers configured
- [ ] System updates applied

---

## Summary

Your Faculty Load Management System should now be running at:
- **Frontend**: `https://faculty.itechportfolio.xyz`
- **Backend API**: `https://faculty.itechportfolio.xyz/api`

The system is optimized for your 1-core, 2GB RAM VPS and should coexist peacefully with your Laravel application.

---

## Next Steps

1. **Monitor** resource usage for a few days
2. **Adjust** memory limits if needed
3. **Setup** monitoring alerts (optional)
4. **Document** your deployment for future reference
5. **Test** all features thoroughly

---

## Quick Reference

```bash
# Start everything
docker-compose -f docker-compose.prod.yml up -d postgres
pm2 start ecosystem.config.js
sudo systemctl reload nginx

# Stop everything
pm2 stop faculty-load-backend
docker-compose -f docker-compose.prod.yml down

# View logs
pm2 logs faculty-load-backend
docker logs faculty_load_postgres_prod
sudo tail -f /var/log/nginx/error.log

# Backup
./backup-production.sh

# Update
git pull && npm install --production && cd backend && npm run build && cd .. && pm2 restart faculty-load-backend
```
