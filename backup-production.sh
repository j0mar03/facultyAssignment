#!/bin/bash
# Production Database Backup Script
# Creates daily backups and keeps last 7 days

BACKUP_DIR="/var/backups/faculty-load"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/faculty_load_backup_$TIMESTAMP.sql"
LOG_FILE="/var/log/faculty-backup.log"

# Create backup directory if it doesn't exist
mkdir -p $BACKUP_DIR

# Log function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a $LOG_FILE
}

log "Starting database backup..."

# Check if container is running
if ! docker ps | grep -q "faculty_load_postgres_prod"; then
    log "ERROR: Database container is not running!"
    exit 1
fi

# Create database backup
docker exec faculty_load_postgres_prod pg_dump -U postgres -d faculty_load_db --clean --if-exists > $BACKUP_FILE 2>&1

if [ $? -ne 0 ]; then
    log "ERROR: Backup failed!"
    exit 1
fi

# Check if file was created and has content
if [ ! -f "$BACKUP_FILE" ] || [ ! -s "$BACKUP_FILE" ]; then
    log "ERROR: Backup file is empty or not created!"
    exit 1
fi

# Compress backup
gzip $BACKUP_FILE
COMPRESSED_FILE="${BACKUP_FILE}.gz"

# Get file size
FILE_SIZE=$(du -h "$COMPRESSED_FILE" | cut -f1)

log "Backup completed successfully: $COMPRESSED_FILE ($FILE_SIZE)"

# Keep only last 7 days of backups
find $BACKUP_DIR -name "*.sql.gz" -mtime +7 -delete

# Log remaining backups
REMAINING=$(find $BACKUP_DIR -name "*.sql.gz" | wc -l)
log "Remaining backups: $REMAINING"

# Optional: Upload to cloud storage (uncomment and configure)
# aws s3 cp $COMPRESSED_FILE s3://your-bucket/backups/ || true

log "Backup process completed."
