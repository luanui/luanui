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
import AttachmentInput from '../../../output/angular/src/attachment-input/attachment-input';
import { createTemplates, type Drawn } from '../../../output/angular/src/core/templates';
import DataTable from '../../../output/angular/src/data-table/data-table';
import Schedule from '../../../output/angular/src/schedule/schedule';
import Lookup from '../../../output/angular/src/lookup/lookup';
import TagInput from '../../../output/angular/src/tag-input/tag-input';
import Toaster from '../../../output/angular/src/toaster/toaster';

type Prop =
  | 'renderOption'
  | 'renderSelected'
  | 'renderTag'
  | 'renderGroup'
  | 'renderEmpty'
  | 'renderItem'
  | 'renderMessage'
  | 'renderCell'
  | 'renderTitle'
  | 'renderFailure'
  | 'renderAppointment'
  | 'renderResource';
/** The component that holds the template. */
type Holder = Partial<Record<Prop, unknown>> & { refresh(): void };

@Directive()
abstract class TemplateDirective implements OnInit, OnDestroy {
  protected abstract readonly prop: Prop;
  private readonly template = inject(TemplateRef);
  private readonly anchor = inject(ViewContainerRef);
  private readonly holder = (inject(Lookup, { optional: true }) ??
    inject(TagInput, { optional: true }) ??
    inject(AttachmentInput, { optional: true }) ??
    inject(Toaster, { optional: true }) ??
    inject(DataTable, { optional: true }) ??
    inject(Schedule)) as unknown as Holder;
  private readonly views = new Map<number, EmbeddedViewRef<object>>();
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
      const { record, column, name, text } = place.props;
      const context = { ...place.props, $implicit: record ?? column ?? name ?? text };
      const old = this.views.get(place.id);
      if (old) {
        Object.assign(old.context, context);
        old.detectChanges();
        continue;
      }
      const view = this.anchor.createEmbeddedView<object>(this.template, context);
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

/** A file of the Attachment Input: `<ng-template luItem let-file let-status="status">`. */
@Directive({ selector: 'ng-template[luItem]', standalone: true })
export class AttachmentItem extends TemplateDirective {
  protected readonly prop = 'renderItem';
}

/** A message of the Toaster: `<ng-template luMessage let-message>`. */
@Directive({ selector: 'ng-template[luMessage]', standalone: true })
export class ToastMessageTemplate extends TemplateDirective {
  protected readonly prop = 'renderMessage';
}

/** A cell of the Data Table: `<ng-template luCell let-record let-column="column" let-value="value">`. */
@Directive({ selector: 'ng-template[luCell]', standalone: true })
export class TableCellTemplate extends TemplateDirective {
  protected readonly prop = 'renderCell';
}

/** The title of a column: `<ng-template luTitle let-column>`. */
@Directive({ selector: 'ng-template[luTitle]', standalone: true })
export class TableTitleTemplate extends TemplateDirective {
  protected readonly prop = 'renderTitle';
}

/** The failure of the Data Table: `<ng-template luFailure let-retry="retry">`. */
@Directive({ selector: 'ng-template[luFailure]', standalone: true })
export class TableFailureTemplate extends TemplateDirective {
  protected readonly prop = 'renderFailure';
}

/** An appointment of the Schedule: `<ng-template luAppointment let-appointment>`. */
@Directive({ selector: 'ng-template[luAppointment]', standalone: true })
export class ScheduleAppointment extends TemplateDirective {
  protected readonly prop = 'renderAppointment';
}

/** The title of a column of the Schedule: `<ng-template luResource let-resource>`. */
@Directive({ selector: 'ng-template[luResource]', standalone: true })
export class ScheduleResource extends TemplateDirective {
  protected readonly prop = 'renderResource';
}

/** All of them, for the `imports` of a component. */
export const LookupTemplates = [
  LookupOption,
  LookupSelected,
  LookupTag,
  LookupGroup,
  LookupEmpty,
] as const;
