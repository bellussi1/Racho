import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnDestroy,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule, Search } from 'lucide-angular';

import { money } from '../../../domain';
import type { Expense, Group } from '../../../model';
import { filterActivity } from '../../core/state/activity';
import { createDebouncedQuery } from '../../core/state/debounced-query';
import { GroupViewService } from '../../core/state/group-view.service';
import { ReportsComponent } from '../reports/reports.component';
import { WorkspaceService } from '../workspace/workspace.service';

@Component({
  selector: 'app-group-page',
  imports: [DatePipe, FormsModule, LucideAngularModule, ReportsComponent],
  templateUrl: './group-page.component.html',
  styleUrl: './group-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupPageComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly gv = inject(GroupViewService);
  readonly workspace = inject(WorkspaceService);
  readonly icons = { Search };
  readonly money = money;
  readonly report = signal(false);
  readonly search = createDebouncedQuery();
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  private readonly groupId = computed(() => this.params().get('id') ?? '');
  readonly selected = computed(() => {
    const group = this.gv.groups().find((item) => item.id === this.groupId());
    return group ? (this.gv.projections().get(group.id) ?? null) : null;
  });
  readonly activity = computed(() => {
    const view = this.selected();
    return view ? filterActivity([view.group], this.search.applied()) : [];
  });

  ngOnDestroy(): void {
    this.search.dispose();
  }

  openDetails(group: Group, expense: Expense): void {
    this.workspace.open('Detalhes', group, expense);
  }

  back(): void {
    void this.router.navigate(['/groups']);
  }
}
