import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { INSIGHT_GROUPS } from './insights';

/** An overview of the conclusions. It doesn't calculate anything, so that it opens immediately. */
@Component({
  selector: 'app-insights-page',
  imports: [RouterLink],
  templateUrl: './insights-page.html',
  styleUrl: './insights-page.scss',
})
export class InsightsPage {
  protected readonly groups = INSIGHT_GROUPS;
}
