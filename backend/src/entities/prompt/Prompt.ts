import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, JoinColumn, CreateDateColumn } from "typeorm";
import { PromptSet } from "./PromptSet";
import { PromptSection } from "./PromptSection";

@Entity("prompts")
export class Prompt {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column("uuid")
    prompt_set_id!: string;

    @ManyToOne(() => PromptSet, (set) => set.prompts, { onDelete: "CASCADE" })
    @JoinColumn({ name: "prompt_set_id" })
    prompt_set!: PromptSet;

    @Column("varchar", { length: 255 })
    prompt_name!: string;

    @Column("varchar", { length: 255, default: "lehongcharles@gmail.com" })
    created_by!: string;

    @CreateDateColumn()
    created_at!: Date;

    @Column("datetime", { nullable: true })
    updated_at!: Date | null;

    @OneToMany(() => PromptSection, (section) => section.prompt)
    sections!: PromptSection[];
}
