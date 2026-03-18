import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { UomStatus } from '../entities/master-uom.entity';

export class StateTransitionDto {
  @ApiProperty({ 
    description: 'Target status for transition',
    enum: UomStatus
  })
  @IsEnum(UomStatus)
  targetStatus: UomStatus;

  @ApiProperty({ 
    description: 'Reason for transition (optional for deactivation)',
    required: false
  })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiProperty({ 
    description: 'Force transition flag (bypass some validations - admin only)',
    required: false
  })
  @IsOptional()
  forceTransition?: boolean = false;
}
