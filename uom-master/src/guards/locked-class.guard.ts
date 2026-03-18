import { Injectable, CanActivate, ExecutionContext, BadRequestException } from '@nestjs/common';
import { UomClass } from '../entities/master-uom.entity';

@Injectable()
export class LockedClassGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const body = request.body;
    
    if (!body || !body.uomClass) {
      return true; // Let validation handle missing fields
    }

    const lockedClasses = [UomClass.COUNT, UomClass.WEIGHT, UomClass.VOLUME, UomClass.LENGTH];
    
    if (lockedClasses.includes(body.uomClass)) {
      throw new BadRequestException(
        `UOM class ${body.uomClass} is system-managed. Records are created via seed migration only. Contact admin for additions via code deployment.`
      );
    }

    return true;
  }
}
