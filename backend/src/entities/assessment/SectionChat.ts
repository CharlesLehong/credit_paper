import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn } from 'typeorm';
import { AssessmentSection } from './AssessmentSection';
import { SectionChatMessage } from './SectionChatMessage';

@Entity('section_chats')
export class SectionChat {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  section_id!: string;

  @ManyToOne(() => AssessmentSection, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'section_id' })
  section!: AssessmentSection;

  @Column('bit', { default: true })
  is_active!: boolean;

  @OneToMany(() => SectionChatMessage, (m) => m.chat)
  messages!: SectionChatMessage[];

  @CreateDateColumn()
  created_at!: Date;
}
