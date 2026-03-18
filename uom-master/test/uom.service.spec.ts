import { Test, TestingModule } from '@nestjs/testing';
import { UomService } from '../src/services/uom.service';
import { UomEventPublisher } from '../src/services/uom-event-publisher.service';
import { MasterUom, UomClass, UomStatus } from '../src/entities/master-uom.entity';
import { Repository } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { CreateUomDto } from '../src/dto/create-uom.dto';
import { UpdateUomDto } from '../src/dto/update-uom.dto';
import { BulkActivateDto } from '../src/dto/bulk-activate.dto';

describe('UomService - Comprehensive Tests', () => {
  let service: UomService;
  let repository: Repository<MasterUom>;
  let eventPublisher: UomEventPublisher;

  const mockUom: MasterUom = {
    id: 'test-id',
    uomCode: 'TEST',
    uomName: 'Test UOM',
    uomClass: UomClass.PACKAGING,
    isBaseStandard: false,
    globalFactor: null,
    decimalPrecision: 0,
    status: UomStatus.DRAFT,
    createdBy: 'system',
    updatedBy: 'system',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockLockedUom: MasterUom = {
    ...mockUom,
    id: 'locked-id',
    uomCode: 'KG2',
    uomName: 'Kilogram 2',
    uomClass: UomClass.WEIGHT,
    globalFactor: 1.0,
    decimalPrecision: 3,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UomService,
        {
          provide: getRepositoryToken(MasterUom),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            save: jest.fn(),
            createQueryBuilder: jest.fn(),
            query: jest.fn(),
            create: jest.fn(),
          },
        },
        {
          provide: UomEventPublisher,
          useValue: {
            publishUomActivated: jest.fn(),
            publishUomDeactivated: jest.fn(),
            publishUomReactivated: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<UomService>(UomService);
    repository = module.get<Repository<MasterUom>>(getRepositoryToken(MasterUom));
    eventPublisher = module.get<UomEventPublisher>(UomEventPublisher);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Error Code Tests', () => {
    describe('ERR-UOM-001: Create UOM in locked class', () => {
      it('should throw BadRequestException for locked class creation', async () => {
        const createDto: CreateUomDto = {
          uomCode: 'KG2',
          uomName: 'Kilogram 2',
          uomClass: UomClass.WEIGHT,
          decimalPrecision: 3,
        };

        await expect(service.create(createDto, 'test-user')).rejects.toThrow(
          BadRequestException
        );
        await expect(service.create(createDto, 'test-user')).rejects.toThrow(
          'UOM class WEIGHT is system-managed. Records are created via seed migration only.'
        );
      });

      it('should allow creation for PACKAGING class', async () => {
        const createDto: CreateUomDto = {
          uomCode: 'CRATE',
          uomName: 'Crate',
          uomClass: UomClass.PACKAGING,
          decimalPrecision: 0,
        };

        jest.spyOn(repository, 'findOne').mockResolvedValue(null);
        jest.spyOn(repository, 'create').mockReturnValue(mockUom);
        jest.spyOn(repository, 'save').mockResolvedValue(mockUom);

        const result = await service.create(createDto, 'test-user');
        expect(result).toEqual(mockUom);
      });
    });

    describe('ERR-UOM-002: Duplicate UOM code', () => {
      it('should throw BadRequestException for duplicate UOM code', async () => {
        const createDto: CreateUomDto = {
          uomCode: 'EA',
          uomName: 'Each Duplicate',
          uomClass: UomClass.PACKAGING,
          decimalPrecision: 0,
        };

        jest.spyOn(repository, 'findOne').mockResolvedValue(mockUom);

        await expect(service.create(createDto, 'test-user')).rejects.toThrow(
          BadRequestException
        );
        await expect(service.create(createDto, 'test-user')).rejects.toThrow(
          'UOM code EA already exists.'
        );
      });
    });

    describe('ERR-UOM-003: Duplicate base standard', () => {
      it('should throw BadRequestException for duplicate base standard', async () => {
        const existingBase = { ...mockUom, id: 'existing-id', isBaseStandard: true, status: UomStatus.ACTIVE };
        const newBase = { ...mockUom, id: 'new-id', isBaseStandard: true, status: UomStatus.DRAFT };

        jest.spyOn(repository, 'findOne').mockResolvedValueOnce(newBase).mockResolvedValueOnce(existingBase);

        await expect(service.activate('new-id', 'test-user')).rejects.toThrow(
          BadRequestException
        );
        await expect(service.activate('new-id', 'test-user')).rejects.toThrow(
          'Base standard already defined for class PACKAGING: TEST. Only one base standard permitted per class.'
        );
      });
    });

    describe('ERR-UOM-004: Active dependencies found', () => {
      it('should throw BadRequestException when dependencies exist', async () => {
        const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
        
        jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);
        jest.spyOn(repository, 'query').mockResolvedValue([{ count: '5' }]); // Has dependencies

        await expect(service.deactivate('test-id', 'test-user')).rejects.toThrow(
          BadRequestException
        );
        await expect(service.deactivate('test-id', 'test-user')).rejects.toThrow(
          'Cannot deactivate: 5 active references found. Details: master_item.base_uom (5).'
        );
      });
    });

    describe('ERR-UOM-005: Precision out of range', () => {
      it('should throw BadRequestException for precision < 0', async () => {
        const invalidUom = { ...mockUom, decimalPrecision: -1 };
        jest.spyOn(repository, 'findOne').mockResolvedValue(invalidUom);

        await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
          BadRequestException
        );
        await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
          'decimal_precision must be between 0 and 6. Got: -1.'
        );
      });

      it('should throw BadRequestException for precision > 6', async () => {
        const invalidUom = { ...mockUom, decimalPrecision: 7 };
        jest.spyOn(repository, 'findOne').mockResolvedValue(invalidUom);

        await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
          BadRequestException
        );
        await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
          'decimal_precision must be between 0 and 6. Got: 7.'
        );
      });
    });

    describe('ERR-UOM-006: Edit locked field on locked-class record', () => {
      it('should throw BadRequestException for editing locked fields', async () => {
        const lockedUom = { ...mockLockedUom, status: UomStatus.ACTIVE };
        const updateDto: UpdateUomDto = { globalFactor: 2.0 };

        jest.spyOn(repository, 'findOne').mockResolvedValue(lockedUom);

        await expect(service.update('locked-id', updateDto, 'test-user')).rejects.toThrow(
          BadRequestException
        );
        await expect(service.update('locked-id', updateDto, 'test-user')).rejects.toThrow(
          'Field globalFactor is read-only for system-managed UOM class WEIGHT.'
        );
      });

      it('should allow editing non-locked fields on locked-class records', async () => {
        const lockedUom = { ...mockLockedUom, status: UomStatus.ACTIVE };
        const updateDto: UpdateUomDto = { decimalPrecision: 2 };

        jest.spyOn(repository, 'findOne').mockResolvedValue(lockedUom);
        jest.spyOn(repository, 'save').mockResolvedValue({ ...lockedUom, decimalPrecision: 2 });

        const result = await service.update('locked-id', updateDto, 'test-user');
        expect(result.decimalPrecision).toBe(2);
      });
    });

    describe('ERR-UOM-007: PACKAGING UOM with non-NULL global_factor', () => {
      it('should throw BadRequestException for PACKAGING with global_factor', async () => {
        const createDto: CreateUomDto = {
          uomCode: 'CRATE',
          uomName: 'Crate',
          uomClass: UomClass.PACKAGING,
          globalFactor: 1.0,
          decimalPrecision: 0,
        };

        jest.spyOn(repository, 'findOne').mockResolvedValue(null);

        await expect(service.create(createDto, 'test-user')).rejects.toThrow(
          BadRequestException
        );
        await expect(service.create(createDto, 'test-user')).rejects.toThrow(
          'PACKAGING class UOMs must have NULL global_factor. Conversion defined per SKU in pack config.'
        );
      });
    });
  });

  describe('State Transition Tests', () => {
    describe('DRAFT → ACTIVATE', () => {
      it('should successfully activate valid DRAFT UOM', async () => {
        const activatedUom = { ...mockUom, status: UomStatus.ACTIVE };

        jest.spyOn(repository, 'findOne').mockResolvedValue(mockUom);
        jest.spyOn(repository, 'findOne').mockResolvedValue(null); // No existing base standard
        jest.spyOn(repository, 'save').mockResolvedValue(activatedUom);
        jest.spyOn(eventPublisher, 'publishUomActivated').mockResolvedValue();

        const result = await service.activate('test-id', 'test-user');

        expect(result.status).toBe(UomStatus.ACTIVE);
        expect(result.updatedBy).toBe('test-user');
        expect(eventPublisher.publishUomActivated).toHaveBeenCalledWith(activatedUom);
      });

      it('should reject activation of ACTIVE UOM', async () => {
        const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
        jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);

        await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
          'Only DRAFT UOMs can be activated. Current status: ACTIVE'
        );
      });

      it('should reject activation of INACTIVE UOM', async () => {
        const inactiveUom = { ...mockUom, status: UomStatus.INACTIVE };
        jest.spyOn(repository, 'findOne').mockResolvedValue(inactiveUom);

        await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
          'Only DRAFT UOMs can be activated. Current status: INACTIVE'
        );
      });

      it('should validate mandatory fields before activation', async () => {
        const invalidUom = { ...mockUom, uomCode: '' };
        jest.spyOn(repository, 'findOne').mockResolvedValue(invalidUom);

        await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
          'All mandatory fields (uom_code, uom_name, uom_class) must be filled before activation'
        );
      });

      it('should validate UOM code format', async () => {
        const invalidUom = { ...mockUom, uomCode: 'invalid-code!' };
        jest.spyOn(repository, 'findOne').mockResolvedValue(invalidUom);

        await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
          'UOM code must be 2-10 uppercase alphanumeric characters. Got: invalid-code!'
        );
      });

      it('should validate class-specific business rules', async () => {
        const countUom = { ...mockUom, uomClass: UomClass.COUNT, globalFactor: 1.5 }; // Non-integer
        jest.spyOn(repository, 'findOne').mockResolvedValue(countUom);

        await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
          'COUNT class UOMs must have integer global_factor'
        );
      });
    });

    describe('ACTIVE → DEACTIVATE', () => {
      it('should successfully deactivate UOM without dependencies', async () => {
        const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
        const deactivatedUom = { ...activeUom, status: UomStatus.INACTIVE };
        const otherActiveUom = { ...activeUom, id: 'other-id' };

        jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);
        jest.spyOn(repository, 'query').mockResolvedValue([{ count: '0' }]); // No dependencies
        jest.spyOn(repository, 'find').mockResolvedValue([activeUom, otherActiveUom]); // Other active UOMs exist
        jest.spyOn(repository, 'save').mockResolvedValue(deactivatedUom);
        jest.spyOn(eventPublisher, 'publishUomDeactivated').mockResolvedValue();

        const result = await service.deactivate('test-id', 'test-user');

        expect(result.status).toBe(UomStatus.INACTIVE);
        expect(eventPublisher.publishUomDeactivated).toHaveBeenCalledWith(deactivatedUom, 'Manual deactivation');
      });

      it('should reject deactivation of DRAFT UOM', async () => {
        jest.spyOn(repository, 'findOne').mockResolvedValue(mockUom);

        await expect(service.deactivate('test-id', 'test-user')).rejects.toThrow(
          'Only ACTIVE UOMs can be deactivated. Current status: DRAFT'
        );
      });

      it('should reject deactivation of only ACTIVE UOM in class', async () => {
        const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
        
        jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);
        jest.spyOn(repository, 'query').mockResolvedValue([{ count: '0' }]); // No dependencies
        jest.spyOn(repository, 'find').mockResolvedValue([activeUom]); // Only this UOM is active

        await expect(service.deactivate('test-id', 'test-user')).rejects.toThrow(
          'Cannot deactivate the only ACTIVE UOM in class PACKAGING. At least one UOM must remain active.'
        );
      });
    });

    describe('INACTIVE → REACTIVATE', () => {
      it('should successfully reactivate INACTIVE UOM', async () => {
        const inactiveUom = { ...mockUom, status: UomStatus.INACTIVE };
        const reactivatedUom = { ...inactiveUom, status: UomStatus.ACTIVE };

        jest.spyOn(repository, 'findOne').mockResolvedValue(inactiveUom);
        jest.spyOn(repository, 'findOne').mockResolvedValue(null); // No existing base standard
        jest.spyOn(repository, 'save').mockResolvedValue(reactivatedUom);
        jest.spyOn(eventPublisher, 'publishUomReactivated').mockResolvedValue();

        const result = await service.reactivate('test-id', 'test-user');

        expect(result.status).toBe(UomStatus.ACTIVE);
        expect(eventPublisher.publishUomReactivated).toHaveBeenCalledWith(reactivatedUom);
      });

      it('should reject reactivation of ACTIVE UOM', async () => {
        const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
        jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);

        await expect(service.reactivate('test-id', 'test-user')).rejects.toThrow(
          'Only INACTIVE UOMs can be reactivated. Current status: ACTIVE'
        );
      });

      it('should reject reactivation of DRAFT UOM', async () => {
        jest.spyOn(repository, 'findOne').mockResolvedValue(mockUom);

        await expect(service.reactivate('test-id', 'test-user')).rejects.toThrow(
          'Only INACTIVE UOMs can be reactivated. Current status: DRAFT'
        );
      });

      it('should re-validate business rules on reactivation', async () => {
        const inactiveUom = { ...mockUom, status: UomStatus.INACTIVE, decimalPrecision: 7 };
        jest.spyOn(repository, 'findOne').mockResolvedValue(inactiveUom);

        await expect(service.reactivate('test-id', 'test-user')).rejects.toThrow(
          'decimal_precision must be between 0 and 6. Got: 7.'
        );
      });
    });
  });

  describe('Bulk Operations', () => {
    describe('Bulk Activation', () => {
      it('should successfully activate multiple valid UOMs', async () => {
        const bulkDto: BulkActivateDto = { uomIds: ['id1', 'id2'] };
        const uom1 = { ...mockUom, id: 'id1' };
        const uom2 = { ...mockUom, id: 'id2' };

        jest.spyOn(repository, 'createQueryBuilder').mockReturnValue({
          where: jest.fn().mockReturnThis(),
          getMany: jest.fn().mockResolvedValue([uom1, uom2]),
        } as any);
        
        jest.spyOn(repository, 'findOne').mockResolvedValue(null); // No existing base standard
        jest.spyOn(repository, 'save').mockResolvedValue({ ...uom1, status: UomStatus.ACTIVE });
        jest.spyOn(eventPublisher, 'publishUomActivated').mockResolvedValue();

        const result = await service.bulkActivate(bulkDto, 'test-user');

        expect(result.success).toEqual(['id1', 'id2']);
        expect(result.failed).toHaveLength(0);
        expect(eventPublisher.publishUomActivated).toHaveBeenCalledTimes(2);
      });

      it('should handle mixed success/failure in bulk activation', async () => {
        const bulkDto: BulkActivateDto = { uomIds: ['valid-id', 'invalid-id', 'missing-id'] };
        const validUom = { ...mockUom, id: 'valid-id' };
        const invalidUom = { ...mockUom, id: 'invalid-id', decimalPrecision: 7 };

        jest.spyOn(repository, 'createQueryBuilder').mockReturnValue({
          where: jest.fn().mockReturnThis(),
          getMany: jest.fn().mockResolvedValue([validUom, invalidUom]),
        } as any);
        
        jest.spyOn(repository, 'findOne').mockResolvedValue(null); // No existing base standard
        jest.spyOn(repository, 'save').mockResolvedValue({ ...validUom, status: UomStatus.ACTIVE });
        jest.spyOn(eventPublisher, 'publishUomActivated').mockResolvedValue();

        const result = await service.bulkActivate(bulkDto, 'test-user');

        expect(result.success).toEqual(['valid-id']);
        expect(result.failed).toHaveLength(2);
        expect(result.failed[0].id).toBe('invalid-id');
        expect(result.failed[1].id).toBe('missing-id');
      });

      it('should handle empty bulk activation', async () => {
        const bulkDto: BulkActivateDto = { uomIds: [] };

        jest.spyOn(repository, 'createQueryBuilder').mockReturnValue({
          where: jest.fn().mockReturnThis(),
          getMany: jest.fn().mockResolvedValue([]),
        } as any);

        const result = await service.bulkActivate(bulkDto, 'test-user');

        expect(result.success).toHaveLength(0);
        expect(result.failed).toHaveLength(0);
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle UOM not found scenarios', async () => {
      jest.spyOn(repository, 'findOne').mockResolvedValue(null);

      await expect(service.findOne('non-existent-id')).rejects.toThrow(
        NotFoundException
      );
      await expect(service.findOne('non-existent-id')).rejects.toThrow(
        'UOM with ID non-existent-id not found'
      );
    });

    it('should handle database query failures gracefully', async () => {
      jest.spyOn(repository, 'query').mockRejectedValue(new Error('Database connection failed'));
      
      const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
      jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);

      // Should handle gracefully in dependency check during deactivation
      // The service should catch and log the error, then continue
      await expect(service.deactivate('test-id', 'test-user')).rejects.toThrow(
        expect.any(BadRequestException)
      );
    });

    it('should validate UOM name length boundaries', async () => {
      const emptyNameUom = { ...mockUom, uomName: '' };
      jest.spyOn(repository, 'findOne').mockResolvedValue(emptyNameUom);

      await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
        'UOM name must be 1-100 characters. Got length: 0'
      );

      const longNameUom = { ...mockUom, uomName: 'a'.repeat(101) };
      jest.spyOn(repository, 'findOne').mockResolvedValue(longNameUom);

      await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
        'UOM name must be 1-100 characters. Got length: 101'
      );
    });

    it('should handle locked class business rules', async () => {
      const weightUom = { ...mockUom, uomClass: UomClass.WEIGHT, globalFactor: null };
      jest.spyOn(repository, 'findOne').mockResolvedValue(weightUom);

      await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
        'Locked class UOMs must have a positive global_factor. Current: null'
      );
    });

    it('should handle precision validation for different classes', async () => {
      const volumeUom = { ...mockUom, uomClass: UomClass.VOLUME, globalFactor: 2000000 };
      jest.spyOn(repository, 'findOne').mockResolvedValue(volumeUom);

      await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
        'VOLUME class global_factor seems unrealistic (>1,000,000)'
      );
    });

    it('should handle base standard uniqueness across all classes', async () => {
      const baseStandardUom = { ...mockUom, isBaseStandard: true };
      const existingBase = { ...mockUom, id: 'existing-id', isBaseStandard: true, status: UomStatus.ACTIVE };

      jest.spyOn(repository, 'findOne').mockResolvedValueOnce(baseStandardUom).mockResolvedValueOnce(existingBase);

      await expect(service.activate('test-id', 'test-user')).rejects.toThrow(
        'Base standard already defined for class PACKAGING: TEST. Only one base standard permitted per class.'
      );
    });
  });

  describe('Helper Methods', () => {
    it('should correctly identify locked classes', () => {
      expect(service.isLockedClass(UomClass.COUNT)).toBe(true);
      expect(service.isLockedClass(UomClass.WEIGHT)).toBe(true);
      expect(service.isLockedClass(UomClass.VOLUME)).toBe(true);
      expect(service.isLockedClass(UomClass.LENGTH)).toBe(true);
      expect(service.isLockedClass(UomClass.PACKAGING)).toBe(false);
    });

    it('should get base standards correctly', async () => {
      const baseStandards = [
        { ...mockUom, isBaseStandard: true, status: UomStatus.ACTIVE },
      ];

      jest.spyOn(repository, 'find').mockResolvedValue(baseStandards);

      const result = await service.getBaseStandards();
      expect(result).toEqual(baseStandards);
      expect(repository.find).toHaveBeenCalledWith({
        where: {
          isBaseStandard: true,
          status: UomStatus.ACTIVE,
        },
        order: {
          uomClass: 'ASC',
        },
      });
    });
  });
});
