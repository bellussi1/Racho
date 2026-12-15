import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnDestroy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Search } from 'lucide-angular';

import { money } from '../../../domain';
import type { Expense, Group } from '../../../model';
import { filterActivity } from '../../core/state/activity';
import { createDebouncedQuery } from '../../core/state/debounced-query';
import { GroupViewService } from '../../core/state/group-view.service';
import { WorkspaceService } from '../workspace/workspace.service';

@Component({
  selector: 'app-activity-page',
  imports: [DatePipe, FormsModule, LucideAngularModule],
  templateUrl: './activity-page.component.html',
  styleUrl: './activity-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityPageComponent implements OnDestroy {
  readonly view = inject(GroupViewService);
  private readonly workspace = inject(WorkspaceService);
  readonly icons = { Search };
  readonly money = money;
  readonly search = createDebouncedQuery();
  readonly rows = computed(() => filterActivity(this.view.groups(), this.search.applied()));

  ngOnDestroy(): void {
    this.search.dispose();
  }

  openDetails(group: Group, expense: Expense): void {
    this.workspace.open('Detalhes', group, expense);
  }
}
