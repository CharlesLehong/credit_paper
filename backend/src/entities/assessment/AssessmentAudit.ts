import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Assessment } from './Assessment';

@Entity('assessment_audits')
export class AssessmentAudit {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  assessment_id!: string;

  @ManyToOne(() => Assessment)
  @JoinColumn({ name: 'assessment_id' })
  assessment!: Assessment;

  @Column('nvarchar', { length: 'MAX' })
  content!: string;

  @Column('int', { nullable: true })
  input_tokens!: number | null;

  @Column('int', { nullable: true })
  output_tokens!: number | null;

  @CreateDateColumn()
  created_at!: Date;
}
