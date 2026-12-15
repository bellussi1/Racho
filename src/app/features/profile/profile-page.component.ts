import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Store } from '../../core/state/store';
import { SupabaseService } from '../../core/supabase/supabase.service';
import { ThemeService } from '../../core/theme/theme.service';
import { SelectComponent } from '../../shared/forms/select/select.component';
import { WorkspaceService } from '../workspace/workspace.service';

@Component({
  selector: 'app-profile-page',
  imports: [FormsModule, SelectComponent],
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePageComponent {
  readonly store = inject(Store);
  readonly theme = inject(ThemeService);
  readonly workspace = inject(WorkspaceService);
  private readonly supabase = inject(SupabaseService);
  readonly supabaseState = signal<'loading' | 'ok' | 'unavailable' | 'error'>('loading');
  readonly supabaseTitle = signal('');
  readonly supabaseError = signal('');
  readonly themeOptions = [
    { value: 'system', label: 'Automático' },
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Escuro' },
  ];

  constructor() {
    if (typeof window === 'undefined') return;
    if (!navigator.onLine) {
      this.supabaseState.set('unavailable');
      return;
    }
    void this.checkSupabase();
  }

  async checkSupabase(): Promise<void> {
    this.supabaseState.set('loading');
    this.supabaseError.set('');
    try {
      const result = await this.supabase.readFirstTodo();
      if (!result) {
        this.supabaseState.set('unavailable');
        return;
      }
      this.supabaseTitle.set(result.title ?? '');
      this.supabaseState.set('ok');
    } catch (error) {
      this.supabaseState.set('error');
      this.supabaseError.set(
        error instanceof Error ? error.message : 'Não foi possível consultar o Supabase.',
      );
    }
  }
}
