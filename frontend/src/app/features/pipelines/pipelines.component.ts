import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService } from '../../services/api.service';
import { Pipeline, PromptSet } from '../../shared/models';
import { DateFormatPipe } from '../../shared/pipes/date-format.pipe';

@Component({
  selector: 'app-pipelines',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatCheckboxModule,
    MatTooltipModule, DateFormatPipe,
  ],
  templateUrl: './pipelines.component.html',
  styleUrl: './pipelines.component.scss',
})
export class PipelinesComponent implements OnInit {
  pipelines: Pipeline[] = [];
  promptSets: PromptSet[] = [];
  showForm = false;
  editingId: string | null = null;

  form = {
    name: '',
    model: 'gemini-2.5-flash',
    audit: false,
    compare: false,
    promptSetId: '' as string | null,
    isDefault: false,
  };

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.load();
    this.api.listPromptSets().subscribe(s => this.promptSets = s);
  }

  load(): void {
    this.api.listPipelines().subscribe(p => this.pipelines = p);
  }

  openCreate(): void {
    this.editingId = null;
    this.form = { name: '', model: 'gemini-2.5-flash', audit: false, compare: false, promptSetId: '', isDefault: false };
    this.showForm = true;
  }

  openEdit(p: Pipeline): void {
    this.editingId = p.id;
    this.form = {
      name: p.name,
      model: p.model,
      audit: p.audit,
      compare: p.compare,
      promptSetId: p.promptSetId || '',
      isDefault: p.isDefault,
    };
    this.showForm = true;
  }

  save(): void {
    if (!this.form.name || !this.form.model) return;

    const data = {
      name: this.form.name,
      model: this.form.model,
      audit: this.form.audit,
      compare: this.form.compare,
      promptSetId: this.form.promptSetId || null,
      isDefault: this.form.isDefault,
    };

    const req$ = this.editingId
      ? this.api.updatePipeline(this.editingId, data)
      : this.api.createPipeline(data);

    req$.subscribe(() => {
      this.showForm = false;
      this.load();
    });
  }

  cancel(): void {
    this.showForm = false;
  }

  setDefault(id: string): void {
    this.api.setDefaultPipeline(id).subscribe(() => this.load());
  }

  deletePipeline(id: string): void {
    this.api.deletePipeline(id).subscribe(() => this.load());
  }
}
