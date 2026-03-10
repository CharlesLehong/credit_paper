import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { PromptSet } from './PromptSet';

@Entity('prompts')
export class Prompt {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { length: 100 })
  promptSet!: string;

  @Column('varchar', { length: 255 })
  promptName!: string;

  @Column('simple-json', { nullable: true })
  metadata!: Record<string, any> | null;

  @Column('simple-json', { nullable: true })
  sections!: Record<string, string> | null;

  @Column('datetime', { nullable: true })
  updatedAt!: Date | null;

  @ManyToOne(() => PromptSet, (set) => set.prompts)
  @JoinColumn({ name: 'promptSet', referencedColumnName: 'slug' })
  promptSetEntity!: PromptSet;
}
