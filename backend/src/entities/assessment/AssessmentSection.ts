import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn } from 'typeorm';
import { Assessment } from './Assessment';
import { SectionStatus } from './SectionStatus';
import { AssessmentSectionVersion } from './AssessmentSectionVersion';

@Entity('assessment_sections')
export class AssessmentSection {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  assessment_id!: string;

  @ManyToOne(() => Assessment, (a) => a.sections, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assessment_id' })
  assessment!: Assessment;

  @Column('int')
  sort_order!: number;

  @Column('varchar', { length: 500 })
  title!: string;

  @Column('nvarchar', { length: 'MAX' })
  content!: string;

  @Column('nvarchar', { length: 'MAX' })
  original_content!: string;

  @Column('int', { default: 1 })
  section_status_id!: number;

  @ManyToOne(() => SectionStatus)
  @JoinColumn({ name: 'section_status_id' })
  section_status!: SectionStatus;

  @Column('uuid', { nullable: true })
  active_version_id!: string | null;

  @OneToMany(() => AssessmentSectionVersion, (v) => v.section)
  versions!: AssessmentSectionVersion[];

  @CreateDateColumn()
  created_at!: Date;
}
