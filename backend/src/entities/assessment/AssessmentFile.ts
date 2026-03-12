import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Assessment } from './Assessment';
import { AssessmentFileType } from './AssessmentFileType';

@Entity('assessment_files')
export class AssessmentFile {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  assessment_id!: string;

  @ManyToOne(() => Assessment, (a) => a.files, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assessment_id' })
  assessment!: Assessment;

  @Column('int')
  file_type_id!: number;

  @ManyToOne(() => AssessmentFileType)
  @JoinColumn({ name: 'file_type_id' })
  file_type!: AssessmentFileType;

  @Column('varchar', { length: 255 })
  filename!: string;

  @Column('varbinary', { length: 'MAX' })
  file_data!: Buffer;

  @Column('int', { default: 0 })
  size_bytes!: number;

  @CreateDateColumn()
  created_at!: Date;
}
