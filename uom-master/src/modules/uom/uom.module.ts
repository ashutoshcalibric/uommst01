import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { MasterUom } from '../../entities/master-uom.entity';
import { UomService } from '../../services/uom.service';
import { UomEventPublisher } from '../../services/uom-event-publisher.service';
import { UomController } from '../../controllers/uom.controller';
import { LockedClassGuard } from '../../guards/locked-class.guard';
import { BaseStandardGuard } from '../../guards/base-standard.guard';
import { DependencyCheckGuard } from '../../guards/dependency-check.guard';
import { UomExceptionFilter } from '../../filters/uom-exception.filter';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([MasterUom]),
  ],
  controllers: [UomController],
  providers: [
    UomService, 
    UomEventPublisher,
    LockedClassGuard,
    BaseStandardGuard,
    DependencyCheckGuard,
    UomExceptionFilter,
  ],
  exports: [UomService, UomEventPublisher],
})
export class UomModule {}
