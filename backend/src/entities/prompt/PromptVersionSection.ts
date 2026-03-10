import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from "typeorm";
import { PromptVersion } from "./PromptVersion";

@Entity("prompt_version_sections")
export class PromptVersionSection {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column("uuid")
    prompt_version_id!: string;

    @ManyToOne(() => PromptVersion, (version) => version.sections, { onDelete: "CASCADE" })
    @JoinColumn({ name: "prompt_version_id" })
    prompt_version!: PromptVersion;

    @Column("varchar", { length: 500 })
    title!: string;

    @Column("nvarchar", { length: "MAX", nullable: true })
    content!: string | null;

    @Column("int")
    sort_order!: number;

    @CreateDateColumn()
    created_at!: Date;
}
