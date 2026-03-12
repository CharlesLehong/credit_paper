import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { SectionChat } from './SectionChat';
import { ChatRole } from './ChatRole';
import { AssessmentSectionVersion } from './AssessmentSectionVersion';

@Entity('section_chat_messages')
export class SectionChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  chat_id!: string;

  @ManyToOne(() => SectionChat, (c) => c.messages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chat_id' })
  chat!: SectionChat;

  @Column('int')
  chat_role_id!: number;

  @ManyToOne(() => ChatRole)
  @JoinColumn({ name: 'chat_role_id' })
  chat_role!: ChatRole;

  @Column('nvarchar', { length: 'MAX' })
  content!: string;

  @Column('uuid', { nullable: true })
  version_id!: string | null;

  @ManyToOne(() => AssessmentSectionVersion, { nullable: true })
  @JoinColumn({ name: 'version_id' })
  version!: AssessmentSectionVersion | null;

  @Column('int', { nullable: true })
  prompt_tokens!: number | null;

  @Column('int', { nullable: true })
  completion_tokens!: number | null;

  @Column('int', { nullable: true })
  total_tokens!: number | null;

  @CreateDateColumn()
  created_at!: Date;
}
