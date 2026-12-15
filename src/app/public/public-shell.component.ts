import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArrowLeft, ChevronRight, LucideAngularModule } from 'lucide-angular';

import { COMPANY_LINKS, HOUSE_TRAVEL_LINKS, TOOL_LINKS } from './site';

@Component({
  selector: 'app-public-shell',
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './public-shell.component.html',
  styleUrl: './public-shell.component.scss',
})
export class PublicShellComponent {
  readonly icons = { ArrowLeft, ChevronRight };
  readonly tools = TOOL_LINKS;
  readonly houseTravel = HOUSE_TRAVEL_LINKS;
  readonly company = COMPANY_LINKS;
  readonly year = new Date().getFullYear();
}
