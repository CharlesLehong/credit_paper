import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from "typeorm";
import { Assessment } from "./Assessment";
import { LogEventType } from "./LogEventType";

@Entity("assessment_logs")
export class AssessmentLog {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column("uuid")
    assessment_id!: string;

    @ManyToOne(() => Assessment, { onDelete: "CASCADE" })
    @JoinColumn({ name: "assessment_id" })
    assessment!: Assessment;

    @Column("int")
    event_type_id!: number;

    @ManyToOne(() => LogEventType)
    @JoinColumn({ name: "event_type_id" })
    event_type!: LogEventType;

    @Column("nvarchar", { length: "MAX", nullable: true })
    data!: string | null;

    @Column("int")
    sort_order!: number;

    @CreateDateColumn()
    created_at!: Date;
}
