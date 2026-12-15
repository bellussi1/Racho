import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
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
  readonly themeOptions = [
    { value: 'system', label: 'Automático' },
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Escuro' },
  ];
}
