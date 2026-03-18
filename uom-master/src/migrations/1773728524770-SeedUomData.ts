import { MigrationInterface, QueryRunner } from "typeorm";

export class SeedUomData1773728524770 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        const seedData = [
            // COUNT Class (Locked)
            { uom_code: 'EA', uom_name: 'Each', uom_class: 'COUNT', global_factor: 1.0, is_base_standard: true, decimal_precision: 0 },
            { uom_code: 'PR', uom_name: 'Pair', uom_class: 'COUNT', global_factor: 2.0, is_base_standard: false, decimal_precision: 0 },
            { uom_code: 'DZ', uom_name: 'Dozen', uom_class: 'COUNT', global_factor: 12.0, is_base_standard: false, decimal_precision: 0 },
            
            // WEIGHT Class (Locked)
            { uom_code: 'KGM', uom_name: 'Kilogram', uom_class: 'WEIGHT', global_factor: 1.0, is_base_standard: true, decimal_precision: 3 },
            { uom_code: 'GRM', uom_name: 'Gram', uom_class: 'WEIGHT', global_factor: 0.001, is_base_standard: false, decimal_precision: 3 },
            { uom_code: 'MGM', uom_name: 'Milligram', uom_class: 'WEIGHT', global_factor: 0.000001, is_base_standard: false, decimal_precision: 3 },
            { uom_code: 'QTL', uom_name: 'Quintal', uom_class: 'WEIGHT', global_factor: 100.0, is_base_standard: false, decimal_precision: 2 },
            { uom_code: 'TNE', uom_name: 'Tonne', uom_class: 'WEIGHT', global_factor: 1000.0, is_base_standard: false, decimal_precision: 3 },
            { uom_code: 'LBR', uom_name: 'Pound', uom_class: 'WEIGHT', global_factor: 0.453592, is_base_standard: false, decimal_precision: 3 },
            { uom_code: 'OZA', uom_name: 'Ounce', uom_class: 'WEIGHT', global_factor: 0.0283495, is_base_standard: false, decimal_precision: 3 },
            
            // VOLUME Class (Locked)
            { uom_code: 'LTR', uom_name: 'Litre', uom_class: 'VOLUME', global_factor: 1.0, is_base_standard: true, decimal_precision: 3 },
            { uom_code: 'MLT', uom_name: 'Millilitre', uom_class: 'VOLUME', global_factor: 0.001, is_base_standard: false, decimal_precision: 3 },
            { uom_code: 'KLT', uom_name: 'Kilolitre', uom_class: 'VOLUME', global_factor: 1000.0, is_base_standard: false, decimal_precision: 3 },
            { uom_code: 'GLI', uom_name: 'Gallon (US)', uom_class: 'VOLUME', global_factor: 3.78541, is_base_standard: false, decimal_precision: 3 },
            { uom_code: 'FLO', uom_name: 'Fluid Ounce', uom_class: 'VOLUME', global_factor: 0.0295735, is_base_standard: false, decimal_precision: 3 },
            
            // LENGTH Class (Locked)
            { uom_code: 'MTR', uom_name: 'Metre', uom_class: 'LENGTH', global_factor: 1.0, is_base_standard: true, decimal_precision: 2 },
            { uom_code: 'CMT', uom_name: 'Centimetre', uom_class: 'LENGTH', global_factor: 0.01, is_base_standard: false, decimal_precision: 2 },
            { uom_code: 'MMT', uom_name: 'Millimetre', uom_class: 'LENGTH', global_factor: 0.001, is_base_standard: false, decimal_precision: 2 },
            { uom_code: 'KMT', uom_name: 'Kilometre', uom_class: 'LENGTH', global_factor: 1000.0, is_base_standard: false, decimal_precision: 2 },
            { uom_code: 'INH', uom_name: 'Inch', uom_class: 'LENGTH', global_factor: 0.0254, is_base_standard: false, decimal_precision: 2 },
            { uom_code: 'FOT', uom_name: 'Foot', uom_class: 'LENGTH', global_factor: 0.3048, is_base_standard: false, decimal_precision: 2 },
            
            // PACKAGING Class (Extensible)
            { uom_code: 'CS', uom_name: 'Case', uom_class: 'PACKAGING', global_factor: null, is_base_standard: false, decimal_precision: 0 },
            { uom_code: 'CTN', uom_name: 'Carton', uom_class: 'PACKAGING', global_factor: null, is_base_standard: false, decimal_precision: 0 },
            { uom_code: 'BX', uom_name: 'Box', uom_class: 'PACKAGING', global_factor: null, is_base_standard: false, decimal_precision: 0 },
            { uom_code: 'INP', uom_name: 'Inner Pack', uom_class: 'PACKAGING', global_factor: null, is_base_standard: false, decimal_precision: 0 },
            { uom_code: 'PF', uom_name: 'Pallet Full', uom_class: 'PACKAGING', global_factor: null, is_base_standard: false, decimal_precision: 0 },
            { uom_code: 'SET', uom_name: 'Set', uom_class: 'PACKAGING', global_factor: null, is_base_standard: false, decimal_precision: 0 },
        ];

        for (const uom of seedData) {
            // Check if UOM already exists (idempotent migration)
            const existingUom = await queryRunner.query(
                `SELECT id FROM master_uom WHERE uom_code = $1`,
                [uom.uom_code]
            );
            
            if (existingUom.length === 0) {
                await queryRunner.query(`
                    INSERT INTO master_uom (
                        uom_code, uom_name, uom_class, is_base_standard, 
                        global_factor, decimal_precision, status, 
                        created_by, updated_by, created_at, updated_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, 'DRAFT', 'SYSTEM', 'SYSTEM', NOW(), NOW())
                `, [
                    uom.uom_code,
                    uom.uom_name,
                    uom.uom_class,
                    uom.is_base_standard,
                    uom.global_factor,
                    uom.decimal_precision
                ]);
            }
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            DELETE FROM master_uom 
            WHERE created_by = 'SYSTEM' AND uom_code IN (
                'EA', 'PR', 'DZ', 'KGM', 'GRM', 'MGM', 'QTL', 'TNE', 'LBR', 'OZA',
                'LTR', 'MLT', 'KLT', 'GLI', 'FLO', 'MTR', 'CMT', 'MMT', 'KMT', 'INH', 'FOT',
                'CS', 'CTN', 'BX', 'INP', 'PF', 'SET'
            )
        `);
    }
}
