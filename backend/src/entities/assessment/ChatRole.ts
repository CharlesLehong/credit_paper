import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('chat_roles')
export class ChatRole {
  @PrimaryColumn('int')
  id!: number;

  @Column('varchar', { length: 50 })
  name!: string;
}
