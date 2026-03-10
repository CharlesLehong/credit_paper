import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Example } from './Example';

@Entity('example_files')
export class ExampleFile {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar', { length: 50 })
  prefix!: string;

  @Column('varchar', { length: 255 })
  filename!: string;

  @Column('varchar', { length: 50 })
  file_type!: string;

  @Column('int', { default: 0 })
  size_bytes!: number;

  @Column('varchar', { length: 500 })
  storage_path!: string;

  @ManyToOne(() => Example, (example) => example.files)
  @JoinColumn({ name: 'prefix', referencedColumnName: 'prefix' })
  example_entity!: Example;
}
