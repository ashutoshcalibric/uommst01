import { Injectable, CanActivate, ExecutionContext, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MasterUom, UomStatus, UomClass } from '../entities/master-uom.entity';

@Injectable()
export class BaseStandardGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectRepository(MasterUom)
    private uomRepository: Repository<MasterUom>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const body = request.body;
    const params = request.params;
    
    // Get the UOM being updated/activated
    const uomId = params.id;
    
    if (!body || body.isBaseStandard !== true) {
      return true; // Not setting base standard, allow
    }

    // Find existing base standard for this class
    let uomClass: string;
    
    if (uomId) {
      // Update operation - get the UOM class from existing record
      const existingUom = await this.uomRepository.findOne({ 
        where: { id: uomId } 
      });
      
      if (!existingUom) {
        throw new BadRequestException(`UOM with ID ${uomId} not found`);
      }
      
      uomClass = existingUom.uomClass;
    } else {
      // Create operation - get from request body
      uomClass = body.uomClass;
    }

    if (!uomClass) {
      return true;
    }

    // Check for existing active base standard in the same class
    const existingBaseStandard = await this.uomRepository.findOne({
      where: {
        uomClass: uomClass as UomClass,
        isBaseStandard: true,
        status: UomStatus.ACTIVE,
      },
    });

    if (existingBaseStandard && existingBaseStandard.id !== uomId) {
      throw new BadRequestException(
        `Base standard already defined for class ${uomClass}: ${existingBaseStandard.uomCode}. Only one base standard permitted per class.`
      );
    }

    return true;
  }
}
