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
  viewChild,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Check, LucideAngularModule } from 'lucide-angular';

export interface SelectOption {
  value: string;
  label: string;
}

let nextId = 0;

@Component({
  selector: 'app-select',
  imports: [LucideAngularModule],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectComponent), multi: true },
  ],
  templateUrl: './select.component.html',
  styleUrl: './select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectComponent implements ControlValueAccessor, OnDestroy {
  readonly options = input<SelectOption[]>([]);
  readonly ariaLabel = input<string>('');
  readonly placeholder = input('Selecione');
  readonly value = signal('');
  readonly disabled = signal(false);
  readonly open = signal(false);
  readonly activeIndex = signal(-1);
  readonly listId = `racho-select-list-${++nextId}`;
  readonly icons = { Check };
  readonly selectedLabel = computed(
    () => this.options().find((option) => option.value === this.value())?.label ?? '',
  );
  readonly accessibleLabel = computed(() =>
    [this.ariaLabel(), this.selectedLabel() || this.placeholder()].filter(Boolean).join(': '),
  );
  readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly host = inject(ElementRef<HTMLElement>);
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: unknown): void {
    this.value.set(value === null || value === undefined ? '' : String(value));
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
      this.closeMenu();
    }
  }

  toggle(): void {
    if (this.disabled()) return;
    if (this.open()) this.closeMenu();
    else this.openMenu();
  }

  openMenu(): void {
    this.open.set(true);
    const index = this.options().findIndex((option) => option.value === this.value());
    this.activeIndex.set(index >= 0 ? index : 0);
  }

  closeMenu(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.onTouched();
  }

  choose(option: SelectOption): void {
    if (this.disabled()) return;
    this.value.set(option.value);
    this.onChange(option.value);
    this.open.set(false);
    this.onTouched();
    this.trigger()?.nativeElement.focus();
  }

  move(direction: 1 | -1): void {
    const total = this.options().length;
    if (!total) return;
    const current = this.activeIndex();
    this.activeIndex.set((current + direction + total) % total);
  }

  keydown(event: KeyboardEvent): void {
    if (this.disabled()) return;
    const options = this.options();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (this.open()) this.move(1);
        else this.openMenu();
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (this.open()) this.move(-1);
        else this.openMenu();
        break;
      case 'Home':
        if (this.open()) {
          event.preventDefault();
          this.activeIndex.set(0);
        }
        break;
      case 'End':
        if (this.open()) {
          event.preventDefault();
          this.activeIndex.set(options.length - 1);
        }
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (!this.open()) {
          this.openMenu();
        } else {
          const option = options[this.activeIndex()];
          if (option) this.choose(option);
        }
        break;
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          this.closeMenu();
        }
        break;
      case 'Tab':
        this.open.set(false);
        this.onTouched();
        break;
    }
  }
}
