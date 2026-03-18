import { IsArray, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BulkActivateDto {
  @ApiProperty({ 
    description: 'Array of UOM IDs to activate',
    example: ['550e8400-e29b-41d4-a716-446655440000'],
    isArray: true
  })
  @IsArray()
  @IsUUID('4', { each: true })
  uomIds: string[];
}
