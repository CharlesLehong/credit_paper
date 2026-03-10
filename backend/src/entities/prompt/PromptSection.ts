import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Prompt } from './Prompt';

@Entity('prompt_sections')
export class PromptSection {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  prompt_id!: string;

  @ManyToOne(() => Prompt, (prompt) => prompt.sections, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'prompt_id' })
  prompt!: Prompt;

  @Column('varchar', { length: 500 })
  title!: string;

  @Column('nvarchar', { length: 'MAX', nullable: true })
  description!: string | null;

  @Column('nvarchar', { length: 'MAX', nullable: true })
  content!: string | null;

  @Column('int')
  sort_order!: number;

  @Column('varchar', { length: 255, default: 'lehongcharles@gmail.com' })
  created_by!: string;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}
