import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn } from 'typeorm';
import { AssessmentStatus } from './AssessmentStatus';
import { AssessmentSection } from './AssessmentSection';
import { AssessmentFile } from './AssessmentFile';

@Entity('assessments')
export class Assessment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('int', { default: 1 })
  status_id!: number;

  @ManyToOne(() => AssessmentStatus)
  @JoinColumn({ name: 'status_id' })
  status!: AssessmentStatus;

  @Column('varchar', { length: 100, nullable: true })
  model_choice!: string | null;

  @Column('varchar', { length: 255, nullable: true })
  report_name!: string | null;

  @Column('varchar', { length: 100, nullable: true })
  prompt_set!: string | null;

  @OneToMany(() => AssessmentFile, (f) => f.assessment)
  files!: AssessmentFile[];

  @Column('varchar', { length: 255, default: 'lehongcharles@gmail.com' })
  created_by!: string;

  @Column('int', { nullable: true })
  generation_time_ms!: number | null;

  @Column('int', { nullable: true })
  prompt_tokens!: number | null;

  @Column('int', { nullable: true })
  completion_tokens!: number | null;

  @Column('int', { nullable: true })
  total_tokens!: number | null;

  @OneToMany(() => AssessmentSection, (s) => s.assessment)
  sections!: AssessmentSection[];

  @CreateDateColumn()
  created_at!: Date;

  @Column('datetime', { nullable: true })
  generated_at!: Date | null;

  @Column('uuid', { nullable: true })
  pipeline_id!: string | null;

  @Column('datetime', { nullable: true })
  finalized_at!: Date | null;
}
