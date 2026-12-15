import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArrowLeft, ChevronRight, LucideAngularModule } from 'lucide-angular';

import { COMPANY_LINKS, HOUSE_TRAVEL_LINKS, TOOL_LINKS } from '../../core/seo/site';

@Component({
  selector: 'app-public-layout',
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
})
export class PublicLayoutComponent {
  readonly icons = { ArrowLeft, ChevronRight };
  readonly tools = TOOL_LINKS;
  readonly houseTravel = HOUSE_TRAVEL_LINKS;
  readonly company = COMPANY_LINKS;
  readonly year = new Date().getFullYear();
}
