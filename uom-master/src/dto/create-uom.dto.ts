import { IsString, IsEnum, IsOptional, IsNumber, Max, Min, Length, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UomClass } from '../entities/master-uom.entity';

export class CreateUomDto {
  @ApiProperty({ description: 'UOM code (2-10 characters, uppercase)', example: 'CRATE' })
  @IsString()
  @Length(2, 10)
  @Transform(({ value }) => value?.toUpperCase())
  uomCode: string;

  @ApiProperty({ description: 'UOM display name', example: 'Crate' })
  @IsString()
  @Length(1, 100)
  uomName: string;

  @ApiProperty({ 
    description: 'UOM class (auto-set to PACKAGING for creation)', 
    enum: UomClass,
    default: UomClass.PACKAGING
  })
  @IsEnum(UomClass)
  uomClass: UomClass = UomClass.PACKAGING;

  @ApiPropertyOptional({ description: 'Base standard flag', default: false })
  @IsOptional()
  @IsBoolean()
  isBaseStandard?: boolean = false;

  @ApiPropertyOptional({ description: 'Global factor (must be NULL for PACKAGING)', nullable: true })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  globalFactor?: number | null = null;

  @ApiProperty({ description: 'Decimal precision (0-6)', example: 0, minimum: 0, maximum: 6 })
  @IsNumber()
  @Min(0)
  @Max(6)
  decimalPrecision: number;
}
