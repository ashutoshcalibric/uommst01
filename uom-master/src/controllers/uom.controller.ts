import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
  HttpStatus,
  UseFilters,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { UomService } from '../services/uom.service';
import { CreateUomDto } from '../dto/create-uom.dto';
import { UpdateUomDto } from '../dto/update-uom.dto';
import { BulkActivateDto } from '../dto/bulk-activate.dto';
import { UomQueryDto } from '../dto/uom-query.dto';
import { MasterUom } from '../entities/master-uom.entity';
import { LockedClassGuard } from '../guards/locked-class.guard';
import { BaseStandardGuard } from '../guards/base-standard.guard';
import { DependencyCheckGuard } from '../guards/dependency-check.guard';
import { LifecycleResponseDto, BulkLifecycleResponseDto } from '../dto/lifecycle-response.dto';
import { UomExceptionFilter } from '../filters/uom-exception.filter';

@ApiTags('UOM Management')
@Controller('api/v1/uom')
@UseFilters(UomExceptionFilter)
export class UomController {
  constructor(private readonly uomService: UomService) {}

  @Post()
  @UseGuards(LockedClassGuard)
  @ApiOperation({ summary: 'Create new UOM (PACKAGING only)' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'UOM created successfully', type: MasterUom })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid request or locked class' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'UOM code already exists' })
  async create(@Body() createUomDto: CreateUomDto, @Request() req) {
    const userId = req.user?.id || 'system';
    return await this.uomService.create(createUomDto, userId);
  }

  @Get()
  @ApiOperation({ summary: 'List all UOMs with filtering and pagination' })
  @ApiResponse({ status: HttpStatus.OK, description: 'UOMs retrieved successfully' })
  @ApiQuery({ name: 'uomClass', required: false, enum: ['COUNT', 'WEIGHT', 'VOLUME', 'LENGTH', 'PACKAGING'] })
  @ApiQuery({ name: 'status', required: false, enum: ['DRAFT', 'ACTIVE', 'INACTIVE'] })
  @ApiQuery({ name: 'search', required: false, description: 'Search by code or name' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  async findAll(@Query() query: UomQueryDto) {
    return await this.uomService.findAll(query);
  }

  @Get('base-standards')
  @ApiOperation({ summary: 'Get base standard UOMs (one per class)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Base standards retrieved successfully', type: [MasterUom] })
  async getBaseStandards() {
    return await this.uomService.getBaseStandards();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get UOM by ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'UOM retrieved successfully', type: MasterUom })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'UOM not found' })
  @ApiParam({ name: 'id', description: 'UOM UUID' })
  async findOne(@Param('id') id: string) {
    return await this.uomService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(BaseStandardGuard)
  @ApiOperation({ summary: 'Update UOM (precision, is_base_standard only for locked classes)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'UOM updated successfully', type: MasterUom })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'UOM not found' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Invalid field update for locked class' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Base standard conflict' })
  @ApiParam({ name: 'id', description: 'UOM UUID' })
  async update(@Param('id') id: string, @Body() updateUomDto: UpdateUomDto, @Request() req) {
    const userId = req.user?.id || 'system';
    return await this.uomService.update(id, updateUomDto, userId);
  }

  @Post(':id/activate')
  @UseGuards(BaseStandardGuard)
  @ApiOperation({ summary: 'Activate UOM (DRAFT → ACTIVE)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'UOM activated successfully', type: LifecycleResponseDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'UOM not found' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'UOM not in DRAFT status or validation failed' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Base standard conflict' })
  @ApiParam({ name: 'id', description: 'UOM UUID' })
  async activate(@Param('id') id: string, @Request() req) {
    const userId = req.user?.id || 'system';
    const result = await this.uomService.activate(id, userId);
    
    return {
      message: `UOM ${result.uomCode} activated successfully`,
      uom: result,
      eventPublished: true,
      timestamp: new Date().toISOString(),
    };
  }

  @Post(':id/deactivate')
  @UseGuards(DependencyCheckGuard)
  @ApiOperation({ summary: 'Deactivate UOM (ACTIVE → INACTIVE)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'UOM deactivated successfully', type: LifecycleResponseDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'UOM not found' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'UOM not in ACTIVE status' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Active dependencies found' })
  @ApiParam({ name: 'id', description: 'UOM UUID' })
  async deactivate(@Param('id') id: string, @Request() req) {
    const userId = req.user?.id || 'system';
    const result = await this.uomService.deactivate(id, userId);
    
    return {
      message: `UOM ${result.uomCode} deactivated successfully`,
      uom: result,
      eventPublished: true,
      timestamp: new Date().toISOString(),
    };
  }

  @Post(':id/reactivate')
  @UseGuards(BaseStandardGuard)
  @ApiOperation({ summary: 'Reactivate UOM (INACTIVE → ACTIVE)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'UOM reactivated successfully', type: LifecycleResponseDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'UOM not found' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'UOM not in INACTIVE status' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: 'Base standard conflict' })
  @ApiParam({ name: 'id', description: 'UOM UUID' })
  async reactivate(@Param('id') id: string, @Request() req) {
    const userId = req.user?.id || 'system';
    const result = await this.uomService.reactivate(id, userId);
    
    return {
      message: `UOM ${result.uomCode} reactivated successfully`,
      uom: result,
      eventPublished: true,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('bulk-activate')
  @ApiOperation({ summary: 'Bulk activate multiple UOMs' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Bulk activation completed', type: BulkLifecycleResponseDto })
  async bulkActivate(@Body() bulkActivateDto: BulkActivateDto, @Request() req) {
    const userId = req.user?.id || 'system';
    const result = await this.uomService.bulkActivate(bulkActivateDto, userId);
    
    const totalProcessed = result.success.length + result.failed.length;
    const successRate = totalProcessed > 0 ? (result.success.length / totalProcessed) * 100 : 0;
    
    return {
      ...result,
      totalProcessed,
      successRate: Math.round(successRate * 100) / 100,
      timestamp: new Date().toISOString(),
    };
  }
}
