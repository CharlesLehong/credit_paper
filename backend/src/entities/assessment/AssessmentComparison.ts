import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Assessment } from './Assessment';

@Entity('assessment_comparisons')
export class AssessmentComparison {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  assessment_id!: string;

  @ManyToOne(() => Assessment)
  @JoinColumn({ name: 'assessment_id' })
  assessment!: Assessment;

  @Column('nvarchar', { length: 'MAX' })
  content!: string;

  @Column('varbinary', { length: 'MAX' })
  human_report_data!: Buffer;

  @Column('nvarchar', { length: 255 })
  human_report_filename!: string;

  @Column('int', { nullable: true })
  input_tokens!: number | null;

  @Column('int', { nullable: true })
  output_tokens!: number | null;

  @CreateDateColumn()
  created_at!: Date;
}
