import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-complete-view',
  standalone: true,
  imports: [CommonModule, RouterModule, MatCardModule, MatButtonModule, MatIconModule],
  templateUrl: './complete-view.component.html',
  styleUrl: './complete-view.component.scss',
})
export class CompleteViewComponent {
  @Input() assessmentId = '';
  @Output() reset = new EventEmitter<void>();
}
