import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatTooltipModule } from '@angular/material/tooltip';

interface NavItem {
  label: string;
  icon: string;
  route: string;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, MatListModule, MatTooltipModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent {
  @Input() collapsed = false;
  @Output() collapsedChange = new EventEmitter<boolean>();

  navItems: NavItem[] = [
    { label: 'Dashboard', icon: 'grid_view', route: '/dashboard' },
    { label: 'Quick Assessment', icon: 'bolt', route: '/quick-assessment' },
    { label: 'Pipeline', icon: 'conversion_path', route: '/pipeline' },
    { label: 'Pipelines', icon: 'tune', route: '/pipelines' },
    { label: 'Prompt Editor', icon: 'edit_note', route: '/prompt-editor' },
    { label: 'Examples', icon: 'school', route: '/examples' },
    { label: 'Version History', icon: 'history', route: '/version-history' },
    { label: 'Reports', icon: 'description', route: '/reports' },
    { label: 'Settings', icon: 'settings', route: '/settings' },
  ];

  toggle(): void {
    this.collapsed = !this.collapsed;
    this.collapsedChange.emit(this.collapsed);
  }
}
