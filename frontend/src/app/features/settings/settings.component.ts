import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ApiService } from '../../services/api.service';
import { KeysConfig, ModelsConfig } from '../../shared/models';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatCardModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatButtonModule, MatIconModule,
  ],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent implements OnInit {
  keys: KeysConfig | null = null;
  models: ModelsConfig | null = null;
  directories: Record<string, unknown> | null = null;

  apiKeyForm = {
    google_api_key: '',
    llamaparse_api_key: '',
    firecrawl_api_key: '',
  };

  saving = false;
  saveMessage = '';

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.getKeys().subscribe(k => this.keys = k);
    this.api.getModels().subscribe(m => this.models = m);
    this.api.getDirectories().subscribe(d => this.directories = d);
  }

  saveKeys(): void {
    this.saving = true;
    const updates: Record<string, string> = {};
    if (this.apiKeyForm.google_api_key) updates['google_api_key'] = this.apiKeyForm.google_api_key;
    if (this.apiKeyForm.llamaparse_api_key) updates['llamaparse_api_key'] = this.apiKeyForm.llamaparse_api_key;
    if (this.apiKeyForm.firecrawl_api_key) updates['firecrawl_api_key'] = this.apiKeyForm.firecrawl_api_key;

    this.api.updateKeys(updates).subscribe({
      next: () => {
        this.saveMessage = 'Keys updated successfully';
        this.saving = false;
        this.apiKeyForm = { google_api_key: '', llamaparse_api_key: '', firecrawl_api_key: '' };
        this.api.getKeys().subscribe(k => this.keys = k);
      },
      error: () => {
        this.saveMessage = 'Failed to update keys';
        this.saving = false;
      },
    });
  }
}
