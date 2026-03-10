import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Example } from './Example';

@Entity('example_files')
export class ExampleFile {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { length: 50 })
  prefix!: string;

  @Column('varchar', { length: 255 })
  filename!: string;

  @Column('varchar', { length: 50 })
  fileType!: string;

  @Column('int', { default: 0 })
  sizeBytes!: number;

  @Column('varchar', { length: 500 })
  storagePath!: string;

  @ManyToOne(() => Example, (example) => example.files)
  @JoinColumn({ name: 'prefix', referencedColumnName: 'prefix' })
  exampleEntity!: Example;
}
