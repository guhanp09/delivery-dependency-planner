import { Component, computed, signal } from '@angular/core';
import { forecast, workingDate } from './planner';
import { decisionBy, plan, scenarios } from './program';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly scenarios = scenarios;
  readonly selectedId = signal(
    scenarios.find(scenario => '#' + scenario.id === window.location.hash)?.id ?? 'supplier',
  );
  readonly scenario = computed(() => scenarios.find(item => item.id === this.selectedId())!);
  readonly result = computed(() => forecast(plan, this.scenario()));
  readonly byId = new Map(plan.activities.map(activity => [activity.id, activity]));
  readonly target = plan.committedDay;
  readonly budget = plan.budget;
  readonly decisionBy = decisionBy;
  readonly scale = computed(() => Math.max(this.result().current.ready, this.target) + 2);
  readonly dayLabels = computed(() => Array.from({length: Math.floor(this.scale() / 5) + 1}, (_, index) => index * 5));
  readonly dateStyle = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'});
  readonly moneyStyle = new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', maximumFractionDigits: 0});

  choose(id: string) {
    this.selectedId.set(id);
    window.history.replaceState(null, '', '#' + id);
  }

  date(day: number) {
    return this.prettyDate(workingDate(plan.start, day, plan.holidays));
  }

  prettyDate(value: string) {
    return this.dateStyle.format(new Date(value + 'T00:00:00Z'));
  }

  money(value: number) {
    return this.moneyStyle.format(value);
  }

  progress(day: number) {
    return 100 * day / this.scale();
  }

  downloadBrief() {
    const scenario = this.scenario();
    const result = this.result();
    const recommendation = result.recommended;
    const payload = [
      'Rack delivery readiness — synthetic planning brief',
      'Scenario ' + scenario.label,
      scenario.cause,
      '',
      'Commitment ' + workingDate(plan.start, this.target, plan.holidays),
      'Current forecast ' + workingDate(plan.start, result.current.ready, plan.holidays),
      'Current gap ' + result.slip + ' working days',
      'Critical chain ' + result.current.critical.map(id => this.byId.get(id)!.label).join(' → '),
      '',
      recommendation
        ? 'Proposed action ' + recommendation.label + ' · ' + recommendation.owner + ' · ' + this.money(recommendation.cost)
        : 'Proposed action ' + (result.slip ? 'Escalate schedule risk' : 'Keep the current plan'),
      'Remaining gap ' + result.residual + ' working days',
      'Decision owner ' + scenario.owner,
      'Assess and respond by ' + decisionBy,
      '',
      'Planning assumptions and prices are synthetic. All actions require a human owner.',
    ].join('\n');
    const url = URL.createObjectURL(new Blob([payload], {type: 'text/plain'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rack-readiness-brief.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
