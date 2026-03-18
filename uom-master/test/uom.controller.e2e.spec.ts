import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MasterUom, UomClass, UomStatus } from '../src/entities/master-uom.entity';
import { Repository } from 'typeorm';
import supertest from 'supertest';

describe('UOM Controller - E2E Integration Tests', () => {
  let app: INestApplication;
  let repository: Repository<MasterUom>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        AppModule,
        TypeOrmModule.forFeature([MasterUom]),
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    repository = moduleFixture.get<Repository<MasterUom>>(getRepositoryToken(MasterUom));
    
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Clean up database before each test
    await repository.clear();
  });

  describe('API Endpoints Tests', () => {
    let testUom: MasterUom;

    beforeEach(async () => {
      // Create a test UOM for testing
      testUom = await repository.save({
        uomCode: 'TEST',
        uomName: 'Test UOM',
        uomClass: UomClass.PACKAGING,
        isBaseStandard: false,
        globalFactor: null,
        decimalPrecision: 0,
        status: UomStatus.DRAFT,
        createdBy: 'system',
        updatedBy: 'system',
      });
    });

    describe('POST /api/v1/uom - Create UOM', () => {
      it('should create a new PACKAGING UOM successfully', () => {
        const createDto = {
          uomCode: 'CRATE',
          uomName: 'Crate',
          uomClass: 'PACKAGING',
          decimalPrecision: 0,
        };

        return supertest(app.getHttpServer())
          .post('/api/v1/uom')
          .send(createDto)
          .expect(201)
          .expect((res) => {
            expect(res.body.uomCode).toBe(createDto.uomCode);
            expect(res.body.uomName).toBe(createDto.uomName);
            expect(res.body.uomClass).toBe(createDto.uomClass);
            expect(res.body.status).toBe('DRAFT');
            expect(res.body.createdBy).toBe('system');
          });
      });

      it('should reject creation of UOM in locked class (ERR-UOM-001)', () => {
        const createDto = {
          uomCode: 'KG2',
          uomName: 'Kilogram 2',
          uomClass: 'WEIGHT',
          decimalPrecision: 3,
        };

        return supertest(app.getHttpServer())
          .post('/api/v1/uom')
          .send(createDto)
          .expect(400)
          .expect((res) => {
            expect(res.body.errorCode).toBe('ERR-UOM-001');
            expect(res.body.message).toContain('system-managed');
          });
      });

      it('should reject duplicate UOM code (ERR-UOM-002)', () => {
        const createDto = {
          uomCode: 'TEST', // Same as existing
          uomName: 'Test Duplicate',
          uomClass: 'PACKAGING',
          decimalPrecision: 0,
        };

        return supertest(app.getHttpServer())
          .post('/api/v1/uom')
          .send(createDto)
          .expect(400)
          .expect((res) => {
            expect(res.body.errorCode).toBe('ERR-UOM-002');
            expect(res.body.message).toContain('already exists');
          });
      });

      it('should reject PACKAGING UOM with non-NULL global_factor (ERR-UOM-007)', () => {
        const createDto = {
          uomCode: 'BOX2',
          uomName: 'Box 2',
          uomClass: 'PACKAGING',
          globalFactor: 1.0,
          decimalPrecision: 0,
        };

        return supertest(app.getHttpServer())
          .post('/api/v1/uom')
          .send(createDto)
          .expect(400)
          .expect((res) => {
            expect(res.body.errorCode).toBe('ERR-UOM-007');
            expect(res.body.message).toContain('NULL global_factor');
          });
      });
    });

    describe('GET /api/v1/uom - List UOMs', () => {
      beforeEach(async () => {
        // Create additional test data
        await repository.save([
          {
            uomCode: 'EA',
            uomName: 'Each',
            uomClass: UomClass.COUNT,
            isBaseStandard: true,
            globalFactor: 1.0,
            decimalPrecision: 0,
            status: UomStatus.ACTIVE,
            createdBy: 'system',
            updatedBy: 'system',
          },
          {
            uomCode: 'KGM',
            uomName: 'Kilogram',
            uomClass: UomClass.WEIGHT,
            isBaseStandard: true,
            globalFactor: 1.0,
            decimalPrecision: 3,
            status: UomStatus.ACTIVE,
            createdBy: 'system',
            updatedBy: 'system',
          },
        ]);
      });

      it('should list all UOMs with pagination', () => {
        return supertest(app.getHttpServer())
          .get('/api/v1/uom')
          .expect(200)
          .expect((res) => {
            expect(res.body.data).toBeDefined();
            expect(res.body.total).toBeDefined();
            expect(res.body.page).toBe(1);
            expect(res.body.limit).toBe(20);
            expect(Array.isArray(res.body.data)).toBe(true);
          });
      });

      it('should filter UOMs by class', () => {
        return supertest(app.getHttpServer())
          .get('/api/v1/uom?uomClass=PACKAGING')
          .expect(200)
          .expect((res) => {
            expect(res.body.data.every(uom => uom.uomClass === 'PACKAGING')).toBe(true);
          });
      });

      it('should filter UOMs by status', () => {
        return supertest(app.getHttpServer())
          .get('/api/v1/uom?status=ACTIVE')
          .expect(200)
          .expect((res) => {
            expect(res.body.data.every(uom => uom.status === 'ACTIVE')).toBe(true);
          });
      });

      it('should search UOMs by code or name', () => {
        return supertest(app.getHttpServer())
          .get('/api/v1/uom?search=KG')
          .expect(200)
          .expect((res) => {
            expect(res.body.data.length).toBeGreaterThan(0);
            expect(res.body.data.some(uom => uom.uomCode.includes('KG') || uom.uomName.includes('KG'))).toBe(true);
          });
      });
    });

    describe('GET /api/v1/uom/:id - Get UOM by ID', () => {
      it('should return UOM by ID', () => {
        return supertest(app.getHttpServer())
          .get(`/api/v1/uom/${testUom.id}`)
          .expect(200)
          .expect((res) => {
            expect(res.body.id).toBe(testUom.id);
            expect(res.body.uomCode).toBe(testUom.uomCode);
            expect(res.body.uomName).toBe(testUom.uomName);
          });
      });

      it('should return 404 for non-existent UOM', () => {
        const nonExistentId = '550e8400-e29b-41d4-a716-446655440000';
        return supertest(app.getHttpServer())
          .get(`/api/v1/uom/${nonExistentId}`)
          .expect(404);
      });
    });

    describe('GET /api/v1/uom/base-standards - Get base standards', () => {
      beforeEach(async () => {
        await repository.save([
          {
            uomCode: 'EA',
            uomName: 'Each',
            uomClass: UomClass.COUNT,
            isBaseStandard: true,
            globalFactor: 1.0,
            decimalPrecision: 0,
            status: UomStatus.ACTIVE,
            createdBy: 'system',
            updatedBy: 'system',
          },
          {
            uomCode: 'KGM',
            uomName: 'Kilogram',
            uomClass: UomClass.WEIGHT,
            isBaseStandard: true,
            globalFactor: 1.0,
            decimalPrecision: 3,
            status: UomStatus.ACTIVE,
            createdBy: 'system',
            updatedBy: 'system',
          },
        ]);
      });

      it('should return base standards for each class', () => {
        return supertest(app.getHttpServer())
          .get('/api/v1/uom/base-standards')
          .expect(200)
          .expect((res) => {
            expect(Array.isArray(res.body)).toBe(true);
            expect(res.body.length).toBeGreaterThan(0);
            expect(res.body.every(uom => uom.isBaseStandard && uom.status === 'ACTIVE')).toBe(true);
          });
      });
    });

    describe('PATCH /api/v1/uom/:id - Update UOM', () => {
      it('should update UOM precision successfully', () => {
        const updateDto = {
          decimalPrecision: 2,
        };

        return supertest(app.getHttpServer())
          .patch(`/api/v1/uom/${testUom.id}`)
          .send(updateDto)
          .expect(200)
          .expect((res) => {
            expect(res.body.decimalPrecision).toBe(2);
          });
      });

      it('should reject update of locked field on locked class (ERR-UOM-006)', async () => {
        // Create a locked class UOM
        const lockedUom = await repository.save({
          uomCode: 'KG2',
          uomName: 'Kilogram 2',
          uomClass: UomClass.WEIGHT,
          isBaseStandard: false,
          globalFactor: 1.0,
          decimalPrecision: 3,
          status: UomStatus.ACTIVE,
          createdBy: 'system',
          updatedBy: 'system',
        });

        const updateDto = {
          globalFactor: 2.0,
        };

        return supertest(app.getHttpServer())
          .patch(`/api/v1/uom/${lockedUom.id}`)
          .send(updateDto)
          .expect(422)
          .expect((res) => {
            expect(res.body.errorCode).toBe('ERR-UOM-006');
            expect(res.body.message).toContain('read-only');
          });
      });

      it('should return 404 for non-existent UOM', () => {
        const nonExistentId = '550e8400-e29b-41d4-a716-446655440000';
        const updateDto = { decimalPrecision: 2 };

        return supertest(app.getHttpServer())
          .patch(`/api/v1/uom/${nonExistentId}`)
          .send(updateDto)
          .expect(404);
      });
    });

    describe('POST /api/v1/uom/:id/activate - Activate UOM', () => {
      it('should activate DRAFT UOM successfully', () => {
        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/activate`)
          .expect(200)
          .expect((res) => {
            expect(res.body.message).toContain('activated successfully');
            expect(res.body.uom.status).toBe('ACTIVE');
            expect(res.body.eventPublished).toBe(true);
            expect(res.body.timestamp).toBeDefined();
          });
      });

      it('should reject activation of ACTIVE UOM', async () => {
        // Activate the UOM first
        await repository.update(testUom.id, { status: UomStatus.ACTIVE });

        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/activate`)
          .expect(400)
          .expect((res) => {
            expect(res.body.message).toContain('Only DRAFT UOMs can be activated');
          });
      });

      it('should reject activation with invalid precision (ERR-UOM-005)', async () => {
        await repository.update(testUom.id, { decimalPrecision: 7 });

        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/activate`)
          .expect(422)
          .expect((res) => {
            expect(res.body.errorCode).toBe('ERR-UOM-005');
            expect(res.body.message).toContain('decimal_precision must be between 0 and 6');
          });
      });

      it('should reject activation with duplicate base standard (ERR-UOM-003)', async () => {
        // Create existing base standard
        await repository.save({
          uomCode: 'BASE',
          uomName: 'Base Standard',
          uomClass: UomClass.PACKAGING,
          isBaseStandard: true,
          globalFactor: null,
          decimalPrecision: 0,
          status: UomStatus.ACTIVE,
          createdBy: 'system',
          updatedBy: 'system',
        });

        // Try to activate another base standard
        await repository.update(testUom.id, { isBaseStandard: true });

        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/activate`)
          .expect(409)
          .expect((res) => {
            expect(res.body.errorCode).toBe('ERR-UOM-003');
            expect(res.body.message).toContain('Base standard already defined');
          });
      });
    });

    describe('POST /api/v1/uom/:id/deactivate - Deactivate UOM', () => {
      beforeEach(async () => {
        // Activate the UOM first
        await repository.update(testUom.id, { status: UomStatus.ACTIVE });
      });

      it('should deactivate ACTIVE UOM successfully', () => {
        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/deactivate`)
          .expect(200)
          .expect((res) => {
            expect(res.body.message).toContain('deactivated successfully');
            expect(res.body.uom.status).toBe('INACTIVE');
            expect(res.body.eventPublished).toBe(true);
          });
      });

      it('should reject deactivation of DRAFT UOM', async () => {
        await repository.update(testUom.id, { status: UomStatus.DRAFT });

        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/deactivate`)
          .expect(400)
          .expect((res) => {
            expect(res.body.message).toContain('Only ACTIVE UOMs can be deactivated');
          });
      });

      it('should reject deactivation with dependencies (ERR-UOM-004)', async () => {
        // Mock dependency check to return dependencies
        jest.spyOn(repository, 'query').mockResolvedValue([{ count: '5' }]);

        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/deactivate`)
          .expect(409)
          .expect((res) => {
            expect(res.body.errorCode).toBe('ERR-UOM-004');
            expect(res.body.message).toContain('active references found');
          });
      });
    });

    describe('POST /api/v1/uom/:id/reactivate - Reactivate UOM', () => {
      beforeEach(async () => {
        // Deactivate the UOM first
        await repository.update(testUom.id, { status: UomStatus.INACTIVE });
      });

      it('should reactivate INACTIVE UOM successfully', () => {
        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/reactivate`)
          .expect(200)
          .expect((res) => {
            expect(res.body.message).toContain('reactivated successfully');
            expect(res.body.uom.status).toBe('ACTIVE');
            expect(res.body.eventPublished).toBe(true);
          });
      });

      it('should reject reactivation of ACTIVE UOM', async () => {
        await repository.update(testUom.id, { status: UomStatus.ACTIVE });

        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/reactivate`)
          .expect(400)
          .expect((res) => {
            expect(res.body.message).toContain('Only INACTIVE UOMs can be reactivated');
          });
      });

      it('should reject reactivation of DRAFT UOM', async () => {
        await repository.update(testUom.id, { status: UomStatus.DRAFT });

        return supertest(app.getHttpServer())
          .post(`/api/v1/uom/${testUom.id}/reactivate`)
          .expect(400)
          .expect((res) => {
            expect(res.body.message).toContain('Only INACTIVE UOMs can be reactivated');
          });
      });
    });

    describe('POST /api/v1/uom/bulk-activate - Bulk activate UOMs', () => {
      beforeEach(async () => {
        // Create additional test UOMs
        await repository.save([
          {
            uomCode: 'BULK1',
            uomName: 'Bulk Test 1',
            uomClass: UomClass.PACKAGING,
            isBaseStandard: false,
            globalFactor: null,
            decimalPrecision: 0,
            status: UomStatus.DRAFT,
            createdBy: 'system',
            updatedBy: 'system',
          },
          {
            uomCode: 'BULK2',
            uomName: 'Bulk Test 2',
            uomClass: UomClass.PACKAGING,
            isBaseStandard: false,
            globalFactor: null,
            decimalPrecision: 0,
            status: UomStatus.DRAFT,
            createdBy: 'system',
            updatedBy: 'system',
          },
        ]);
      });

      it('should bulk activate multiple UOMs successfully', async () => {
        const bulkUoms = await repository
          .createQueryBuilder('uom')
          .where('uom.uomCode IN (:...codes)', { codes: ['BULK1', 'BULK2'] })
          .getMany();
        const bulkDto = {
          uomIds: bulkUoms.map(uom => uom.id),
        };

        return supertest(app.getHttpServer())
          .post('/api/v1/uom/bulk-activate')
          .send(bulkDto)
          .expect(200)
          .expect((res) => {
            expect(res.body.success).toHaveLength(2);
            expect(res.body.failed).toHaveLength(0);
            expect(res.body.totalProcessed).toBe(2);
            expect(res.body.successRate).toBe(100);
            expect(res.body.timestamp).toBeDefined();
          });
      });

      it('should handle mixed success/failure in bulk activation', async () => {
        const bulkUoms = await repository
          .createQueryBuilder('uom')
          .where('uom.uomCode IN (:...codes)', { codes: ['BULK1', 'BULK2'] })
          .getMany();
        
        // Make one invalid
        await repository.update(bulkUoms[1].id, { decimalPrecision: 7 });

        const bulkDto = {
          uomIds: [...bulkUoms.map(uom => uom.id), 'non-existent-id'],
        };

        return supertest(app.getHttpServer())
          .post('/api/v1/uom/bulk-activate')
          .send(bulkDto)
          .expect(200)
          .expect((res) => {
            expect(res.body.success).toHaveLength(1);
            expect(res.body.failed).toHaveLength(2);
            expect(res.body.totalProcessed).toBe(3);
            expect(res.body.successRate).toBe(33.33);
          });
      });

      it('should handle empty bulk activation', () => {
        const bulkDto = { uomIds: [] };

        return supertest(app.getHttpServer())
          .post('/api/v1/uom/bulk-activate')
          .send(bulkDto)
          .expect(200)
          .expect((res) => {
            expect(res.body.success).toHaveLength(0);
            expect(res.body.failed).toHaveLength(0);
            expect(res.body.totalProcessed).toBe(0);
            expect(res.body.successRate).toBe(0);
          });
      });
    });
  });

  describe('Error Handling and Validation', () => {
    it('should return proper error format for all errors', () => {
      const invalidDto = {
        uomCode: 'INVALID!', // Invalid characters
        uomName: '',
        uomClass: 'WEIGHT', // Locked class
        decimalPrecision: 10, // Out of range
        globalFactor: 1.0, // Should be null for PACKAGING
      };

      return supertest(app.getHttpServer())
        .post('/api/v1/uom')
        .send(invalidDto)
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBeDefined();
          expect(res.body.timestamp).toBeDefined();
          expect(res.body.path).toBeDefined();
          expect(res.body.method).toBe('POST');
          expect(res.body.errorCode).toBeDefined();
          expect(res.body.message).toBeDefined();
        });
    });

    it('should handle malformed JSON gracefully', () => {
      return supertest(app.getHttpServer())
        .post('/api/v1/uom')
        .send('invalid json')
        .set('Content-Type', 'application/json')
        .expect(400);
    });

    it('should validate required fields', () => {
      return supertest(app.getHttpServer())
        .post('/api/v1/uom')
        .send({})
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain('uomCode should not be empty');
          expect(res.body.message).toContain('uomName should not be empty');
          expect(res.body.message).toContain('uomClass should not be empty');
        });
    });

    it('should validate field formats', () => {
      const invalidDto = {
        uomCode: 'a', // Too short
        uomName: 'a'.repeat(101), // Too long
        uomClass: 'PACKAGING',
        decimalPrecision: -1, // Negative
      };

      return supertest(app.getHttpServer())
        .post('/api/v1/uom')
        .send(invalidDto)
        .expect(400);
    });
  });

  describe('CORS and Security Headers', () => {
    it('should include proper CORS headers', () => {
      return supertest(app.getHttpServer())
        .options('/api/v1/uom')
        .expect(204)
        .expect('Access-Control-Allow-Origin', '*');
    });

    it('should not expose sensitive information in error responses', () => {
      return supertest(app.getHttpServer())
        .get('/api/v1/uom/non-existent-id')
        .expect(404)
        .expect((res) => {
          expect(res.body.stack).toBeUndefined();
          expect(res.body.database).toBeUndefined();
        });
    });
  });
});
