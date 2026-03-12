import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { map, switchMap, catchError, withLatestFrom } from 'rxjs/operators';
import { Store } from '@ngrx/store';
import { ApiService } from '../../services/api.service';
import * as actions from './prompt.actions';
import * as selectors from './prompt.selectors';

@Injectable()
export class PromptEffects {
  private actions$ = inject(Actions);
  private api = inject(ApiService);
  private store = inject(Store);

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

  createPromptSet$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.createPromptSet),
      switchMap(({ name, description }) =>
        this.api.createPromptSet({ name, description }).pipe(
          map(set => actions.createPromptSetSuccess({ set })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  clonePromptSet$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.clonePromptSet),
      switchMap(({ id, name }) =>
        this.api.clonePromptSet(id, name).pipe(
          map(set => actions.clonePromptSetSuccess({ set })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  setDefaultPromptSet$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.setDefaultPromptSet),
      switchMap(({ id }) =>
        this.api.setDefaultPromptSet(id).pipe(
          map(() => actions.setDefaultPromptSetSuccess({ id })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  deletePromptSet$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.deletePromptSet),
      switchMap(({ id }) =>
        this.api.deletePromptSet(id).pipe(
          map(() => actions.deletePromptSetSuccess({ id })),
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
      switchMap(({ promptId }) =>
        this.api.getPrompt(promptId).pipe(
          map(prompt => actions.loadPromptDataSuccess({ prompt })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  createPrompt$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.createPrompt),
      switchMap(({ promptSetId, promptName, sections, promptTypeId }) =>
        this.api.createPrompt(promptSetId, promptName, sections, promptTypeId).pipe(
          map(prompt => actions.savePromptSuccess({ prompt })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  deletePrompt$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.deletePrompt),
      switchMap(({ promptId }) =>
        this.api.deletePrompt(promptId).pipe(
          map(() => actions.deletePromptSuccess({ promptId })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  savePrompt$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.savePrompt),
      switchMap(({ promptId, sections, promptTypeId }) =>
        this.api.updatePrompt(promptId, sections, promptTypeId).pipe(
          map(prompt => actions.savePromptSuccess({ prompt })),
          catchError(err => of(actions.setError({ error: err.message })))
        )
      )
    )
  );

  reloadPromptsAfterSave$ = createEffect(() =>
    this.actions$.pipe(
      ofType(actions.savePromptSuccess),
      withLatestFrom(this.store.select(selectors.selectActiveSet)),
      switchMap(([_, activeSet]) => {
        if (activeSet) {
          return of(actions.loadPrompts({ promptSetId: activeSet }));
        }
        return of(actions.setLoading({ loading: false }));
      })
    )
  );
}
