# Development

The Investment Simulator is an Angular application without a back end: all calculations run in the
browser. It's a port of a Silverlight application from 2012.

## Getting started

You need the Node.js version that is used in
[deploy.yml](.github/workflows/deploy.yml), or another version that Angular supports.

```sh
npm install
npm start          # development server on http://localhost:4200
npm test           # unit tests, in watch mode
npm run e2e        # browser tests and screenshots; first run `npm run e2e:install` once
npm run lint
npm run build      # production build in dist/
```

## Structure

| Folder             | Content                                                                                              |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| `public/data`      | The historical data                                                                                  |
| `src/app/domain`   | The calculations: plain TypeScript, without any dependency on Angular                                |
| `src/app/data`     | Loads the historical data                                                                            |
| `src/app/scenario` | A scenario (a plan with its outcome), the list of scenarios, and their comparison: tables and charts |
| `src/app/charts`   | Reusable wrapper around [ECharts](https://echarts.apache.org), with a table view                     |
| `src/app/pages`    | The pages: simulator, insights, how it works, glossary, privacy                                      |
| `src/app/core`     | Theme, colors, icons, formatting and the visit counter                                               |

`src/app/data/market-data.ts` combines the files into four data sets: with or without dividends, and
with or without an adjustment for inflation. Every scenario chooses one of them.

## Data

The files in `public/data` have a `date,value` header and one row per date, oldest first:

- `sp500.csv`: monthly average of the daily closing prices of the S&P 500 index, from January 1871 to
  November 2026. Dividends are not included. The index in its current form dates from 1957; the older
  values come from its predecessors and are less precise. The data was prepared by
  [Robert Shiller](https://shillerdata.com/) and comes from the
  [DataHub copy](https://github.com/datasets/s-and-p-500). Its maintainer publishes it under the
  [PDDL](https://opendatacommons.org/licenses/pddl/), but notes that the original data has no exact
  license statement.
- `dividends.csv`: the dividends of the S&P 500 index over the last twelve months, in index points,
  for every month from January 1871 to September 2026. The values before 1926 are interpolated from
  yearly figures. They come from the `Dividend` column of the
  same DataHub file, where they are published later than the prices. The app reinvests one twelfth
  every month, and uses the last known dividend for the months that are missing.
- `cpi.csv`: monthly US consumer price index from January 1871 to November 2026. The values since 1913
  come from the Bureau of Labor Statistics. October 2025 is missing, because it was never published.
  The values before 1913 come from the DataHub file: Shiller derived them from the price index of
  Warren and Pearson.

To update the data, append rows to these files. Skip the latest month of the DataHub file: it is
provisional, and holds the price of a single day. The numbers in the insights are calculated from the
data, but the conclusions around them are not: read them again after an update, including the titles in
`src/app/pages/insights/insights.ts`.

## Visit counter

`src/app/core/visit-counter.ts` sends the opened pages to
[GoatCounter](https://www.goatcounter.com), only from the published website. The page `/privacy`
promises what is collected. Update it when something else is sent or stored, and keep everything
except the referrer turned off in the settings of GoatCounter, under **Data collection**.

## Deployment

Every push to `main` is tested, built and published to GitHub Pages by
[deploy.yml](.github/workflows/deploy.yml). This has to be enabled once: in the settings of the
repository, under **Pages**, set the source to **GitHub Actions**.
