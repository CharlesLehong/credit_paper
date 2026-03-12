import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('pipeline_file_types')
export class PipelineFileType {
  @PrimaryColumn('int')
  id!: number;

  @Column('varchar', { length: 100 })
  name!: string;
}
