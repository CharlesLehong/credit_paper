import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn } from 'typeorm';
import { PromptSet } from '../prompt/PromptSet';
import { PipelineFile } from './PipelineFile';

@Entity('pipelines')
export class Pipeline {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar', { length: 255 })
  name!: string;

  @Column('bit', { default: false })
  audit!: boolean;

  @Column('bit', { default: false })
  compare!: boolean;

  @Column('varchar', { length: 100 })
  model!: string;

  @Column('uuid', { nullable: true })
  prompt_set_id!: string | null;

  @ManyToOne(() => PromptSet, { nullable: true })
  @JoinColumn({ name: 'prompt_set_id' })
  prompt_set!: PromptSet | null;

  @Column('bit', { default: false })
  is_default!: boolean;

  @Column('varchar', { length: 255, default: 'lehongcharles@gmail.com' })
  created_by!: string;

  @CreateDateColumn()
  created_at!: Date;

  @OneToMany(() => PipelineFile, f => f.pipeline)
  files!: PipelineFile[];
}
