import { Entity, PrimaryColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { Prompt } from './Prompt';

@Entity('prompt_sets')
export class PromptSet {
  @PrimaryColumn('varchar', { length: 100 })
  slug!: string;

  @Column('varchar', { length: 255 })
  displayName!: string;

  @Column('nvarchar', { length: 'MAX', nullable: true })
  description!: string | null;

  @Column('bit', { default: false })
  isDefault!: boolean;

  @Column('varchar', { length: 100, nullable: true })
  clonedFrom!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany(() => Prompt, (prompt) => prompt.promptSetEntity)
  prompts!: Prompt[];
}
