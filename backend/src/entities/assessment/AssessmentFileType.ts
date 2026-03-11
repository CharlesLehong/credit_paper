import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('assessment_file_types')
export class AssessmentFileType {
  @PrimaryColumn('int')
  id!: number;

  @Column('varchar', { length: 100 })
  name!: string;
}
