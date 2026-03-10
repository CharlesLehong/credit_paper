import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { ExampleFile } from './ExampleFile';

@Entity('examples')
export class Example {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar', { length: 50, unique: true })
  prefix!: string;

  @Column('varchar', { length: 255 })
  display_name!: string;

  @CreateDateColumn()
  created_at!: Date;

  @OneToMany(() => ExampleFile, (file) => file.example_entity)
  files!: ExampleFile[];
}
