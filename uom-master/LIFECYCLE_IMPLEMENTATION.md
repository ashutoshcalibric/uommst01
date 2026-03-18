# UOM Lifecycle Implementation

This document describes the complete implementation of the UOM lifecycle management system, including state transitions, validation gates, and domain event publishing.

## Lifecycle States

The UOM system supports three primary states:

```
DRAFT → ACTIVE → INACTIVE
         ↑         ↓
         └─────┘
```

### State Descriptions

- **DRAFT**: Initial state for new UOMs. Not available for use in other systems.
- **ACTIVE**: Fully validated and available for use across the platform.
- **INACTIVE**: Deactivated but preserved for audit and potential reactivation.

## State Transitions

### 1. DRAFT → ACTIVATE

**Endpoint**: `POST /api/v1/uom/:id/activate`

**Validation Gate**:
- UOM must be in DRAFT status
- All mandatory fields (uom_code, uom_name, uom_class) must be populated
- Precision must be within 0-6 range
- PACKAGING UOMs must have NULL global_factor
- Locked classes must have positive global_factor
- Base standard uniqueness within class
- UOM code format validation (2-10 uppercase alphanumeric)
- Class-specific business rules

**Domain Event**: `ccp.uom.activated`

**Example Request**:
```json
POST /api/v1/uom/550e8400-e29b-41d4-a716-446655440000/activate
```

**Example Response**:
```json
{
  "message": "UOM CRATE activated successfully",
  "uom": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "uomCode": "CRATE",
    "uomName": "Crate",
    "uomClass": "PACKAGING",
    "status": "ACTIVE",
    "eventPublished": true,
    "timestamp": "2026-03-17T14:30:00.000Z"
  }
}
```

### 2. ACTIVE → DEACTIVATE

**Endpoint**: `POST /api/v1/uom/:id/deactivate`

**Validation Gate**:
- UOM must be in ACTIVE status
- No active downstream dependencies (SKUs, pack configs, inventory, orders)
- Cannot deactivate the only ACTIVE UOM in a class

**Domain Event**: `ccp.uom.deactivated`

**Dependency Check**:
- `master_item.base_uom` references
- `master_uom_pack_config` references
- Active inventory records
- Open order lines

**Example Response**:
```json
{
  "message": "UOM OZA deactivated successfully",
  "uom": {
    "id": "550e8400-e29b-41d4-a716-446655440001",
    "uomCode": "OZA",
    "uomName": "Ounce",
    "uomClass": "WEIGHT",
    "status": "INACTIVE",
    "eventPublished": true,
    "timestamp": "2026-03-17T14:35:00.000Z"
  }
}
```

### 3. INACTIVE → REACTIVATE

**Endpoint**: `POST /api/v1/uom/:id/reactivate`

**Validation Gate**:
- UOM must be in INACTIVE status
- Full re-validation of all business rules (same as activation)
- Base standard uniqueness check

**Domain Event**: `ccp.uom.reactivated`

**Example Response**:
```json
{
  "message": "UOM OZA reactivated successfully",
  "uom": {
    "id": "550e8400-e29b-41d4-a716-446655440001",
    "uomCode": "OZA",
    "uomName": "Ounce",
    "uomClass": "WEIGHT",
    "status": "ACTIVE",
    "eventPublished": true,
    "timestamp": "2026-03-17T14:40:00.000Z"
  }
}
```

## Validation Rules

### Activation Validation (`validateForActivation`)

1. **Mandatory Fields Check**
   - `uom_code`: Required, 2-10 chars, uppercase alphanumeric
   - `uom_name`: Required, 1-100 chars
   - `uom_class`: Required, valid enum value

2. **Precision Validation**
   - Range: 0-6 decimal places
   - Class-specific defaults enforced

3. **Class-Specific Rules**
   - **PACKAGING**: `global_factor` must be NULL
   - **Locked Classes**: `global_factor` must be positive
   - **COUNT**: `global_factor` must be integer
   - **WEIGHT/VOLUME**: `global_factor` < 1,000,000
   - **LENGTH**: `global_factor` < 10,000

4. **Base Standard Uniqueness**
   - Only one ACTIVE base standard per class
   - Enforced at database and API level

### Deactivation Validation

1. **Dependency Check**
   - No active references in downstream tables
   - Detailed dependency reporting

2. **Business Rule Check**
   - Cannot deactivate only ACTIVE UOM in class
   - Ensures at least one UOM remains available per class

## Domain Events

### Event Structure

All domain events follow this structure:

```json
{
  "id": "uuid",
  "uom_code": "CODE",
  "uom_name": "Display Name",
  "uom_class": "CLASS",
  "status": "STATUS",
  "timestamp": "ISO-8601 timestamp"
}
```

### Event Types

