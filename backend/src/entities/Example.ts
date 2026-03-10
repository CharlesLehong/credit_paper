import { Entity, PrimaryColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { ExampleFile } from './ExampleFile';

@Entity('examples')
export class Example {
  @PrimaryColumn('varchar', { length: 50 })
  prefix!: string;

  @Column('varchar', { length: 255 })
  displayName!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany(() => ExampleFile, (file) => file.exampleEntity)
  files!: ExampleFile[];
}
