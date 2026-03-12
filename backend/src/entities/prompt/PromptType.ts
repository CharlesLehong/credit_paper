import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('prompt_types')
export class PromptType {
  @PrimaryColumn('int')
  id!: number;

  @Column('varchar', { length: 50 })
  name!: string;
}
