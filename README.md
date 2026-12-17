# Delivery Dependency Planner

A rack-delivery planning work sample that calculates which supplier and site activities control the installation date. Compare qualified recovery options, see their effects and download a decision brief. The browser application uses Angular 21. A small Node API runs the same schedule and cost logic and ships with a Cloud Run-compatible container configuration.

**[Open the supplier-delay scenario](https://guhanp09.github.io/delivery-dependency-planner/#supplier)** · **[Read the decision memo](docs/decision.md)**

![Supplier delay and qualified recovery options](docs/preview.png)

## A schedule that changes with the facts

| Scenario | Initial slip | Decision |
| --- | ---: | --- |
| Base plan | 0 workdays | Maintain the 8 February commitment. |
| Supplier delay | 5 workdays | Release a qualified regional buffer lot at a simulated incremental cost of ₹36,000. This restores the commitment. |
| Site power delay | 3 workdays | Resequence commissioning. Faster shipping has zero effect while facility power controls the date. |
| Both dependencies slip | 5 workdays | Recover two workdays with the qualified lot, then escalate the remaining three. The combined recovery exceeds the delegated ₹50,000 limit. |

These are synthetic scenarios. No actual supplier, factory, inventory or Google operating data is used. All mitigation decisions remain with the listed owner. This independent work sample was developed with AI assistance.

## Run and verify

Requires Node 24. Build assets from the repository root.

~~~sh
npm ci
npm test
npm run build
npm run serve
~~~

Local dashboard at http://127.0.0.1:8722/. Request a read-only forecast from the same engine.

~~~sh
curl 'http://127.0.0.1:8722/api/forecast?scenario=supplier'
~~~

The assessment validates the graph, computes earliest and latest activity times in working days, rejects unqualified options and evaluates cost and schedule jointly. Browser calculations use the same TypeScript module as the API. The static demo runs without credentials. The forecast endpoint and compile were tested locally. The Dockerfile describes the cloud service deployment boundary.

[Schedule and forecast code](src/app/planner.ts) · [Planning data](src/app/program.ts) · [Scenario checks](tests/planner.test.mjs)
