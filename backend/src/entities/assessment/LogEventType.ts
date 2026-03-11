import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("log_event_types")
export class LogEventType {
    @PrimaryColumn("int")
    id!: number;

    @Column("varchar", { length: 50 })
    name!: string;
}
