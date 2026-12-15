import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnDestroy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideAngularModule, Search, Star, Wallet } from 'lucide-angular';

import { money } from '../../../domain';
import type { Group } from '../../../model';
import { createDebouncedQuery } from '../../core/state/debounced-query';
import { GroupViewService } from '../../core/state/group-view.service';
import { WorkspaceService } from '../workspace/workspace.service';

@Component({
  selector: 'app-groups-page',
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './groups-page.component.html',
  styleUrl: './groups-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupsPageComponent implements OnDestroy {
  readonly view = inject(GroupViewService);
  readonly workspace = inject(WorkspaceService);
  private readonly router = inject(Router);
  readonly icons = { Search, Star, Wallet };
  readonly money = money;
  readonly search = createDebouncedQuery();
  readonly cards = computed(() => {
    const query = this.search.applied().trim().toLowerCase();
    const projections = this.view.projections();
    const favorites = new Set(this.view.favorites());
    return this.view.groups().flatMap((g) => {
      const text = `${g.name} ${g.type} ${g.people.map((p) => p.name).join(' ')}`.toLowerCase();
      if (query && !text.includes(query)) return [];
      const projection = projections.get(g.id);
      return projection ? [{ g, projection, favorite: favorites.has(g.id) }] : [];
    });
  });
  readonly hasGroups = computed(() => this.view.groups().length > 0);

  ngOnDestroy(): void {
    this.search.dispose();
  }

  newGroup(): void {
    this.workspace.open('Grupo');
  }

  openGroup(group: Group): void {
    void this.router.navigate(['/groups', group.id]);
  }
}
