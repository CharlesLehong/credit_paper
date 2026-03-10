import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import { ApiService } from '../../services/api.service';
import * as actions from './prompt.actions';

@Injectable()
export class PromptEffects {
  private actions$ = inject(Actions);
  private api = inject(ApiService);

  loadPromptSets$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.loadPromptSets),
      switchMap(() =>
        this.api.listPromptSets().pipe(
          map(sets => actions.loadPromptSetsSuccess({ sets })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  loadPrompts$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.loadPrompts),
      switchMap(({ promptSetId }) =>
        this.api.listPrompts(promptSetId).pipe(
          map(prompts => actions.loadPromptsSuccess({ prompts })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  loadPromptData$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.loadPromptData),
      switchMap(({ promptSetId, promptName }) =>
        this.api.getPrompt(promptSetId, promptName).pipe(
          map(prompt => actions.loadPromptDataSuccess({ prompt })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  savePrompt$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.savePrompt),
      switchMap(({ promptSetId, promptName, metadata, sections }) =>
        this.api.savePrompt(promptSetId, promptName, metadata, sections).pipe(
          map(prompt => actions.savePromptSuccess({ prompt })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );
}
