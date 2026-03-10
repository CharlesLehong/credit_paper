import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('reports')
export class Report {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { length: 255, unique: true })
  filename!: string;

  @Column('varchar', { length: 255, nullable: true })
  companyName!: string | null;

  @Column('varchar', { length: 500 })
  storagePath!: string;

  @Column('int', { default: 0 })
  sizeBytes!: number;

  @Column('varchar', { length: 50, default: 'assessment' })
  reportType!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
