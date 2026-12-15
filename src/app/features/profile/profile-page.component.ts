import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Store } from '../../core/state/store';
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
  readonly message = signal('');
  readonly error = signal('');
  readonly busy = signal(false);
  name = this.store.session()?.name ?? '';
  readonly themeOptions = [
    { value: 'system', label: 'Automático' },
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Escuro' },
  ];

  private async execute(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    this.error.set('');
    try {
      await action();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Não foi possível concluir.');
    } finally {
      this.busy.set(false);
    }
  }

  saveName(): void {
    void this.execute(async () => {
      await this.store.rename(this.name);
      this.name = this.store.session()?.name ?? '';
      this.message.set('Nome salvo.');
    });
  }

  exportBackup(): void {
    this.workspace.backup();
    this.message.set('Backup exportado.');
    this.error.set('');
  }

  importBackup(file: File | undefined): void {
    if (!file) return;
    void this.execute(async () => {
      if (file.size > 5 * 1024 * 1024) throw Error('O backup deve ter até 5 MB.');
      const result = await this.store.importBackup(await file.text());
      this.message.set(
        `${result.imported} ${result.imported === 1 ? 'grupo importado' : 'grupos importados'}` +
          (result.skipped
            ? `; ${result.skipped} já estava${result.skipped === 1 ? '' : 'm'} igual${result.skipped === 1 ? '' : 'is'}.`
            : '.'),
      );
    });
  }
}
