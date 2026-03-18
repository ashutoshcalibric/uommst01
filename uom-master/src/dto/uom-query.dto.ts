import { IsOptional, IsEnum, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { UomClass, UomStatus } from '../entities/master-uom.entity';
import { Transform } from 'class-transformer';

export class UomQueryDto {
  @ApiPropertyOptional({ 
    description: 'Filter by UOM class',
    enum: UomClass
  })
  @IsOptional()
  @IsEnum(UomClass)
  @Transform(({ value }) => value?.toUpperCase())
  uomClass?: UomClass;

  @ApiPropertyOptional({ 
    description: 'Filter by status',
    enum: UomStatus
  })
  @IsOptional()
  @IsEnum(UomStatus)
  @Transform(({ value }) => value?.toUpperCase())
  status?: UomStatus;

  @ApiPropertyOptional({ 
    description: 'Search by UOM code or name',
    example: 'KG'
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ 
    description: 'Page number',
    example: 1,
    default: 1
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value) || 1)
  page?: number = 1;

  @ApiPropertyOptional({ 
    description: 'Items per page',
    example: 20,
    default: 20
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(value) || 20)
  limit?: number = 20;
}
