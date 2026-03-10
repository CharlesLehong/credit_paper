import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('version_types')
export class VersionType {
  @PrimaryColumn('int')
  id!: number;

  @Column('varchar', { length: 50 })
  name!: string;
}
