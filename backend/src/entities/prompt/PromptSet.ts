import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, OneToMany } from 'typeorm';
import { Prompt } from './Prompt';

@Entity('prompt_sets')
export class PromptSet {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar', { length: 255 })
  name!: string;

  @Column('nvarchar', { length: 'MAX', nullable: true })
  description!: string | null;

  @Column('bit', { default: false })
  is_default!: boolean;

  @Column('uuid', { nullable: true })
  cloned_from!: string | null;

  @Column('varchar', { length: 255, default: 'lehongcharles@gmail.com' })
  created_by!: string;

  @CreateDateColumn()
  created_at!: Date;

  @OneToMany(() => Prompt, (prompt) => prompt.prompt_set_entity)
  prompts!: Prompt[];
}
