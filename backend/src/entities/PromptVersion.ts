import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Unique } from 'typeorm';

@Entity('prompt_versions')
@Unique(['promptSet', 'promptName', 'timestamp'])
export class PromptVersion {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { length: 100 })
  promptSet!: string;

  @Column('varchar', { length: 255 })
  promptName!: string;

  @Column('varchar', { length: 50 })
  timestamp!: string;

  @Column('simple-json', { nullable: true })
  metadata!: Record<string, any> | null;

  @Column('simple-json', { nullable: true })
  sections!: Record<string, string> | null;

  @CreateDateColumn()
  createdAt!: Date;
}
