// `ng-template` of the application inside the places the components create.
import {
  Directive,
  type EmbeddedViewRef,
  inject,
  type OnDestroy,
  type OnInit,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { createTemplates, type Drawn } from '../../../output/angular/src/core/templates';
import Lookup from '../../../output/angular/src/lookup/lookup';
import TagInput from '../../../output/angular/src/tag-input/tag-input';

type Prop = 'renderOption' | 'renderSelected' | 'renderTag' | 'renderGroup' | 'renderEmpty';
/** The component that holds the template. */
type Holder = Partial<Record<Prop, unknown>> & { refresh(): void };

@Directive()
abstract class TemplateDirective implements OnInit, OnDestroy {
  protected abstract readonly prop: Prop;
  private readonly template = inject(TemplateRef);
  private readonly anchor = inject(ViewContainerRef);
  private readonly holder = (inject(Lookup, { optional: true }) ??
    inject(TagInput)) as unknown as Holder;
  private readonly views = new Map<number, EmbeddedViewRef<unknown>>();
  private readonly templates = createTemplates((drawn) => this.sync(drawn));

  ngOnInit(): void {
    this.holder[this.prop] = this.templates.render[this.prop];
    // The component started before its content.
    this.holder.refresh();
  }

  ngOnDestroy(): void {
    this.holder[this.prop] = undefined;
    this.holder.refresh();
    this.templates.destroy();
  }

  private sync(drawn: Drawn[]): void {
    const ids = new Set(drawn.map((place) => place.id));
    for (const [id, view] of this.views) {
      if (ids.has(id)) continue;
      view.destroy();
      this.views.delete(id);
    }
    for (const place of drawn) {
      if (this.views.has(place.id)) continue;
      const { record, name, text } = place.props;
      const view = this.anchor.createEmbeddedView(this.template, {
        ...place.props,
        $implicit: record ?? name ?? text,
      });
      view.detectChanges();
      place.host.append(...view.rootNodes);
      this.views.set(place.id, view);
    }
  }
}

/** An item of the list: `<ng-template luOption let-record let-text="text">`. */
@Directive({ selector: 'ng-template[luOption]', standalone: true })
export class LookupOption extends TemplateDirective {
  protected readonly prop = 'renderOption';
}

/** The chosen record of the Lookup: `<ng-template luSelected let-record>`. */
@Directive({ selector: 'ng-template[luSelected]', standalone: true })
export class LookupSelected extends TemplateDirective {
  protected readonly prop = 'renderSelected';
}

/** A tag of the Tag Input: `<ng-template luTag let-record let-isNew="isNew">`. */
@Directive({ selector: 'ng-template[luTag]', standalone: true })
export class LookupTag extends TemplateDirective {
  protected readonly prop = 'renderTag';
}

/** The title of a group: `<ng-template luGroup let-name>`. */
@Directive({ selector: 'ng-template[luGroup]', standalone: true })
export class LookupGroup extends TemplateDirective {
  protected readonly prop = 'renderGroup';
}

/** The message of nothing found: `<ng-template luEmpty let-text>`. */
@Directive({ selector: 'ng-template[luEmpty]', standalone: true })
export class LookupEmpty extends TemplateDirective {
  protected readonly prop = 'renderEmpty';
}

/** All of them, for the `imports` of a component. */
export const LookupTemplates = [
  LookupOption,
  LookupSelected,
  LookupTag,
  LookupGroup,
  LookupEmpty,
] as const;
