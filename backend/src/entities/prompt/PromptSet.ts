import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { Prompt } from './Prompt';

@Entity('prompt_sets')
export class PromptSet {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar', { length: 100, unique: true })
  slug!: string;

  @Column('varchar', { length: 255 })
  display_name!: string;

  @Column('nvarchar', { length: 'MAX', nullable: true })
  description!: string | null;

  @Column('bit', { default: false })
  is_default!: boolean;

  @Column('varchar', { length: 100, nullable: true })
  cloned_from!: string | null;

  @CreateDateColumn()
  created_at!: Date;

  @OneToMany(() => Prompt, (prompt) => prompt.prompt_set_entity)
  prompts!: Prompt[];
}
