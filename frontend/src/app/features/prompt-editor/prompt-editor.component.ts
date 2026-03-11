import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Store } from '@ngrx/store';
import { Observable, Subscription } from 'rxjs';
import { PromptSet, Prompt, PromptSection } from '../../shared/models';
import * as promptActions from '../../store/prompt/prompt.actions';
import * as promptSelectors from '../../store/prompt/prompt.selectors';

@Component({
  selector: 'app-prompt-editor',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatButtonModule, MatIconModule, MatTooltipModule,
  ],
  templateUrl: './prompt-editor.component.html',
  styleUrl: './prompt-editor.component.scss',
})
export class PromptEditorComponent implements OnInit, OnDestroy {
  promptSets$: Observable<PromptSet[]>;
  prompts$: Observable<Prompt[]>;
  error$: Observable<string | null>;

  activeSetId = '';
  selectedPromptName = '';
  selectedSectionId = '';
  currentSections: PromptSection[] = [];

  showNewSetInput = false;
  newSetName = '';
  showCloneInput = false;
  cloneName = '';
  showNewPromptInput = false;
  newPromptName = '';
  showAddSection = false;
  newSectionTitle = '';

  private subs: Subscription[] = [];

  constructor(private store: Store) {
    this.promptSets$ = this.store.select(promptSelectors.selectPromptSets);
    this.prompts$ = this.store.select(promptSelectors.selectPrompts);
    this.error$ = this.store.select(promptSelectors.selectPromptError);
  }

  ngOnInit(): void {
    this.store.dispatch(promptActions.loadPromptSets());
    this.subs.push(
      this.store.select(promptSelectors.selectActiveSet).subscribe(v => this.activeSetId = v || ''),
      this.store.select(promptSelectors.selectSelectedPromptName).subscribe(v => this.selectedPromptName = v || ''),
      this.store.select(promptSelectors.selectSelectedSectionId).subscribe(v => this.selectedSectionId = v || ''),
      this.store.select(promptSelectors.selectEditedSections).subscribe(v => this.currentSections = v),
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  // ── Prompt Set Actions ──

  selectSet(id: string): void {
    this.store.dispatch(promptActions.selectSet({ id }));
    this.store.dispatch(promptActions.loadPrompts({ promptSetId: id }));
  }

  createSet(): void {
    if (!this.newSetName.trim()) return;
    this.store.dispatch(promptActions.createPromptSet({ name: this.newSetName.trim() }));
    this.newSetName = '';
    this.showNewSetInput = false;
  }

  cloneSet(id: string): void {
    if (!this.cloneName.trim()) return;
    this.store.dispatch(promptActions.clonePromptSet({ id, name: this.cloneName.trim() }));
    this.cloneName = '';
    this.showCloneInput = false;
  }

  // ── Prompt Actions ──

  createPrompt(): void {
    if (!this.newPromptName.trim() || !this.activeSetId) return;
    this.store.dispatch(promptActions.savePrompt({
      promptSetId: this.activeSetId,
      promptName: this.newPromptName.trim(),
      sections: [],
    }));
    this.newPromptName = '';
    this.showNewPromptInput = false;
  }

  selectPrompt(promptSetId: string, promptName: string): void {
    this.store.dispatch(promptActions.selectPrompt({ promptName }));
    this.store.dispatch(promptActions.loadPromptData({ promptSetId, promptName }));
  }

  deletePrompt(promptSetId: string, promptName: string): void {
    this.store.dispatch(promptActions.deletePrompt({ promptSetId, promptName }));
  }

  // ── Section Actions ──

  selectSection(sectionId: string): void {
    this.store.dispatch(promptActions.selectSection({ sectionId }));
  }

  addSection(): void {
    if (!this.newSectionTitle.trim()) return;
    this.store.dispatch(promptActions.addSection({ title: this.newSectionTitle.trim() }));
    this.newSectionTitle = '';
    this.showAddSection = false;
  }

  removeSection(sectionId: string): void {
    this.store.dispatch(promptActions.removeSection({ sectionId }));
  }

  updateSection(sectionId: string, content: string): void {
    this.store.dispatch(promptActions.updateSection({ sectionId, content }));
  }

  updateSectionTitle(sectionId: string, title: string): void {
    this.store.dispatch(promptActions.updateSectionTitle({ sectionId, title }));
  }

  updateSectionDescription(sectionId: string, description: string): void {
    this.store.dispatch(promptActions.updateSectionDescription({ sectionId, description }));
  }

  save(promptSetId: string, promptName: string, sections: PromptSection[]): void {
    this.store.dispatch(promptActions.savePrompt({
      promptSetId,
      promptName,
      sections: sections.map(s => ({
        title: s.title,
        description: s.description,
        content: s.content || '',
        sortOrder: s.sortOrder,
      })),
    }));
  }

  getSelectedSection(sections: PromptSection[]): PromptSection | undefined {
    return sections.find(s => s.id === this.selectedSectionId);
  }

  dismissError(): void {
    this.store.dispatch(promptActions.setError({ error: null }));
  }
}