1. **UomActivated** (`ccp.uom.activated`)
   - Triggered on DRAFT → ACTIVE transition
   - Full UOM snapshot included
   - Consumers: SKUCOMM01, Inventory, OMS

2. **UomDeactivated** (`ccp.uom.deactivated`)
   - Triggered on ACTIVE → INACTIVE transition
   - Includes reason for deactivation
   - Consumers: SKUCOMM01, Inventory

3. **UomReactivated** (`ccp.uom.reactivated`)
   - Triggered on INACTIVE → ACTIVE transition
   - Full UOM snapshot included
   - Consumers: SKUCOMM01, Inventory, OMS

## Error Handling

### Error Codes

| Code | Scenario | HTTP Status |
|------|----------|-------------|
| ERR-UOM-001 | Create UOM in locked class | 400 |
| ERR-UOM-002 | Duplicate UOM code | 409 |
| ERR-UOM-003 | Duplicate base standard | 409 |
| ERR-UOM-004 | Active dependencies found | 409 |
| ERR-UOM-005 | Precision out of range | 422 |
| ERR-UOM-006 | Edit locked field | 422 |
| ERR-UOM-007 | PACKAGING with non-NULL factor | 422 |

### Validation Error Examples

```json
{
  "statusCode": 400,
  "timestamp": "2026-03-17T14:30:00.000Z",
  "path": "/api/v1/uom/550e8400-e29b-41d4-a716-446655440000/activate",
  "method": "POST",
  "errorCode": "ERR-UOM-005",
  "message": "decimal_precision must be between 0 and 6. Got: 7."
}
```

## Bulk Operations

### Bulk Activation

**Endpoint**: `POST /api/v1/uom/bulk-activate`

**Features**:
- Pre-validation of all UOMs
- Individual validation per UOM
- Detailed success/failure reporting
- Success rate calculation

**Example Request**:
```json
{
  "uomIds": [
    "550e8400-e29b-41d4-a716-446655440000",
    "550e8400-e29b-41d4-a716-446655440001"
  ]
}
```

**Example Response**:
```json
{
  "success": ["550e8400-e29b-41d4-a716-446655440000"],
  "failed": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440001",
      "error": "decimal_precision must be between 0 and 6. Got: 7."
    }
  ],
  "totalProcessed": 2,
  "successRate": 50.0,
  "timestamp": "2026-03-17T14:45:00.000Z"
}
```

## Guards and Filters

### Security Guards

1. **LockedClassGuard**: Prevents creation in locked classes
2. **BaseStandardGuard**: Ensures base standard uniqueness
3. **DependencyCheckGuard**: Validates no active dependencies

### Exception Filter

**UomExceptionFilter**: Maps exceptions to standardized error responses with proper error codes.

## Testing

### Unit Tests Covered

- ✅ State transition validation
- ✅ Business rule validation
- ✅ Domain event publishing
- ✅ Error handling scenarios
- ✅ Bulk operations
- ✅ Dependency checking

### Test Files

- `src/test/lifecycle.spec.ts`: Comprehensive lifecycle tests
- `test/error-codes.spec.ts`: Error code validation tests

## Implementation Files

### Core Files

- `src/services/uom.service.ts`: Business logic and lifecycle management
- `src/controllers/uom.controller.ts`: API endpoints and response formatting
- `src/guards/`: Security and validation guards
- `src/filters/uom-exception.filter.ts`: Error handling
- `src/services/uom-event-publisher.service.ts`: Domain event publishing

### DTOs

- `src/dto/lifecycle-response.dto.ts`: Response formats
- `src/dto/state-transition.dto.ts`: State transition inputs

## Usage Examples

### Complete Lifecycle Flow

```bash
# 1. Create PACKAGING UOM (DRAFT)
curl -X POST http://localhost:3000/api/v1/uom \
  -H "Content-Type: application/json" \
  -d '{
    "uomCode": "CRATE",
    "uomName": "Crate",
    "uomClass": "PACKAGING",
    "decimalPrecision": 0
  }'

# 2. Activate UOM
curl -X POST http://localhost:3000/api/v1/uom/{id}/activate

# 3. Deactivate UOM (if no dependencies)
curl -X POST http://localhost:3000/api/v1/uom/{id}/deactivate

# 4. Reactivate UOM
curl -X POST http://localhost:3000/api/v1/uom/{id}/reactivate
```

## Monitoring and Auditing

### Audit Trail

- All state transitions include `updatedBy` and `updatedAt` fields
- Domain events provide complete audit trail
- Timestamps on all operations

### Event Monitoring

- Kafka topic monitoring for event delivery
- Event publishing status in API responses
- Failed event handling with retry logic

---

**Implementation Status**: ✅ Complete  
**Test Coverage**: ✅ Comprehensive  
**Documentation**: ✅ Current  
**Ready for Production**: ✅ Yes
