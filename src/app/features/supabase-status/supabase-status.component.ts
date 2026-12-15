import { ChangeDetectionStrategy, Component, inject, type OnInit, signal } from '@angular/core';
import { Database, LucideAngularModule, RefreshCw } from 'lucide-angular';

import {
  type SupabaseConnectionResult,
  SupabaseService,
} from '../../core/supabase/supabase.service';

@Component({
  selector: 'app-supabase-status',
  imports: [LucideAngularModule],
  templateUrl: './supabase-status.component.html',
  styleUrl: './supabase-status.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupabaseStatusComponent implements OnInit {
  private readonly supabase = inject(SupabaseService);
  readonly icons = { Database, RefreshCw };
  readonly configured = this.supabase.isConfigured;
  readonly url = this.supabase.url;
  readonly loading = signal(false);
  readonly result = signal<SupabaseConnectionResult | null>(null);

  ngOnInit(): void {
    if (this.configured) void this.check();
  }

  async check(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.result.set(await this.supabase.checkConnection());
    this.loading.set(false);
  }
}
