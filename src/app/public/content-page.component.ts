import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ArrowRight, ChevronRight, LucideAngularModule } from 'lucide-angular';

import { type ContentDoc,DOCS } from './content';
import { PublicShellComponent } from './public-shell.component';
import { breadcrumbJsonLd, faqJsonLd,SeoService } from './seo';

@Component({
  selector: 'app-content-page',
  imports: [PublicShellComponent, RouterLink, LucideAngularModule],
  templateUrl: './content-page.component.html',
})
export class ContentPageComponent {
  private readonly seo = inject(SeoService);
  private readonly route = inject(ActivatedRoute);
  readonly icons = { ArrowRight, ChevronRight };
  readonly doc: ContentDoc;

  constructor() {
    const doc = DOCS[String(this.route.snapshot.data['slug'])] ?? DOCS['ajuda'];
    if (!doc) throw new Error('Documento não encontrado.');
    this.doc = doc;
    this.seo.apply({
      title: doc.title,
      description: doc.description,
      path: doc.path,
      jsonLd: [
        breadcrumbJsonLd([
          { name: 'Rachô', path: '/' },
          { name: doc.h1, path: doc.path },
        ]),
        ...(doc.faq ? [faqJsonLd(doc.faq)] : []),
      ],
    });
  }
}
