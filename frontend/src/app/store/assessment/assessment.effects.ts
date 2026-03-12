import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { map, switchMap, catchError, withLatestFrom } from 'rxjs/operators';
import { ApiService } from '../../services/api.service';
import * as actions from './assessment.actions';

@Injectable()
export class AssessmentEffects {
  private actions$ = inject(Actions);
  private api = inject(ApiService);

  startAssessment$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.startAssessment),
      switchMap(({ formData }) =>
        this.api.startAssessment(formData).pipe(
          map(({ id }) => actions.startAssessmentSuccess({ id })),
          catchError(err => of(actions.setError({ error: err.message || 'Failed to start assessment' })))
        )
      )
    )
  );

  resumeAssessment$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.resumeAssessment),
      switchMap(({ id }) =>
        this.api.getAssessmentStatus(id).pipe(
          switchMap(status =>
            this.api.getAssessmentSections(id).pipe(
              map(({ sections }) => actions.resumeAssessmentSuccess({
                id,
                statusId: status.statusId,
                sections,
              })),
            )
          ),
          catchError(err => of(actions.setError({ error: err.message || 'Failed to resume assessment' })))
        )
      )
    )
  );

  loadSections$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.loadSections),
      switchMap(({ id }) =>
        this.api.getAssessmentSections(id).pipe(
          map(({ sections }) => actions.loadSectionsSuccess({ sections })),
          catchError(err => of(actions.setError({ error: err.message || 'Failed to load sections' })))
        )
      )
    )
  );

  publishAssessment$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.publishAssessment),
      switchMap(({ id }) =>
        this.api.publishAssessment(id).pipe(
          map(() => actions.publishSuccess()),
          catchError(err => of(actions.setError({ error: err.message || 'Failed to publish' })))
        )
      )
    )
  );

  regenerateWithAudit$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.regenerateWithAudit),
      switchMap(({ id }) =>
        this.api.regenerateWithAudit(id).pipe(
          map(() => actions.regenerateWithAuditSuccess()),
          catchError(err => of(actions.setError({ error: err.message || 'Failed to regenerate' })))
        )
      )
    )
  );
}
