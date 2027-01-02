import { ChangeDetectionStrategy, Component, ElementRef } from '@angular/core';
import { DemoHelpSection } from '../models/help.model';

/**
 * Ayuda de la app, dentro del propio diálogo (Ayuda → Guía de uso): índice a la izquierda y el texto
 * a la derecha. No abre ninguna página de fuera.
 */
@Component({
  selector: 'demo-help',
  templateUrl: './help.component.html',
  styleUrls: ['./help.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpComponent {
  readonly sections: DemoHelpSection[] = [
    { id: 'abrir', title: 'Abrir JSON' },
    { id: 'mapa', title: 'El mapa' },
    { id: 'panel', title: 'Panel de la derecha' },
    { id: 'editar', title: 'Editar y guardar' },
    { id: 'bloques', title: 'Sacar y traer bloques' },
    { id: 'internos', title: 'JSON internos' },
    { id: 'csv', title: 'CSV' },
    { id: 'reglas', title: 'Cómo se enlazan (reglas)' },
    { id: 'herramientas', title: 'Herramientas' },
    { id: 'configuracion', title: 'Configuración' },
    { id: 'atajos', title: 'Atajos de teclado' },
  ];

  activeSection = 'abrir';

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  /** Lleva el texto a la sección elegida en el índice. */
  goTo(sectionId: string): void {
    this.activeSection = sectionId;
    this.host.nativeElement.querySelector(`#help-${sectionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
