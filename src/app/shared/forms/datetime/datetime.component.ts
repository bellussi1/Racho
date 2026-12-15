import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  forwardRef,
  HostListener,
  inject,
  input,
  type OnDestroy,
  signal,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { CalendarDays, ChevronLeft, ChevronRight, LucideAngularModule } from 'lucide-angular';

export interface CalendarDay {
  key: string;
  date: Date;
  day: number;
  current: boolean;
  today: boolean;
  selected: boolean;
  label: string;
}

const pad = (value: number) => String(value).padStart(2, '0');
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

function parseLocal(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return new Date();
  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  );
}

function serial(value: Date): string {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

let nextId = 0;

@Component({
  selector: 'app-datetime',
  imports: [LucideAngularModule],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DateTimeComponent), multi: true },
  ],
  templateUrl: './datetime.component.html',
  styleUrl: './datetime.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateTimeComponent implements ControlValueAccessor, OnDestroy {
  readonly ariaLabel = input('Data e hora');
  readonly icons = { CalendarDays, ChevronLeft, ChevronRight };
  readonly weekdays = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  readonly panelId = `racho-datetime-${++nextId}`;
  readonly open = signal(false);
  readonly disabled = signal(false);
  readonly selected = signal(new Date());
  readonly viewYear = signal(new Date().getFullYear());
  readonly viewMonth = signal(new Date().getMonth());
  readonly hourText = signal(pad(new Date().getHours()));
  readonly minuteText = signal(pad(new Date().getMinutes()));
  readonly display = computed(() => {
    const date = this.selected();
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} · ${this.hourText()}:${this.minuteText()}`;
  });
  readonly monthLabel = computed(() => {
    const label = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(
      new Date(this.viewYear(), this.viewMonth(), 1),
    );
    return label.charAt(0).toUpperCase() + label.slice(1);
  });
  readonly days = computed<CalendarDay[]>(() => {
    const year = this.viewYear();
    const month = this.viewMonth();
    const selected = this.selected();
    const today = new Date();
    const start = new Date(year, month, 1);
    const offset = start.getDay();
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(year, month, 1 - offset + index);
      return {
        key: serial(date),
        date,
        day: date.getDate(),
        current: date.getMonth() === month,
        today: sameDay(date, today),
        selected: sameDay(date, selected),
        label: date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }),
      };
    });
  });
  private readonly host = inject(ElementRef<HTMLElement>);
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: unknown): void {
    if (typeof value === 'string' && value) {
      const date = parseLocal(value);
      this.apply(date);
    } else {
      this.apply(new Date());
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  ngOnDestroy(): void {
    this.onChange = () => {};
    this.onTouched = () => {};
  }

  @HostListener('document:click', ['$event'])
  outsideClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  escape(): void {
    if (this.open()) this.close();
  }

  toggle(): void {
    if (this.disabled()) return;
    if (this.open()) this.close();
    else {
      const date = this.selected();
      this.viewYear.set(date.getFullYear());
      this.viewMonth.set(date.getMonth());
      this.open.set(true);
    }
  }

  close(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.onTouched();
  }

  shiftMonth(delta: number): void {
    const date = new Date(this.viewYear(), this.viewMonth() + delta, 1);
    this.viewYear.set(date.getFullYear());
    this.viewMonth.set(date.getMonth());
  }

  pickDay(date: Date): void {
    const current = this.selected();
    this.apply(
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        current.getHours(),
        current.getMinutes(),
      ),
    );
  }

  setHour(event: Event): void {
    const digits = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 2);
    const value = Math.min(23, Number(digits || 0));
    this.hourText.set(pad(value));
    const current = this.selected();
    this.apply(
      new Date(
        current.getFullYear(),
        current.getMonth(),
        current.getDate(),
        value,
        current.getMinutes(),
      ),
    );
  }

  setMinute(event: Event): void {
    const digits = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 2);
    const value = Math.min(59, Number(digits || 0));
    this.minuteText.set(pad(value));
    const current = this.selected();
    this.apply(
      new Date(
        current.getFullYear(),
        current.getMonth(),
        current.getDate(),
        current.getHours(),
        value,
      ),
    );
  }

  now(): void {
    this.apply(new Date());
    this.close();
  }

  private apply(date: Date): void {
    this.selected.set(date);
    this.hourText.set(pad(date.getHours()));
    this.minuteText.set(pad(date.getMinutes()));
    this.viewYear.set(date.getFullYear());
    this.viewMonth.set(date.getMonth());
    this.onChange(serial(date));
  }
}
