import { Test, TestingModule } from '@nestjs/testing';
import { UomService } from '../services/uom.service';
import { UomEventPublisher } from '../services/uom-event-publisher.service';
import { MasterUom, UomClass, UomStatus } from '../entities/master-uom.entity';
import { Repository } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException } from '@nestjs/common';

describe('UOM Lifecycle Management', () => {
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
    expect(repository).toBeDefined();
    expect(eventPublisher).toBeDefined();
  });

  describe('DRAFT → ACTIVATE transition', () => {
    it('should successfully activate a valid DRAFT UOM', async () => {
      const userId = 'test-user';
      const activatedUom = { ...mockUom, status: UomStatus.ACTIVE };

      jest.spyOn(repository, 'findOne').mockResolvedValue(mockUom);
      jest.spyOn(repository, 'findOne').mockResolvedValue(null); // No existing base standard
      jest.spyOn(repository, 'save').mockResolvedValue(activatedUom);
      jest.spyOn(eventPublisher, 'publishUomActivated').mockResolvedValue();

      const result = await service.activate(mockUom.id, userId);

      expect(result.status).toBe(UomStatus.ACTIVE);
      expect(result.updatedBy).toBe(userId);
      expect(eventPublisher.publishUomActivated).toHaveBeenCalledWith(activatedUom);
    });

    it('should reject activation of non-DRAFT UOM', async () => {
      const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
      jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);

      await expect(service.activate(mockUom.id, 'test-user')).rejects.toThrow(
        BadRequestException
      );
    });

    it('should validate mandatory fields before activation', async () => {
      const invalidUom = { ...mockUom, uomCode: '' };
      jest.spyOn(repository, 'findOne').mockResolvedValue(invalidUom);

      await expect(service.activate(mockUom.id, 'test-user')).rejects.toThrow(
        'All mandatory fields (uom_code, uom_name, uom_class) must be filled before activation'
      );
    });

    it('should validate precision range before activation', async () => {
      const invalidUom = { ...mockUom, decimalPrecision: 7 };
      jest.spyOn(repository, 'findOne').mockResolvedValue(invalidUom);

      await expect(service.activate(mockUom.id, 'test-user')).rejects.toThrow(
        'decimal_precision must be between 0 and 6. Got: 7.'
      );
    });

    it('should validate PACKAGING UOM has NULL global_factor', async () => {
      const invalidUom = { ...mockUom, globalFactor: 1.0 };
      jest.spyOn(repository, 'findOne').mockResolvedValue(invalidUom);

      await expect(service.activate(mockUom.id, 'test-user')).rejects.toThrow(
        'PACKAGING class UOMs must have NULL global_factor. Conversion defined per SKU in pack config.'
      );
    });
  });

  describe('ACTIVE → DEACTIVATE transition', () => {
    it('should successfully deactivate an ACTIVE UOM without dependencies', async () => {
      const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
      const deactivatedUom = { ...activeUom, status: UomStatus.INACTIVE };

      jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);
      jest.spyOn(repository, 'query').mockResolvedValue([{ count: '0' }]); // No dependencies
      jest.spyOn(repository, 'find').mockResolvedValue([activeUom, { ...activeUom, id: 'other' }]); // Other active UOMs exist
      jest.spyOn(repository, 'save').mockResolvedValue(deactivatedUom);
      jest.spyOn(eventPublisher, 'publishUomDeactivated').mockResolvedValue();

      const result = await service.deactivate(mockUom.id, 'test-user');

      expect(result.status).toBe(UomStatus.INACTIVE);
      expect(eventPublisher.publishUomDeactivated).toHaveBeenCalledWith(deactivatedUom, 'Manual deactivation');
    });

    it('should reject deactivation with active dependencies', async () => {
      const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
      
      jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);
      jest.spyOn(repository, 'query').mockResolvedValue([{ count: '5' }]); // Has dependencies

      await expect(service.deactivate(mockUom.id, 'test-user')).rejects.toThrow(
        'Cannot deactivate: 5 active references found.'
      );
    });

    it('should reject deactivation of only ACTIVE UOM in class', async () => {
      const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
      
      jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);
      jest.spyOn(repository, 'query').mockResolvedValue([{ count: '0' }]); // No dependencies
      jest.spyOn(repository, 'find').mockResolvedValue([activeUom]); // Only this UOM is active

      await expect(service.deactivate(mockUom.id, 'test-user')).rejects.toThrow(
        'Cannot deactivate the only ACTIVE UOM in class PACKAGING. At least one UOM must remain active.'
      );
    });
  });

  describe('INACTIVE → REACTIVATE transition', () => {
    it('should successfully reactivate an INACTIVE UOM', async () => {
      const inactiveUom = { ...mockUom, status: UomStatus.INACTIVE };
      const reactivatedUom = { ...inactiveUom, status: UomStatus.ACTIVE };

      jest.spyOn(repository, 'findOne').mockResolvedValue(inactiveUom);
      jest.spyOn(repository, 'findOne').mockResolvedValue(null); // No existing base standard
      jest.spyOn(repository, 'save').mockResolvedValue(reactivatedUom);
      jest.spyOn(eventPublisher, 'publishUomReactivated').mockResolvedValue();

      const result = await service.reactivate(mockUom.id, 'test-user');

      expect(result.status).toBe(UomStatus.ACTIVE);
      expect(eventPublisher.publishUomReactivated).toHaveBeenCalledWith(reactivatedUom);
    });

    it('should reject reactivation of non-INACTIVE UOM', async () => {
      const draftUom = { ...mockUom, status: UomStatus.DRAFT };
      jest.spyOn(repository, 'findOne').mockResolvedValue(draftUom);

      await expect(service.reactivate(mockUom.id, 'test-user')).rejects.toThrow(
        'Only INACTIVE UOMs can be reactivated. Current status: DRAFT'
      );
    });

    it('should re-validate business rules on reactivation', async () => {
      const inactiveUom = { ...mockUom, status: UomStatus.INACTIVE, decimalPrecision: 7 };
      jest.spyOn(repository, 'findOne').mockResolvedValue(inactiveUom);

      await expect(service.reactivate(mockUom.id, 'test-user')).rejects.toThrow(
        'decimal_precision must be between 0 and 6. Got: 7.'
      );
    });
  });

  describe('Domain Events', () => {
    it('should publish UomActivated event on activation', async () => {
      const activatedUom = { ...mockUom, status: UomStatus.ACTIVE };
      
      jest.spyOn(repository, 'findOne').mockResolvedValue(mockUom);
      jest.spyOn(repository, 'findOne').mockResolvedValue(null); // No existing base standard
      jest.spyOn(repository, 'save').mockResolvedValue(activatedUom);
      jest.spyOn(eventPublisher, 'publishUomActivated').mockResolvedValue();

      await service.activate(mockUom.id, 'test-user');

      expect(eventPublisher.publishUomActivated).toHaveBeenCalledTimes(1);
      expect(eventPublisher.publishUomActivated).toHaveBeenCalledWith(activatedUom);
    });

    it('should publish UomDeactivated event on deactivation', async () => {
      const activeUom = { ...mockUom, status: UomStatus.ACTIVE };
      const deactivatedUom = { ...activeUom, status: UomStatus.INACTIVE };
      
      jest.spyOn(repository, 'findOne').mockResolvedValue(activeUom);
      jest.spyOn(repository, 'query').mockResolvedValue([{ count: '0' }]);
      jest.spyOn(repository, 'find').mockResolvedValue([activeUom, { ...activeUom, id: 'other' }]);
      jest.spyOn(repository, 'save').mockResolvedValue(deactivatedUom);
      jest.spyOn(eventPublisher, 'publishUomDeactivated').mockResolvedValue();

      await service.deactivate(mockUom.id, 'test-user');

      expect(eventPublisher.publishUomDeactivated).toHaveBeenCalledTimes(1);
      expect(eventPublisher.publishUomDeactivated).toHaveBeenCalledWith(deactivatedUom, 'Manual deactivation');
    });

    it('should publish UomReactivated event on reactivation', async () => {
      const inactiveUom = { ...mockUom, status: UomStatus.INACTIVE };
      const reactivatedUom = { ...inactiveUom, status: UomStatus.ACTIVE };
      
      jest.spyOn(repository, 'findOne').mockResolvedValue(inactiveUom);
      jest.spyOn(repository, 'findOne').mockResolvedValue(null); // No existing base standard
      jest.spyOn(repository, 'save').mockResolvedValue(reactivatedUom);
      jest.spyOn(eventPublisher, 'publishUomReactivated').mockResolvedValue();

      await service.reactivate(mockUom.id, 'test-user');

      expect(eventPublisher.publishUomReactivated).toHaveBeenCalledTimes(1);
      expect(eventPublisher.publishUomReactivated).toHaveBeenCalledWith(reactivatedUom);
    });
  });
});
