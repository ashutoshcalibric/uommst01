import { ApiProperty } from '@nestjs/swagger';

export class LifecycleResponseDto {
  @ApiProperty({ description: 'Success message' })
  message: string;

  @ApiProperty({ description: 'UOM data after transition' })
  uom: any;

  @ApiProperty({ description: 'Event published status' })
  eventPublished: boolean;

  @ApiProperty({ description: 'Timestamp of transition' })
  timestamp: string;
}

export class BulkLifecycleResponseDto {
  @ApiProperty({ description: 'Array of successfully processed UOM IDs' })
  success: string[];

  @ApiProperty({ description: 'Array of failed UOMs with errors' })
  failed: Array<{
    id: string;
    error: string;
  }>;

  @ApiProperty({ description: 'Total processed count' })
  totalProcessed: number;

  @ApiProperty({ description: 'Success rate percentage' })
  successRate: number;

  @ApiProperty({ description: 'Timestamp of operation' })
  timestamp: string;
}
