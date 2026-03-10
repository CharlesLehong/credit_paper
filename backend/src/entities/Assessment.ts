import { Entity, PrimaryColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('assessments')
export class Assessment {
  @PrimaryColumn('varchar', { length: 36 })
  id!: string;

  @Column('varchar', { length: 50, default: 'idle' })
  phase!: string;

  @Column('varchar', { length: 100, nullable: true })
  modelChoice!: string | null;

  @Column('nvarchar', { length: 'MAX', nullable: true })
  headHtml!: string | null;

  @Column('simple-json', { nullable: true })
  sections!: any[] | null;

  @Column('simple-json', { nullable: true })
  pendingAiProposals!: Record<string, any> | null;

  @Column('simple-json', { nullable: true })
  chatHistories!: Record<string, any[]> | null;

  @Column('varchar', { length: 255, nullable: true })
  reportFilename!: string | null;

  @Column('varchar', { length: 255, nullable: true })
  reportName!: string | null;

  @Column('varchar', { length: 255, nullable: true })
  companyName!: string | null;

  @Column('varchar', { length: 100, nullable: true })
  promptSet!: string | null;

  @Column('simple-json', { nullable: true })
  inputFiles!: string[] | null;

  @Column('simple-json', { nullable: true })
  changes!: Record<string, any> | null;

  @CreateDateColumn()
  createdAt!: Date;

  @Column('datetime', { nullable: true })
  generatedAt!: Date | null;

  @Column('datetime', { nullable: true })
  finalizedAt!: Date | null;
}
