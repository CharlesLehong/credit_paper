import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Unique } from 'typeorm';

@Entity('prompt_versions')
@Unique(['prompt_set', 'prompt_name', 'timestamp'])
export class PromptVersion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar', { length: 100 })
  prompt_set!: string;

  @Column('varchar', { length: 255 })
  prompt_name!: string;

  @Column('varchar', { length: 50 })
  timestamp!: string;

  @Column('simple-json', { nullable: true })
  metadata!: Record<string, any> | null;

  @Column('simple-json', { nullable: true })
  sections!: Record<string, string> | null;

  @CreateDateColumn()
  created_at!: Date;
}
