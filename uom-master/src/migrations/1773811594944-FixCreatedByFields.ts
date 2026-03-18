import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class FixCreatedByFields1773811594944 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Change created_by column from uuid to varchar
        await queryRunner.changeColumn(
            'master_uom',
            'created_by',
            new TableColumn({
                name: 'created_by',
                type: 'varchar',
                length: '100',
                isNullable: true,
            })
        );

        // Change updated_by column from uuid to varchar
        await queryRunner.changeColumn(
            'master_uom',
            'updated_by',
            new TableColumn({
                name: 'updated_by',
                type: 'varchar',
                length: '100',
                isNullable: true,
            })
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert created_by column back to uuid
        await queryRunner.changeColumn(
            'master_uom',
            'created_by',
            new TableColumn({
                name: 'created_by',
                type: 'uuid',
                isNullable: true,
            })
        );

        // Revert updated_by column back to uuid
        await queryRunner.changeColumn(
            'master_uom',
            'updated_by',
            new TableColumn({
                name: 'updated_by',
                type: 'uuid',
                isNullable: true,
            })
        );
    }

}
