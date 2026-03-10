import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('assessments')
export class Assessment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar', { length: 50, default: 'idle' })
  phase!: string;

  @Column('varchar', { length: 100, nullable: true })
  model_choice!: string | null;

  @Column('nvarchar', { length: 'MAX', nullable: true })
  head_html!: string | null;

  @Column('simple-json', { nullable: true })
  sections!: any[] | null;

  @Column('simple-json', { nullable: true })
  pending_ai_proposals!: Record<string, any> | null;

  @Column('simple-json', { nullable: true })
  chat_histories!: Record<string, any[]> | null;

  @Column('varchar', { length: 255, nullable: true })
  report_filename!: string | null;

  @Column('varchar', { length: 255, nullable: true })
  report_name!: string | null;

  @Column('varchar', { length: 255, nullable: true })
  company_name!: string | null;

  @Column('varchar', { length: 100, nullable: true })
  prompt_set!: string | null;

  @Column('simple-json', { nullable: true })
  input_files!: string[] | null;

  @Column('simple-json', { nullable: true })
  changes!: Record<string, any> | null;

  @CreateDateColumn()
  created_at!: Date;

  @Column('datetime', { nullable: true })
  generated_at!: Date | null;

  @Column('datetime', { nullable: true })
  finalized_at!: Date | null;
}
