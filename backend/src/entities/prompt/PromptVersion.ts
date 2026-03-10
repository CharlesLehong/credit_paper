import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, OneToMany, JoinColumn, Unique } from "typeorm";
import { Prompt } from "./Prompt";
import { PromptVersionSection } from "./PromptVersionSection";

@Entity("prompt_versions")
@Unique(["prompt_id", "timestamp"])
export class PromptVersion {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column("uuid")
    prompt_id!: string;

    @ManyToOne(() => Prompt, { onDelete: "CASCADE" })
    @JoinColumn({ name: "prompt_id" })
    prompt!: Prompt;

    @Column("varchar", { length: 50 })
    timestamp!: string;

    @Column("varchar", { length: 255, default: "lehongcharles@gmail.com" })
    created_by!: string;

    @CreateDateColumn()
    created_at!: Date;

    @OneToMany(() => PromptVersionSection, (section) => section.prompt_version)
    sections!: PromptVersionSection[];
}
