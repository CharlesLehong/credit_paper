import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { PromptSet } from './PromptSet';

@Entity('prompts')
export class Prompt {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar', { length: 100 })
  prompt_set!: string;

  @Column('varchar', { length: 255 })
  prompt_name!: string;

  @Column('simple-json', { nullable: true })
  metadata!: Record<string, any> | null;

  @Column('simple-json', { nullable: true })
  sections!: Record<string, string> | null;

  @Column('datetime', { nullable: true })
  updated_at!: Date | null;

  @ManyToOne(() => PromptSet, (set) => set.prompts)
  @JoinColumn({ name: 'prompt_set', referencedColumnName: 'slug' })
  prompt_set_entity!: PromptSet;
}
