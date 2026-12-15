import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { LucideAngularModule, Star, Wallet } from 'lucide-angular';

import { money } from '../../../domain';
import type { Expense, Group } from '../../../model';
import { recentActivity } from '../../core/state/activity';
import { GroupViewService } from '../../core/state/group-view.service';
import { WorkspaceService } from '../workspace/workspace.service';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, LucideAngularModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  readonly view = inject(GroupViewService);
  readonly workspace = inject(WorkspaceService);
  private readonly router = inject(Router);
  readonly icons = { Star, Wallet };
  readonly money = money;
  readonly summary = this.view.summary;
  readonly recent = computed(() => recentActivity(this.view.groups(), 5));
  readonly cards = computed(() => {
    const projections = this.view.projections();
    const favorites = new Set(this.view.favorites());
    return this.view
      .groups()
      .filter((g) => !g.archived)
      .flatMap((g) => {
        const projection = projections.get(g.id);
        return projection ? [{ g, projection, favorite: favorites.has(g.id) }] : [];
      });
  });
  readonly hasGroups = computed(() => this.view.groups().length > 0);

  newGroup(): void {
    this.workspace.open('Grupo');
  }

  openGroup(group: Group): void {
    void this.router.navigate(['/groups', group.id]);
  }

  openDetails(row: { g: Group; e: Expense }): void {
    this.workspace.open('Detalhes', row.g, row.e);
  }

  openDebt(group: Group): void {
    this.workspace.open('Acertos', group);
  }
}
