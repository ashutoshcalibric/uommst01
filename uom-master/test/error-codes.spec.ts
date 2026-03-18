import { Test, TestingModule } from '@nestjs/testing';
import { UomController } from '../src/controllers/uom.controller';
import { UomService } from '../src/services/uom.service';
import { UomModule } from '../src/modules/uom/uom.module';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateUomDto } from '../src/dto/create-uom.dto';
import { UomClass } from '../src/entities/master-uom.entity';

describe('UOM Error Codes and Guards', () => {
  let controller: UomController;
  let service: UomService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [UomModule],
    })
      .overrideProvider(UomService)
      .useValue({
        create: jest.fn(),
        findAll: jest.fn(),
        findOne: jest.fn(),
        update: jest.fn(),
        activate: jest.fn(),
        deactivate: jest.fn(),
        reactivate: jest.fn(),
        bulkActivate: jest.fn(),
        getBaseStandards: jest.fn(),
      })
      .compile();

    controller = module.get<UomController>(UomController);
    service = module.get<UomService>(UomService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  describe('ERR-UOM-001: Locked Class Guard', () => {
    it('should reject UOM creation for locked classes', async () => {
      const createDto: CreateUomDto = {
        uomCode: 'KG2',
        uomName: 'Kilogram 2',
        uomClass: UomClass.WEIGHT, // Locked class
        decimalPrecision: 3,
      };

      jest.spyOn(service, 'create').mockRejectedValue(
        new BadRequestException('UOM class WEIGHT is system-managed. Records are created via seed migration only.')
      );

      await expect(controller.create(createDto, { user: { id: 'test-user' } })).rejects.toThrow(
        BadRequestException
      );
    });

    it('should allow UOM creation for PACKAGING class', async () => {
      const createDto: CreateUomDto = {
        uomCode: 'CRATE',
        uomName: 'Crate',
        uomClass: UomClass.PACKAGING, // Extensible class
        decimalPrecision: 0,
      };

      const mockUom = {
        id: 'test-id',
        ...createDto,
        status: 'DRAFT',
        createdBy: 'test-user',
        updatedBy: 'test-user',
      };

      jest.spyOn(service, 'create').mockResolvedValue(mockUom as any);

      const result = await controller.create(createDto, { user: { id: 'test-user' } });
      expect(result).toEqual(mockUom);
    });
  });

  describe('ERR-UOM-002: Duplicate UOM Code', () => {
    it('should reject duplicate UOM codes', async () => {
      const createDto: CreateUomDto = {
        uomCode: 'EA', // Existing code
        uomName: 'Each 2',
        uomClass: UomClass.PACKAGING,
        decimalPrecision: 0,
      };

      jest.spyOn(service, 'create').mockRejectedValue(
        new BadRequestException('UOM code EA already exists.')
      );

      await expect(controller.create(createDto, { user: { id: 'test-user' } })).rejects.toThrow(
        BadRequestException
      );
    });
  });

  describe('ERR-UOM-005: Precision Validation', () => {
    it('should reject precision out of range', async () => {
      const createDto: CreateUomDto = {
        uomCode: 'TEST',
        uomName: 'Test UOM',
        uomClass: UomClass.PACKAGING,
        decimalPrecision: 7, // Out of range (0-6)
      };

      jest.spyOn(service, 'create').mockRejectedValue(
        new BadRequestException('decimal_precision must be between 0 and 6. Got: 7.')
      );

      await expect(controller.create(createDto, { user: { id: 'test-user' } })).rejects.toThrow(
        BadRequestException
      );
    });
  });

  describe('ERR-UOM-007: PACKAGING Global Factor', () => {
    it('should reject PACKAGING UOM with non-NULL global factor', async () => {
      const createDto: CreateUomDto = {
        uomCode: 'TEST',
        uomName: 'Test UOM',
        uomClass: UomClass.PACKAGING,
        globalFactor: 1.0, // Should be NULL for PACKAGING
        decimalPrecision: 0,
      };

      jest.spyOn(service, 'create').mockRejectedValue(
        new BadRequestException('PACKAGING class UOMs must have NULL global_factor. Conversion defined per SKU in pack config.')
      );

      await expect(controller.create(createDto, { user: { id: 'test-user' } })).rejects.toThrow(
        BadRequestException
      );
    });
  });
});
