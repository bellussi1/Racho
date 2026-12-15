import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  type ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LogIn, LucideAngularModule, X } from 'lucide-angular';

import { money } from '../../../domain';
import type { Group } from '../../../model';
import { SelectComponent } from '../../shared/forms/select/select.component';
import { ExpenseComponent } from '../expenses/expense.component';
import { TransferComponent } from '../import-export/transfer.component';
import { SettleComponent } from '../settlements/settle.component';
import { WorkspaceService } from './workspace.service';

@Component({
  selector: 'app-workspace-dialogs',
  imports: [
    FormsModule,
    DatePipe,
    LucideAngularModule,
    SelectComponent,
    ExpenseComponent,
    SettleComponent,
    TransferComponent,
  ],
  templateUrl: './workspace-dialogs.component.html',
  styleUrl: './workspace-dialogs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceDialogsComponent {
  readonly workspace = inject(WorkspaceService);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('modal');
  readonly icons = { LogIn, X };
  readonly money = money;

  actor(entry: { userId: string; group: Group }): string {
    return (
      entry.group.people.find((person) => person.userId === entry.userId)?.name ?? 'Administrador'
    );
  }

  constructor() {
    effect(() => {
      const mode = this.workspace.mode();
      const dialog = this.dialog()?.nativeElement;
      if (!dialog) return;
      if (mode) {
        if (!dialog.open) dialog.showModal();
        dialog.scrollTop = 0;
        setTimeout(() =>
          dialog.querySelector<HTMLElement>('input:not([type=hidden]), select')?.focus(),
        );
      } else if (dialog.open) {
        dialog.close();
      }
    });
  }
}
