import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import { ApiService } from '../../services/api.service';
import * as actions from './prompt.actions';

@Injectable()
export class PromptEffects {
  constructor(
    private actions$: Actions,
    private api: ApiService,
  ) {}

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
      switchMap(({ promptSet }) =>
        this.api.listPrompts(promptSet).pipe(
          map(prompts => actions.loadPromptsSuccess({ prompts })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  loadPromptData$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.loadPromptData),
      switchMap(({ promptSet, promptName }) =>
        this.api.getPrompt(promptSet, promptName).pipe(
          map(prompt => actions.loadPromptDataSuccess({ prompt })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  savePrompt$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.savePrompt),
      switchMap(({ promptSet, promptName, metadata, sections }) =>
        this.api.savePrompt(promptSet, promptName, metadata, sections).pipe(
          map(prompt => actions.savePromptSuccess({ prompt })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );
}
