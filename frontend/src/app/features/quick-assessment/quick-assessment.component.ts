import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { AssessmentSection } from '../../shared/models';
import * as assessmentActions from '../../store/assessment/assessment.actions';
import * as assessmentSelectors from '../../store/assessment/assessment.selectors';
import { UploadViewComponent } from './components/upload-view/upload-view.component';
import { GeneratingViewComponent } from './components/generating-view/generating-view.component';
import { ReviewViewComponent } from './components/review-view/review-view.component';
import { CompleteViewComponent } from './components/complete-view/complete-view.component';

@Component({
  selector: 'app-quick-assessment',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule,
    UploadViewComponent,
    GeneratingViewComponent,
    ReviewViewComponent,
    CompleteViewComponent,
  ],
  templateUrl: './quick-assessment.component.html',
  styleUrl: './quick-assessment.component.scss',
})
export class QuickAssessmentComponent implements OnInit {
  statusId$: Observable<number>;
  assessmentId$: Observable<string | null>;
  sections$: Observable<AssessmentSection[]>;

  constructor(private store: Store, private route: ActivatedRoute) {
    this.statusId$ = this.store.select(assessmentSelectors.selectStatusId);
    this.assessmentId$ = this.store.select(assessmentSelectors.selectAssessmentId);
    this.sections$ = this.store.select(assessmentSelectors.selectSections);
  }

  ngOnInit(): void {
    const id = this.route.snapshot.queryParamMap.get('id');
    if (id) {
      this.store.dispatch(assessmentActions.resumeAssessment({ id }));
    }
  }

  onStart(formData: FormData): void {
    this.store.dispatch(assessmentActions.startAssessment({ formData }));
  }

  onGenerationComplete(id: string): void {
    this.store.dispatch(assessmentActions.loadSections({ id }));
  }

  onFinalize(id: string): void {
    this.store.dispatch(assessmentActions.publishAssessment({ id }));
  }

  onRegenerate(id: string): void {
    this.store.dispatch(assessmentActions.regenerateWithAudit({ id }));
  }

  onReset(): void {
    this.store.dispatch(assessmentActions.reset());
  }
}
