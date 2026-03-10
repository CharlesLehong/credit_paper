import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('section_statuses')
export class SectionStatus {
  @PrimaryColumn('int')
  id!: number;

  @Column('varchar', { length: 50 })
  name!: string;
}
