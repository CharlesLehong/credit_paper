import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { Store } from '@ngrx/store';
import { Observable, Subscription } from 'rxjs';
import { PromptSet, Prompt, PromptSection } from '../../shared/models';
import * as promptActions from '../../store/prompt/prompt.actions';
import * as promptSelectors from '../../store/prompt/prompt.selectors';

@Component({
  selector: 'app-prompt-editor',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatButtonModule, MatIconModule,
    MatSelectModule, MatFormFieldModule, MatInputModule, MatListModule,
  ],
  templateUrl: './prompt-editor.component.html',
  styleUrl: './prompt-editor.component.scss',
})
export class PromptEditorComponent implements OnInit, OnDestroy {
  promptSets$: Observable<PromptSet[]>;
  prompts$: Observable<Prompt[]>;
  editedSections$: Observable<PromptSection[]>;

  activeSetId = '';
  selectedPromptName = '';
  selectedSectionId = '';
  private subs: Subscription[] = [];

  constructor(private store: Store) {
    this.promptSets$ = this.store.select(promptSelectors.selectPromptSets);
    this.prompts$ = this.store.select(promptSelectors.selectPrompts);
    this.editedSections$ = this.store.select(promptSelectors.selectEditedSections);
  }

  ngOnInit(): void {
    this.store.dispatch(promptActions.loadPromptSets());
    this.subs.push(
      this.store.select(promptSelectors.selectActiveSet).subscribe(v => this.activeSetId = v || ''),
      this.store.select(promptSelectors.selectSelectedPromptName).subscribe(v => this.selectedPromptName = v || ''),
      this.store.select(promptSelectors.selectSelectedSectionId).subscribe(v => this.selectedSectionId = v || ''),
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  selectSet(id: string): void {
    this.store.dispatch(promptActions.selectSet({ id }));
    this.store.dispatch(promptActions.loadPrompts({ promptSetId: id }));
  }

  selectPrompt(promptSetId: string, promptName: string): void {
    this.store.dispatch(promptActions.selectPrompt({ promptName }));
    this.store.dispatch(promptActions.loadPromptData({ promptSetId, promptName }));
  }

  selectSection(sectionId: string): void {
    this.store.dispatch(promptActions.selectSection({ sectionId }));
  }

  updateSection(sectionId: string, content: string): void {
    this.store.dispatch(promptActions.updateSection({ sectionId, content }));
  }

  save(promptSetId: string, promptName: string, sections: PromptSection[]): void {
    this.store.dispatch(promptActions.savePrompt({
      promptSetId,
      promptName,
      sections: sections.map(s => ({
        title: s.title,
        description: s.description,
        content: s.content || '',
        sort_order: s.sortOrder,
      })),
    }));
  }

  getSelectedSection(sections: PromptSection[]): PromptSection | undefined {
    return sections.find(s => s.id === this.selectedSectionId);
  }
}
