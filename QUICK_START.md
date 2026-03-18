# 🚀 UOM Master Quick Start Guide

## ⚡ Fast Setup (5 minutes)

### Prerequisites
- Docker and Docker Compose
- Git
- Make (optional)

---

## 🏃‍♂️ One-Command Setup

### Option 1: Development (Recommended for testing)
```bash
# Clone and setup
git clone <repository-url>
cd windsurfer

# Start development environment
docker-compose -f docker-compose.simple.yml up -d --build

# Wait 30 seconds, then test
curl -s http://localhost:3000/api/v1/uom | jq '.data | length'
# Expected: 27 (seeded records)
```

### Option 2: Production
```bash
# Start production environment
docker-compose -f docker-compose.full.yml up -d --build

# Access applications
# Frontend: http://localhost:3001
# Backend: http://localhost:3000
# API Docs: http://localhost:3000/api/docs
```

---

## 🧪 Run E2E Tests

### Complete Verification
```bash
# Run full E2E test suite
./e2e-test-final.sh

# Expected output:
# ✅ Migration successful: 27 UOM records seeded
# ✅ UOM activation: DRAFT → ACTIVE
# ✅ PACKAGING UOM creation
# ✅ UOM deactivation: ACTIVE → INACTIVE
# 🎉 E2E Test Flow Completed Successfully!
```

---

## 🔧 Manual Testing

### Test API Endpoints
```bash
# List all UOMs
curl http://localhost:3000/api/v1/uom

# Get specific UOM
curl http://localhost:3000/api/v1/uom/{id}

# Create PACKAGING UOM
curl -X POST http://localhost:3000/api/v1/uom \
  -H "Content-Type: application/json" \
  -d '{
    "uomCode": "TEST",
    "uomName": "Test UOM",
    "uomClass": "PACKAGING", 
    "decimalPrecision": 2
  }'

# Activate UOM
curl -X POST http://localhost:3000/api/v1/uom/{id}/activate \
  -H "Content-Type: application/json" \
  -d '{"reason": "Test activation"}'

# Deactivate UOM
curl -X POST http://localhost:3000/api/v1/uom/{id}/deactivate \
  -H "Content-Type: application/json" \
  -d '{"reason": "Test deactivation"}'
```

### Test Frontend
```bash
# Access React application
open http://localhost:3001

# Or use production setup with Nginx
open http://localhost
```

---

## 📊 Verification Commands

### Check Service Status
```bash
# All services
docker-compose -f docker-compose.simple.yml ps

# Specific service logs
docker-compose -f docker-compose.simple.yml logs backend
docker-compose -f docker-compose.simple.yml logs postgres
```

### Database Operations
```bash
# Connect to database
docker exec uom-postgres psql -U postgres -d uom_db

# View UOM records
docker exec uom-postgres psql -U postgres -d uom_db -c "SELECT COUNT(*) FROM master_uom;"

# View specific UOM
docker exec uom-postgres psql -U postgres -d uom_db -c "SELECT * FROM master_uom WHERE uom_code = 'EA';"
```

---

## 🐛 Common Issues & Fixes

### Port Already in Use
```bash
# Error: "address already in use"
# Solution: Stop conflicting services
docker-compose -f docker-compose.*.yml down -v
```

### Database Connection Failed
```bash
# Error: "Unable to connect to database"
# Solution: Check database is ready
docker logs uom-postgres
```

### Migration Failed
```bash
# Error: "relation does not exist"
# Solution: Reset database
docker-compose -f docker-compose.*.yml down -v
docker-compose -f docker-compose.*.yml up -d postgres
# Wait 10 seconds, then restart backend
docker-compose -f docker-compose.*.yml up -d backend
```

### Frontend Not Loading
```bash
# Error: "Cannot reach backend"
# Solution: Check backend is running
curl http://localhost:3000/api/docs
```

---

## 📱 Access Points

### Development Environment
| Service | URL | Description |
|----------|-----|-------------|
| Frontend | http://localhost:3001 | React application |
| Backend API | http://localhost:3000 | NestJS API |
| API Docs | http://localhost:3000/api/docs | Swagger documentation |
| Database | localhost:5432 | PostgreSQL |

### Production Environment  
| Service | URL | Description |
|----------|-----|-------------|
| Frontend | http://localhost | React via Nginx |
| Backend API | http://localhost/api/v1 | NestJS via Nginx |
| API Docs | http://localhost/api/docs | Swagger documentation |

---

## 🔍 Health Checks

### Automated Health Verification
```bash
# Check all services are healthy
curl -f http://localhost:3000/api/docs && echo "✅ Backend healthy" || echo "❌ Backend down"
docker exec uom-postgres pg_isready -U postgres && echo "✅ Database healthy" || echo "❌ Database down"
```

### Manual Verification Steps
1. **Database**: 27 UOM records should exist
2. **API**: All endpoints should respond correctly
3. **Frontend**: All 6 screens should load and function
4. **E2E Tests**: All lifecycle operations should work

---

## 🛑 Cleanup

### Stop All Services
```bash
docker-compose -f docker-compose.simple.yml down -v
```

### Remove Docker Images
```bash
docker rmi windsurfer-backend windsurfer-frontend
```

### Remove Volumes
```bash
docker volume rm windsurfer_postgres_data
```

---

## 📚 Next Steps

1. **Review API Documentation**: http://localhost:3000/api/docs
2. **Explore Frontend**: http://localhost:3001
3. **Run E2E Tests**: `./e2e-test-final.sh`
4. **Check Test Coverage**: Review test reports
5. **Deploy to Production**: Use `docker-compose.full.yml`

---

**Setup Time**: ~5 minutes  
**Verification Time**: ~2 minutes  
**Total Time**: ~7 minutes  

🎉 **Your UOM Master system is ready!**
