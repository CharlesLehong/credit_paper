import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Pipeline } from './Pipeline';
import { PipelineFileType } from './PipelineFileType';

@Entity('pipeline_files')
export class PipelineFile {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  pipeline_id!: string;

  @ManyToOne(() => Pipeline, (pipeline) => pipeline.files, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pipeline_id' })
  pipeline!: Pipeline;

  @Column('int')
  file_type_id!: number;

  @ManyToOne(() => PipelineFileType, { eager: true })
  @JoinColumn({ name: 'file_type_id' })
  file_type!: PipelineFileType;

  @Column('varchar', { length: 255 })
  filename!: string;

  @Column('int', { default: 0 })
  size_bytes!: number;

  @Column('varbinary', { length: 'MAX' })
  file_data!: Buffer;

  @CreateDateColumn()
  created_at!: Date;
}
