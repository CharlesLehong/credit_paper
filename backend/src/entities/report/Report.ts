import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('reports')
export class Report {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar', { length: 255, unique: true })
  filename!: string;

  @Column('varchar', { length: 255, nullable: true })
  company_name!: string | null;

  @Column('varchar', { length: 500 })
  storage_path!: string;

  @Column('int', { default: 0 })
  size_bytes!: number;

  @Column('varchar', { length: 50, default: 'assessment' })
  report_type!: string;

  @CreateDateColumn()
  created_at!: Date;
}
