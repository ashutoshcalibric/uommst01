import { Injectable, CanActivate, ExecutionContext, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MasterUom, UomStatus } from '../entities/master-uom.entity';

@Injectable()
export class DependencyCheckGuard implements CanActivate {
  constructor(
    @InjectRepository(MasterUom)
    private uomRepository: Repository<MasterUom>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const params = request.params;
    const uomId = params.id;
    
    if (!uomId) {
      return true; // Not a deactivation operation
    }

    // Check if this is a deactivation endpoint
    const path = request.route?.path;
    if (!path?.includes('/deactivate')) {
      return true; // Not a deactivation operation
    }

    // Get the UOM to be deactivated
    const uom = await this.uomRepository.findOne({ 
      where: { id: uomId } 
    });
    
    if (!uom) {
      throw new BadRequestException(`UOM with ID ${uomId} not found`);
    }

    if (uom.status !== UomStatus.ACTIVE) {
      throw new BadRequestException(`Only ACTIVE UOMs can be deactivated. Current status: ${uom.status}`);
    }

    // Check for downstream dependencies
    const dependencies = await this.checkDependencies(uomId);
    
    if (dependencies.length > 0) {
      const dependencyList = dependencies.map(dep => `${dep.type} (${dep.count})`).join(', ');
      throw new BadRequestException(
        `Cannot deactivate: ${dependencies.length} active references found. Details: ${dependencyList}.`
      );
    }

    return true;
  }

  private async checkDependencies(uomId: string): Promise<Array<{ type: string; count: number }>> {
    const dependencies: Array<{ type: string; count: number }> = [];

    try {
      // Check SKUCOMM01 master_item.base_uom references
      const skuReferences = await this.uomRepository.query(
        `SELECT COUNT(*) as count FROM master_item WHERE base_uom_id = $1 AND status = 'ACTIVE'`,
        [uomId]
      );
      
      if (parseInt(skuReferences[0]?.count) > 0) {
        dependencies.push({ type: 'master_item.base_uom', count: parseInt(skuReferences[0].count) });
      }

      // Check master_uom_pack_config references
      const packConfigReferences = await this.uomRepository.query(
        `SELECT COUNT(*) as count FROM master_uom_pack_config WHERE uom_code = (SELECT uom_code FROM master_uom WHERE id = $1)`,
        [uomId]
      );
      
      if (parseInt(packConfigReferences[0]?.count) > 0) {
        dependencies.push({ type: 'master_uom_pack_config', count: parseInt(packConfigReferences[0].count) });
      }

      // Check inventory records
      const inventoryReferences = await this.uomRepository.query(
        `SELECT COUNT(*) as count FROM inventory_records WHERE uom_id = $1 AND status = 'ACTIVE'`,
        [uomId]
      );
      
      if (parseInt(inventoryReferences[0]?.count) > 0) {
        dependencies.push({ type: 'inventory_records', count: parseInt(inventoryReferences[0].count) });
      }

      // Check open order lines
      const orderReferences = await this.uomRepository.query(
        `SELECT COUNT(*) as count FROM order_lines WHERE uom_id = $1 AND order_status IN ('OPEN', 'PROCESSING')`,
        [uomId]
      );
      
      if (parseInt(orderReferences[0]?.count) > 0) {
        dependencies.push({ type: 'order_lines', count: parseInt(orderReferences[0].count) });
      }

    } catch (error) {
      // If dependency tables don't exist yet, log but don't fail
      console.warn('Dependency check failed (tables may not exist yet):', error.message);
    }

    return dependencies;
  }
}
