import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, SelectQueryBuilder } from 'typeorm';
import { MasterUom, UomClass, UomStatus } from '../entities/master-uom.entity';
import { CreateUomDto } from '../dto/create-uom.dto';
import { UpdateUomDto } from '../dto/update-uom.dto';
import { BulkActivateDto } from '../dto/bulk-activate.dto';
import { UomQueryDto } from '../dto/uom-query.dto';
import { UomEventPublisher } from './uom-event-publisher.service';

@Injectable()
export class UomService {
  constructor(
    @InjectRepository(MasterUom)
    private readonly uomRepository: Repository<MasterUom>,
    private readonly eventPublisher: UomEventPublisher,
  ) {}

  async create(createUomDto: CreateUomDto, userId: string): Promise<MasterUom> {
    // Validate that only PACKAGING class can be created
    if (createUomDto.uomClass !== UomClass.PACKAGING) {
      throw new BadRequestException(
        `UOM class ${createUomDto.uomClass} is system-managed. Records are created via seed migration only.`
      );
    }

    // Check for duplicate UOM code
    const existingUom = await this.uomRepository.findOne({
      where: { uomCode: createUomDto.uomCode },
    });

    if (existingUom) {
      throw new BadRequestException(`UOM code ${createUomDto.uomCode} already exists.`);
    }

    // PACKAGING UOMs must have NULL global_factor
    if (createUomDto.globalFactor !== null) {
      throw new BadRequestException(
        'PACKAGING class UOMs must have NULL global_factor. Conversion defined per SKU in pack config.'
      );
    }

    const uom = this.uomRepository.create({
      ...createUomDto,
      status: UomStatus.DRAFT,
      createdBy: userId,
      updatedBy: userId,
    });

    return await this.uomRepository.save(uom);
  }

