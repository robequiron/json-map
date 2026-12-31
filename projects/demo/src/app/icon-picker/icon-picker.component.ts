import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { DemoIconChoice } from '../models/icon-choice.model';
import { PRIME_ICON_NAMES } from './prime-icons';

const DEFAULT_CUSTOM_COLOR = '#3b82f6';

/** Elige un icono de PrimeIcons y su color. */
@Component({
  selector: 'demo-icon-picker',
  templateUrl: './icon-picker.component.html',
  styleUrls: ['./icon-picker.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconPickerComponent implements OnInit {
  /** Icono que hay puesto, o null. */
  @Input() current: DemoIconChoice | null = null;

  /** Se emite al aplicar, con el icono y el color. */
  @Output() readonly iconApply = new EventEmitter<DemoIconChoice>();
  /** Se emite al quitar el icono. */
  @Output() readonly iconRemove = new EventEmitter<void>();
  @Output() readonly pickerCancel = new EventEmitter<void>();

  readonly colors = ['#2563eb', '#0d9488', '#16a34a', '#ca8a04', '#ea580c', '#dc2626', '#db2777', '#7c3aed', '#64748b'];
  filterText = '';
  selectedIcon = '';
  /** Color elegido; vacío, el del texto del nodo. */
  selectedColor = '';

  /** Iconos cuyo nombre contiene lo escrito. */
  get iconNames(): string[] {
    const term = this.filterText.trim().toLowerCase();
    return PRIME_ICON_NAMES.filter((name) => name.includes(term));
  }

  /** Valor del selector de color libre, que no admite estar vacío. */
  get customColor(): string {
    return this.selectedColor || DEFAULT_CUSTOM_COLOR;
  }

  ngOnInit(): void {
    this.selectedIcon = this.current?.icon ?? '';
    this.selectedColor = this.current?.color ?? '';
  }

  apply(): void {
    if (this.selectedIcon) {
      this.iconApply.emit({ icon: this.selectedIcon, color: this.selectedColor || undefined });
    }
  }
}
