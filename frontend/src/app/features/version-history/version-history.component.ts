import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { ApiService } from '../../services/api.service';
import { PromptSet, Prompt, PromptVersion } from '../../shared/models';
import { DateFormatPipe } from '../../shared/pipes/date-format.pipe';

@Component({
  selector: 'app-version-history',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatButtonModule, MatIconModule,
    MatSelectModule, MatFormFieldModule, DateFormatPipe,
  ],
  templateUrl: './version-history.component.html',
  styleUrl: './version-history.component.scss',
})
export class VersionHistoryComponent implements OnInit {
  promptSets: PromptSet[] = [];
  prompts: Prompt[] = [];
  versions: PromptVersion[] = [];

  selectedSet = '';
  selectedPrompt = '';
  selectedVersion: PromptVersion | null = null;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.listPromptSets().subscribe(s => this.promptSets = s);
  }

  onSetChange(): void {
    if (this.selectedSet) {
      this.api.listPrompts(this.selectedSet).subscribe(p => this.prompts = p);
      this.versions = [];
      this.selectedPrompt = '';
    }
  }

  onPromptChange(): void {
    if (this.selectedSet && this.selectedPrompt) {
      this.api.listPromptVersions(this.selectedSet, this.selectedPrompt).subscribe(v => this.versions = v);
    }
  }

  viewVersion(version: PromptVersion): void {
    this.selectedVersion = version;
  }

  revertVersion(id: number): void {
    this.api.revertPromptVersion(id).subscribe(() => {
      this.onPromptChange();
      this.selectedVersion = null;
    });
  }

  getSectionKeys(sections: Record<string, string> | null): string[] {
    return sections ? Object.keys(sections) : [];
  }
}