  async findAll(query: UomQueryDto): Promise<{ data: MasterUom[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 20, uomClass, status, search } = query;
    const skip = (page - 1) * limit;

    let queryBuilder: SelectQueryBuilder<MasterUom> = this.uomRepository
      .createQueryBuilder('uom')
      .orderBy('uom.uomClass, uom.uomCode');

    // Apply filters
    if (uomClass) {
      queryBuilder = queryBuilder.andWhere('uom.uomClass = :uomClass', { uomClass });
    }

    if (status) {
      queryBuilder = queryBuilder.andWhere('uom.status = :status', { status });
    }

    if (search) {
      queryBuilder = queryBuilder.andWhere(
        '(uom.uomCode ILIKE :search OR uom.uomName ILIKE :search)',
        { search: `%${search}%` }
      );
    }

    const [data, total] = await queryBuilder
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      data,
      total,
      page,
      limit,
    };
  }

  async findOne(id: string): Promise<MasterUom> {
    const uom = await this.uomRepository.findOne({ where: { id } });
    
    if (!uom) {
      throw new NotFoundException(`UOM with ID ${id} not found`);
    }

    return uom;
  }

  async update(id: string, updateUomDto: UpdateUomDto, userId: string): Promise<MasterUom> {
    const uom = await this.findOne(id);

    // Check if trying to edit locked fields on locked-class records
    const isLockedClass = [UomClass.COUNT, UomClass.WEIGHT, UomClass.VOLUME, UomClass.LENGTH].includes(uom.uomClass);
    
    if (isLockedClass) {
      const lockedFields = ['uomCode', 'uomClass', 'globalFactor'];
      for (const field of lockedFields) {
        if (updateUomDto[field] !== undefined && updateUomDto[field] !== uom[field]) {
          throw new BadRequestException(
            `Field ${field} is read-only for system-managed UOM class ${uom.uomClass}.`
          );
        }
      }
    }

    // Validate precision range
    if (updateUomDto.decimalPrecision !== undefined) {
      if (updateUomDto.decimalPrecision < 0 || updateUomDto.decimalPrecision > 6) {
        throw new BadRequestException(
          `decimal_precision must be between 0 and 6. Got: ${updateUomDto.decimalPrecision}.`
        );
      }
    }

    // Check base standard uniqueness if setting to true
    if (updateUomDto.isBaseStandard === true && !uom.isBaseStandard) {
      const existingBase = await this.uomRepository.findOne({
        where: {
          uomClass: uom.uomClass,
          isBaseStandard: true,
          status: UomStatus.ACTIVE,
        },
      });

      if (existingBase && existingBase.id !== id) {
        throw new ConflictException(
          `Base standard already defined for class ${uom.uomClass}: ${existingBase.uomCode}. Only one base standard permitted per class.`
        );
      }
    }

    Object.assign(uom, updateUomDto, { updatedBy: userId });
    return await this.uomRepository.save(uom);
  }

  async activate(id: string, userId: string): Promise<MasterUom> {
    const uom = await this.findOne(id);

    // State validation gate
    if (uom.status !== UomStatus.DRAFT) {
      throw new BadRequestException(`Only DRAFT UOMs can be activated. Current status: ${uom.status}`);
    }

    // Comprehensive activation validation
    await this.validateForActivation(uom);

    // Update state and audit
    uom.status = UomStatus.ACTIVE;
    uom.updatedBy = userId;
    
    const activatedUom = await this.uomRepository.save(uom);
    
    // Publish domain event
    await this.eventPublisher.publishUomActivated(activatedUom);

    return activatedUom;
  }

  private async validateForActivation(uom: MasterUom): Promise<void> {
    // Validate mandatory fields
    if (!uom.uomCode || !uom.uomName || !uom.uomClass) {
      throw new BadRequestException('All mandatory fields (uom_code, uom_name, uom_class) must be filled before activation');
    }

    // Validate precision range
    if (uom.decimalPrecision < 0 || uom.decimalPrecision > 6) {
      throw new BadRequestException(
        `decimal_precision must be between 0 and 6. Got: ${uom.decimalPrecision}.`
      );
    }

    // PACKAGING specific validation
    if (uom.uomClass === UomClass.PACKAGING) {
      if (uom.globalFactor !== null) {
        throw new BadRequestException(
          'PACKAGING class UOMs must have NULL global_factor. Conversion defined per SKU in pack config.'
        );
      }
    } else {
      // Locked classes must have valid global factor
      if (uom.globalFactor === null || uom.globalFactor <= 0) {
        throw new BadRequestException(
          `Locked class UOMs must have a positive global_factor. Current: ${uom.globalFactor}`
        );
      }
    }

    // Base standard uniqueness check
    if (uom.isBaseStandard) {
      const existingBase = await this.uomRepository.findOne({
        where: {
          uomClass: uom.uomClass,
          isBaseStandard: true,
          status: UomStatus.ACTIVE,
        },
      });

      if (existingBase && existingBase.id !== uom.id) {
        throw new BadRequestException(
          `Base standard already defined for class ${uom.uomClass}: ${existingBase.uomCode}. Only one base standard permitted per class.`
        );
      }
    }

    // Additional business rule validation
    await this.validateBusinessRules(uom);
  }

  private async validateBusinessRules(uom: MasterUom): Promise<void> {
    // Validate UOM code format
    if (!/^[A-Z0-9]{2,10}$/.test(uom.uomCode)) {
      throw new BadRequestException(
        `UOM code must be 2-10 uppercase alphanumeric characters. Got: ${uom.uomCode}`
      );
    }

    // Validate UOM name
    if (uom.uomName.length < 1 || uom.uomName.length > 100) {
      throw new BadRequestException(
        `UOM name must be 1-100 characters. Got length: ${uom.uomName.length}`
      );
    }

    // Class-specific validation
    switch (uom.uomClass) {
      case UomClass.COUNT:
        if (uom.globalFactor !== null && !Number.isInteger(uom.globalFactor)) {
          throw new BadRequestException('COUNT class UOMs must have integer global_factor');
        }
        break;
      
      case UomClass.WEIGHT:
        if (uom.globalFactor !== null && uom.globalFactor > 1000000) {
          throw new BadRequestException('WEIGHT class global_factor seems unrealistic (>1,000,000)');
        }
        break;
      
      case UomClass.VOLUME:
        if (uom.globalFactor !== null && uom.globalFactor > 1000000) {
          throw new BadRequestException('VOLUME class global_factor seems unrealistic (>1,000,000)');
        }
        break;
      
      case UomClass.LENGTH:
        if (uom.globalFactor !== null && uom.globalFactor > 10000) {
          throw new BadRequestException('LENGTH class global_factor seems unrealistic (>10,000)');
        }
        break;
      
      case UomClass.PACKAGING:
        // PACKAGING validation already handled above
        break;
    }
  }

  async deactivate(id: string, userId: string): Promise<MasterUom> {
    const uom = await this.findOne(id);

    // State validation gate
    if (uom.status !== UomStatus.ACTIVE) {
      throw new BadRequestException(`Only ACTIVE UOMs can be deactivated. Current status: ${uom.status}`);
    }

    // Dependency check gate
    const dependencies = await this.checkDependencies(id);
    if (dependencies.length > 0) {
      const dependencyList = dependencies.map(dep => `${dep.type} (${dep.count})`).join(', ');
      throw new BadRequestException(
        `Cannot deactivate: ${dependencies.length} active references found. Details: ${dependencyList}.`
      );
    }

    // Business rule: Cannot deactivate base standard if it's the only one in class
    if (uom.isBaseStandard) {
      const otherActiveInClass = await this.uomRepository.find({
        where: {
          uomClass: uom.uomClass,
          status: UomStatus.ACTIVE,
        },
      });

      if (otherActiveInClass.length === 1) {
        throw new BadRequestException(
          `Cannot deactivate the only ACTIVE UOM in class ${uom.uomClass}. At least one UOM must remain active.`
        );
      }
    }

    // Update state and audit
    uom.status = UomStatus.INACTIVE;
    uom.updatedBy = userId;
    
    const deactivatedUom = await this.uomRepository.save(uom);
    
    // Publish domain event
    await this.eventPublisher.publishUomDeactivated(deactivatedUom, 'Manual deactivation');

    return deactivatedUom;
  }

  async reactivate(id: string, userId: string): Promise<MasterUom> {
    const uom = await this.findOne(id);

    // State validation gate
    if (uom.status !== UomStatus.INACTIVE) {
      throw new BadRequestException(`Only INACTIVE UOMs can be reactivated. Current status: ${uom.status}`);
    }

    // Re-validation of all business rules
    await this.validateForActivation(uom);

    // Update state and audit
    uom.status = UomStatus.ACTIVE;
    uom.updatedBy = userId;
    
    const reactivatedUom = await this.uomRepository.save(uom);
    
    // Publish domain event
    await this.eventPublisher.publishUomReactivated(reactivatedUom);

    return reactivatedUom;
  }

  async bulkActivate(bulkActivateDto: BulkActivateDto, userId: string): Promise<{ success: string[]; failed: { id: string; error: string }[] }> {
    const { uomIds } = bulkActivateDto;
    const success: string[] = [];
    const failed: { id: string; error: string }[] = [];

    // Pre-validate all UOMs exist and are in DRAFT status
    const uoms = await this.uomRepository
      .createQueryBuilder('uom')
      .where('uom.id IN (:...uomIds)', { uomIds })
      .getMany();

    const foundIds = uoms.map(u => u.id);
    const missingIds = uomIds.filter(id => !foundIds.includes(id));
    
    for (const missingId of missingIds) {
      failed.push({ id: missingId, error: 'UOM not found' });
    }

    // Process valid UOMs
    for (const uom of uoms) {
      try {
        await this.activate(uom.id, userId);
        success.push(uom.id);
      } catch (error) {
        failed.push({ id: uom.id, error: error.message });
      }
    }

    return { success, failed };
  }

  async getBaseStandards(): Promise<MasterUom[]> {
    return await this.uomRepository.find({
      where: {
        isBaseStandard: true,
        status: UomStatus.ACTIVE,
      },
      order: {
        uomClass: 'ASC',
      },
    });
  }

  private async checkDependencies(uomId: string): Promise<Array<{ type: string; count: number }>> {
    const dependencies: Array<{ type: string; count: number }> = [];

    // For now, we'll implement a simplified dependency check
    // In a real system, these would check actual dependent tables
    // For demo purposes, we'll only block deactivation in specific scenarios
    
    // Since we don't have the dependent tables yet, we'll allow deactivation
    // In production, this would check:
    // - master_item.base_uom references
    // - master_uom_pack_config references  
    // - inventory_records references
    // - order_lines references
    
    // For demonstration, we'll simulate a dependency check
    // that blocks deactivation only for specific UOMs
    const uom = await this.findOne(uomId);
    
    // Simulate: Don't allow deactivation of base standards that are commonly used
    if (uom.isBaseStandard && ['EA', 'KGM', 'LTR', 'MTQ'].includes(uom.uomCode)) {
      dependencies.push({ type: 'critical_base_standard', count: 1 });
    }

    return dependencies;
  }

  // Helper method to check if a class is locked
  isLockedClass(uomClass: UomClass): boolean {
    return [UomClass.COUNT, UomClass.WEIGHT, UomClass.VOLUME, UomClass.LENGTH].includes(uomClass);
  }
}
