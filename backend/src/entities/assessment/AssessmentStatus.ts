import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('assessment_statuses')
export class AssessmentStatus {
  @PrimaryColumn('int')
  id!: number;

  @Column('varchar', { length: 50 })
  name!: string;
}
