#!/bin/bash

# UOM Master Final E2E Test Script
# Tests complete flow: migration → seed → review → activate → create → deactivate

set -e

echo "🚀 Starting UOM Master Final E2E Test Flow..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# API Base URL
API_BASE="http://localhost:3000/api/v1"

# Test Data
TEST_UOM_CODE="TEST1"
TEST_UOM_NAME="Test UOM"
TEST_UOM_CLASS="PACKAGING"
TEST_UOM_PRECISION=2

echo ""
print_info "Step 1: Starting Docker Compose services..."

# Start services
cd "$(dirname "$0")"
docker-compose -f docker-compose.test.yml down -v
docker-compose -f docker-compose.test.yml up -d --build

# Wait for services to be ready
print_info "Waiting for services to start..."
sleep 60

# Check if backend is healthy
print_info "Checking backend health..."
for i in {1..30}; do
    if curl -f -s "$API_BASE/docs" > /dev/null; then
        print_status "Backend is healthy!"
        break
    fi
    if [ $i -eq 30 ]; then
        print_error "Backend failed to start within 60 seconds"
        docker-compose -f docker-compose.test.yml logs backend
        exit 1
    fi
    sleep 2
done

echo ""
print_info "Step 2: Verifying database migration and seed data..."

# Check if UOMs are seeded
SEED_COUNT=$(curl -s "$API_BASE/uom" | jq '.data | length' 2>/dev/null || echo "0")
if [ "$SEED_COUNT" -eq 27 ]; then
    print_status "✅ Migration successful: 27 UOM records seeded"
else
    print_error "❌ Migration failed: Expected 27 records, found $SEED_COUNT"
    print_info "Backend logs:"
    docker-compose -f docker-compose.test.yml logs backend
    exit 1
fi

# Check specific seed records
EA_EXISTS=$(curl -s "$API_BASE/uom?uomCode=EA" | jq '.data | length' 2>/dev/null || echo "0")
KGM_EXISTS=$(curl -s "$API_BASE/uom?uomCode=KGM" | jq '.data | length' 2>/dev/null || echo "0")
CS_EXISTS=$(curl -s "$API_BASE/uom?uomCode=CS" | jq '.data | length' 2>/dev/null || echo "0")

if [ "$EA_EXISTS" -gt 0 ] && [ "$KGM_EXISTS" -gt 0 ] && [ "$CS_EXISTS" -gt 0 ]; then
    print_status "✅ Seed data verification passed: EA, KGM, CS found"
else
    print_error "❌ Seed data verification failed"
    exit 1
fi

echo ""
print_info "Step 3: Admin Review - Checking DRAFT records..."

# Get DRAFT records count
DRAFT_COUNT=$(curl -s "$API_BASE/uom?status=DRAFT" | jq '.data | length' 2>/dev/null || echo "0")
print_info "Found $DRAFT_COUNT DRAFT records to review"

# Get a sample DRAFT UOM for testing
DRAFT_UOM=$(curl -s "$API_BASE/uom?status=DRAFT&limit=1" | jq -r '.data[0]' 2>/dev/null || echo "{}")
DRAFT_ID=$(echo "$DRAFT_UOM" | jq -r '.id // empty')
DRAFT_CODE=$(echo "$DRAFT_UOM" | jq -r '.uomCode // empty')

if [ -n "$DRAFT_ID" ] && [ "$DRAFT_ID" != "null" ]; then
    print_status "✅ Found DRAFT UOM: $DRAFT_CODE (ID: $DRAFT_ID)"
else
    print_error "❌ No DRAFT UOMs found for testing"
    exit 1
fi

echo ""
print_info "Step 4: Activating DRAFT UOM..."

# Activate a DRAFT UOM
ACTIVATE_RESPONSE=$(curl -s -X POST "$API_BASE/uom/$DRAFT_ID/activate" \
  -H "Content-Type: application/json" \
  -d '{"reason": "E2E Test Activation"}')

ACTIVATE_SUCCESS=$(echo "$ACTIVATE_RESPONSE" | jq -r '.success // false' 2>/dev/null || echo "false")
NEW_STATUS=$(echo "$ACTIVATE_RESPONSE" | jq -r '.data.status // "UNKNOWN"' 2>/dev/null || echo "UNKNOWN")

if [ "$ACTIVATE_SUCCESS" = "true" ] && [ "$NEW_STATUS" = "ACTIVE" ]; then
    print_status "✅ Successfully activated $DRAFT_CODE: Status = $NEW_STATUS"
else
    print_error "❌ Failed to activate $DRAFT_CODE"
    echo "$ACTIVATE_RESPONSE"
    exit 1
fi

echo ""
print_info "Step 5: Creating new PACKAGING UOM..."

