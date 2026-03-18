import { Entity, PrimaryGeneratedColumn, Column, Index, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export enum UomClass {
  COUNT = 'COUNT',
  WEIGHT = 'WEIGHT',
  VOLUME = 'VOLUME',
  LENGTH = 'LENGTH',
  PACKAGING = 'PACKAGING',
}

export enum UomStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

@Entity('master_uom')
@Index('idx_uom_code', ['uomCode'], { unique: true })
@Index('idx_uom_class_status', ['uomClass', 'status'])
@Index('idx_uom_base', ['uomClass', 'isBaseStandard'], { 
  where: "is_base_standard = true AND status = 'ACTIVE'" 
})
export class MasterUom {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 10, unique: true, name: 'uom_code' })
  uomCode: string;

  @Column({ type: 'varchar', length: 100, name: 'uom_name' })
  uomName: string;

  @Column({ 
    type: 'enum', 
    enum: UomClass, 
    name: 'uom_class' 
  })
  uomClass: UomClass;

  @Column({ 
    type: 'boolean', 
    default: false, 
    name: 'is_base_standard' 
  })
  isBaseStandard: boolean;

  @Column({ 
    type: 'decimal', 
    precision: 18, 
    scale: 6, 
    nullable: true, 
    name: 'global_factor' 
  })
  globalFactor: number | null;

  @Column({ 
    type: 'integer', 
    name: 'decimal_precision' 
  })
  decimalPrecision: number;

  @Column({ 
    type: 'enum', 
    enum: UomStatus, 
    default: UomStatus.DRAFT 
  })
  status: UomStatus;

  @Column({ type: 'varchar', length: 100, name: 'created_by', nullable: true })
  createdBy: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'varchar', length: 100, name: 'updated_by', nullable: true })
  updatedBy: string;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
