import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { AssessmentSection } from './AssessmentSection';
import { VersionType } from './VersionType';

@Entity('assessment_section_versions')
export class AssessmentSectionVersion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  section_id!: string;

  @ManyToOne(() => AssessmentSection, (s) => s.versions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'section_id' })
  section!: AssessmentSection;

  @Column('varchar', { length: 500 })
  title!: string;

  @Column('nvarchar', { length: 'MAX' })
  content!: string;

  @Column('int')
  version_type_id!: number;

  @ManyToOne(() => VersionType)
  @JoinColumn({ name: 'version_type_id' })
  version_type!: VersionType;

  @CreateDateColumn()
  created_at!: Date;
}
