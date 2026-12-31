import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { joinClasses } from '../core/style';
import { mountSchedule, unmountSchedule, updateSchedule } from './schedule-view';
import type { ScheduleLink } from './schedule-view';
import type { ScheduleProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-schedule',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function Schedule(props: ScheduleProps) {
  const container = useRef<HTMLDivElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    link: {} as ScheduleLink,
    get rootClasses(): string {
      return joinClasses('lu-schedule', props.rootClass);
    },
    // The controller does everything in the page, so every target behaves the same.
    refresh() {
      updateSchedule(state.link, {
        view: props.view,
        date: props.date,
        resources: props.resources,
        appointments: props.appointments,
        load: props.load,
        dependsOn: props.dependsOn,
        startHour: props.startHour,
        endHour: props.endHour,
        interval: props.interval,
        workingHours: props.workingHours,
        firstDay: props.firstDay,
        displayZone: props.displayZone,
        valueZone: props.valueZone,
        outputZone: props.outputZone,
        repeatedTime: props.repeatedTime,
        showZone: props.showZone,
        movable: props.movable,
        beforeMove: props.beforeMove,
        renderAppointment: props.renderAppointment,
        renderResource: props.renderResource,
        locale: props.locale,
        texts: props.texts,
        rootStyle: props.rootStyle,
        // Each event is called here, so that Angular sees an event.
        onSlot: (given) => {
          if (props.onSlot) props.onSlot(given);
        },
        onOpen: (given) => {
          if (props.onOpen) props.onOpen(given);
        },
        onMove: (given) => {
          if (props.onMove) props.onMove(given);
        },
        onDateChange: (given) => {
          if (props.onDateChange) props.onDateChange(given);
        },
        onViewChange: (given) => {
          if (props.onViewChange) props.onViewChange(given);
        },
        onError: (error) => {
          if (props.onError) props.onError(error);
        },
      });
    },
  });

  onMount(() => {
    mountSchedule(state.link, container);
    state.refresh();
  });

  onUnMount(() => {
    unmountSchedule(state.link);
  });

  onUpdate(() => {
    state.refresh();
  }, [
    props.view,
    props.date,
    props.resources,
    props.appointments,
    props.load,
    props.dependsOn,
    props.startHour,
    props.endHour,
    props.interval,
    props.workingHours,
    props.firstDay,
    props.displayZone,
    props.valueZone,
    props.outputZone,
    props.repeatedTime,
    props.showZone,
    props.movable,
    props.beforeMove,
    props.renderAppointment,
    props.renderResource,
    props.locale,
    props.texts,
    props.rootStyle,
    props.onSlot,
    props.onOpen,
    props.onMove,
    props.onDateChange,
    props.onViewChange,
    props.onError,
  ]);

  return <div ref={container} class={state.rootClasses} data-size={props.size || 'medium'} />;
}
