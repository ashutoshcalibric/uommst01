import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { MasterUom } from '../entities/master-uom.entity';

export const databaseConfig: TypeOrmModuleOptions = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_NAME || 'uom_db',
  entities: [MasterUom],
  migrations: ['dist/migrations/*.js'],
  synchronize: true,
  logging: process.env.NODE_ENV === 'development',
};