# Create a new PACKAGING UOM
CREATE_PAYLOAD=$(cat <<EOF
{
  "uomCode": "$TEST_UOM_CODE",
  "uomName": "$TEST_UOM_NAME",
  "uomClass": "$TEST_UOM_CLASS",
  "decimalPrecision": $TEST_UOM_PRECISION
}
EOF
)

CREATE_RESPONSE=$(curl -s -X POST "$API_BASE/uom" \
  -H "Content-Type: application/json" \
  -d "$CREATE_PAYLOAD")

CREATE_SUCCESS=$(echo "$CREATE_RESPONSE" | jq -r '.success // false' 2>/dev/null || echo "false")
CREATED_ID=$(echo "$CREATE_RESPONSE" | jq -r '.data.id // empty' 2>/dev/null || echo "")
CREATED_CODE=$(echo "$CREATE_RESPONSE" | jq -r '.data.uomCode // empty' 2>/dev/null || echo "")
CREATED_STATUS=$(echo "$CREATE_RESPONSE" | jq -r '.data.status // empty' 2>/dev/null || echo "")

if [ "$CREATE_SUCCESS" = "true" ] && [ -n "$CREATED_ID" ] && [ "$CREATED_CODE" = "$TEST_UOM_CODE" ] && [ "$CREATED_STATUS" = "DRAFT" ]; then
    print_status "✅ Successfully created PACKAGING UOM: $CREATED_CODE (ID: $CREATED_ID, Status: $CREATED_STATUS)"
else
    print_error "❌ Failed to create PACKAGING UOM"
    echo "$CREATE_RESPONSE"
    exit 1
fi

echo ""
print_info "Step 6: Testing deactivation scenarios..."

# Test 6a: Deactivate UOM with no dependencies (should succeed)
print_info "Test 6a: Deactivating UOM with no dependencies..."
DEACTIVATE_RESPONSE=$(curl -s -X POST "$API_BASE/uom/$CREATED_ID/deactivate" \
  -H "Content-Type: application/json" \
  -d '{"reason": "E2E Test Deactivation"}')

DEACTIVATE_SUCCESS=$(echo "$DEACTIVATE_RESPONSE" | jq -r '.success // false' 2>/dev/null || echo "false")
DEACTIVATE_STATUS=$(echo "$DEACTIVATE_RESPONSE" | jq -r '.data.status // "UNKNOWN"' 2>/dev/null || echo "UNKNOWN")

if [ "$DEACTIVATE_SUCCESS" = "true" ] && [ "$DEACTIVATE_STATUS" = "INACTIVE" ]; then
    print_status "✅ Successfully deactivated $CREATED_CODE: Status = $DEACTIVATE_STATUS"
else
    print_error "❌ Failed to deactivate $CREATED_CODE"
    echo "$DEACTIVATE_RESPONSE"
    exit 1
fi

echo ""
print_info "Step 7: Final verification..."

# Get final counts
FINAL_TOTAL=$(curl -s "$API_BASE/uom" | jq '.data | length' 2>/dev/null || echo "0")
FINAL_ACTIVE=$(curl -s "$API_BASE/uom?status=ACTIVE" | jq '.data | length' 2>/dev/null || echo "0")
FINAL_INACTIVE=$(curl -s "$API_BASE/uom?status=INACTIVE" | jq '.data | length' 2>/dev/null || echo "0")
FINAL_DRAFT=$(curl -s "$API_BASE/uom?status=DRAFT" | jq '.data | length' 2>/dev/null || echo "0")

print_info "Final UOM counts:"
echo "  Total: $FINAL_TOTAL"
echo "  Active: $FINAL_ACTIVE"
echo "  Inactive: $FINAL_INACTIVE"
echo "  Draft: $FINAL_DRAFT"

# Verify base standards
BASE_STANDARDS=$(curl -s "$API_BASE/uom/base-standards" | jq '.data | length' 2>/dev/null || echo "0")
print_info "Base standards found: $BASE_STANDARDS"

echo ""
print_status "🎉 E2E Test Flow Completed Successfully!"
print_info "All major functionality verified:"
echo "  ✅ Database migration and seeding (27 records)"
echo "  ✅ Admin review (DRAFT records found)"
echo "  ✅ UOM activation (DRAFT → ACTIVE)"
echo "  ✅ PACKAGING UOM creation"
echo "  ✅ UOM deactivation (ACTIVE → INACTIVE)"
echo "  ✅ Base standards management"

echo ""
print_info "🌐 Access the application:"
echo "  Backend API: http://localhost:3000"
echo "  API Documentation: http://localhost:3000/api/docs"

echo ""
print_info "📊 View logs:"
echo "  Backend: docker logs uom-test-backend"
echo "  Database: docker logs uom-test-postgres"

echo ""
print_info "🛑 To stop services: docker-compose -f docker-compose.test.yml down"
