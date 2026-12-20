import { getCalendar } from './activity.js';
import { el } from './dom.js';
export function calendarView(activity, now=new Date()) {
    const calendar=el('div','portfolio-calendar');calendar.setAttribute('aria-label','Активность за год');
    for(const cell of getCalendar(activity,365,now)) {
        const node=el('span');node.style.background=`var(--activity-${cell.level})`;
        node.title=`${cell.date}: ${cell.count}`;node.setAttribute('aria-label',node.title);node.setAttribute('role','img');calendar.append(node);
    }
    const scroll=el('div','table-scroll');scroll.append(calendar);return scroll;
}
