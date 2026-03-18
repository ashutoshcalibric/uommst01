# UOM Master API

Unit of Measure Master Management API for CCP platform. This service manages 27 seed UOMs across 5 classes with locked and extensible configurations.

## Overview

This is a Tier-0 master data management service that handles:
- **Locked Classes**: COUNT, WEIGHT, VOLUME, LENGTH (system-managed)
- **Extensible Class**: PACKAGING (admin-managed)
- **27 Seed Records**: Pre-populated with SI standards and business packaging units
- **State Management**: DRAFT → ACTIVE → INACTIVE lifecycle
- **Domain Events**: Kafka publishing for state changes

## Features

- Complete CRUD operations for UOM management
- Locked class enforcement (system-managed units)
- Business-extensible PACKAGING units
- Base standard management (one per class)
- Precision enforcement (0-6 decimal places)
- Dependency checking on deactivation
- Bulk operations support
- Comprehensive API documentation (Swagger)
- Domain event publishing (Kafka ready)
- Full validation and error handling

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 13+
- Redis (for future caching)

### Installation

```bash
# Clone repository
cd uom-master

# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env

# Update database configuration in .env
```

### Database Setup

```bash
# Create database
createdb uom_master

# Run migrations
npm run migration:run

# Verify seed data (27 records should be created)
```

### Running the Application

```bash
# Development mode
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

The API will be available at `http://localhost:3000`
Swagger documentation at `http://localhost:3000/api/docs`

## API Endpoints

### Core Operations

- `GET /api/v1/uom` - List all UOMs (with filtering and pagination)
- `GET /api/v1/uom/:id` - Get UOM by ID
- `POST /api/v1/uom` - Create new UOM (PACKAGING only)
- `PATCH /api/v1/uom/:id` - Update UOM (limited fields for locked classes)

### Lifecycle Management

- `POST /api/v1/uom/:id/activate` - Activate UOM (DRAFT → ACTIVE)
- `POST /api/v1/uom/:id/deactivate` - Deactivate UOM (ACTIVE → INACTIVE)
- `POST /api/v1/uom/:id/reactivate` - Reactivate UOM (INACTIVE → ACTIVE)
- `POST /api/v1/uom/bulk-activate` - Bulk activate multiple UOMs

### Special Endpoints

- `GET /api/v1/uom/base-standards` - Get base standard UOMs (one per class)

## Data Model

### Entity: master_uom

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| uom_code | VARCHAR(10) | Unique code (EA, KGM, CS, etc.) |
| uom_name | VARCHAR(100) | Display name |
| uom_class | ENUM | COUNT/WEIGHT/VOLUME/LENGTH/PACKAGING |
| is_base_standard | BOOLEAN | Base standard flag (one per class) |
| global_factor | DECIMAL(18,6) | Conversion factor (NULL for PACKAGING) |
| decimal_precision | INTEGER | Decimal places (0-6) |
| status | ENUM | DRAFT/ACTIVE/INACTIVE |

## Business Rules

### Locked Classes
- COUNT, WEIGHT, VOLUME, LENGTH are system-managed
- Cannot create new records in these classes via API
- Global factor is immutable
- Only precision and base standard can be edited

### PACKAGING Class
- Business-extensible via API
- Global factor must be NULL
- Conversion handled per SKU in pack configuration

### Base Standards
- Only one ACTIVE base standard per class
- Enforced at database and API level
- Critical for cross-SKU reporting

### Precision
- Range: 0-6 decimal places
- Enforced per record
- Default values by class:
  - COUNT: 0
  - PACKAGING: 0
  - WEIGHT: 3
  - VOLUME: 3
  - LENGTH: 2

## Error Codes

| Code | Description | HTTP Status |
|------|-------------|-------------|
| ERR-UOM-001 | Create UOM in locked class | 400 |
| ERR-UOM-002 | Duplicate UOM code | 409 |
| ERR-UOM-003 | Duplicate base standard | 409 |
| ERR-UOM-004 | Active dependencies found | 409 |
| ERR-UOM-005 | Precision out of range | 422 |
| ERR-UOM-006 | Edit locked field | 422 |
| ERR-UOM-007 | PACKAGING with non-NULL factor | 422 |

## Domain Events

### Topics
- `ccp.uom.activated` - UOM activation
- `ccp.uom.deactivated` - UOM deactivation  
- `ccp.uom.reactivated` - UOM reactivation

### Event Structure
```json
{
  "id": "uuid",
  "uom_code": "KGM",
  "uom_name": "Kilogram",
  "uom_class": "WEIGHT",
  "status": "ACTIVE",
  "timestamp": "2026-03-17T11:42:00.000Z"
}
```

## Development

### Scripts

```bash
# Development
npm run start:dev          # Start with hot reload
npm run start:debug        # Start with debug mode

# Testing
npm run test              # Run unit tests
npm run test:e2e          # Run e2e tests
npm run test:cov          # Run with coverage

# Code Quality
npm run lint              # Run ESLint
npm run format            # Format code with Prettier

# Database
npm run migration:run     # Run pending migrations
npm run migration:revert  # Revert last migration
```

### Environment Variables

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=password
DB_NAME=uom_master

# Application
PORT=3000
NODE_ENV=development

# Kafka (future)
KAFKA_BROKERS=localhost:9092
KAFKA_CLIENT_ID=uom-master-service
```

## Architecture

```
src/
├── entities/           # TypeORM entities
├── dto/               # Data Transfer Objects
├── services/          # Business logic
├── controllers/       # API endpoints
├── modules/           # NestJS modules
├── config/           # Configuration
├── migrations/       # Database migrations
└── main.ts          # Application entry point
```

## Dependencies

- **NestJS** - Application framework
- **TypeORM** - Database ORM
- **PostgreSQL** - Primary database
- **class-validator** - Input validation
- **Swagger** - API documentation
- **Kafka** - Event publishing (future)

## Testing

The service includes comprehensive test coverage:

- Unit tests for services and controllers
- Integration tests for database operations
- E2E tests for complete workflows
- Error scenario testing

## Production Deployment

### Docker (Recommended)

```bash
# Build image
docker build -t uom-master .

# Run with environment variables
docker run -p 3000:3000 \
  -e DB_HOST=your-db-host \
  -e DB_PASSWORD=your-db-password \
  uom-master
```

### Environment Setup

1. Set `NODE_ENV=production`
2. Configure proper database connection
3. Set up Kafka brokers for event publishing
4. Configure monitoring and logging
5. Set up proper secrets management

## Monitoring

- Application logs via Winston
- Database query logging (development mode)
- Health check endpoint: `GET /health`
- Metrics endpoints (future implementation)

## Support

For issues and questions:
1. Check the error codes section
2. Review API documentation
3. Check test files for usage examples
4. Review the functional specification (FS-UOMMST01-UOMDefinition)

---

**Author**: Samson  
**Version**: 1.3  
**Status**: Baselined  
**Control ID**: UOMMST01
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
