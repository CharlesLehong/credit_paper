import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { map, switchMap, catchError, tap } from 'rxjs/operators';
import { ApiService } from '../../services/api.service';
import * as actions from './assessment.actions';

@Injectable()
export class AssessmentEffects {
  constructor(
    private actions$: Actions,
    private api: ApiService,
  ) {}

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

  loadSections$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.loadSections),
      switchMap(({ id }) =>
        this.api.getAssessmentSections(id).pipe(
          map(({ headHtml, sections }) => actions.loadSectionsSuccess({ headHtml, sections })),
          catchError(err => of(actions.setError({ error: err.message || 'Failed to load sections' })))
        )
      )
    )
  );

  finalizeAssessment$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.finalizeAssessment),
      switchMap(({ id }) =>
        this.api.finalizeAssessment(id).pipe(
          map(({ filename }) => actions.finalizeSuccess({ filename })),
          catchError(err => of(actions.setError({ error: err.message || 'Failed to finalize' })))
        )
      )
    )
  );
}
