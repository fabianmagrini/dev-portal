import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { HomePageWidgetBlueprint } from '@backstage/plugin-home-react/alpha';
import { MarkdownContent } from '@backstage/core-components';

/**
 * Landing-page card for the demo. It mirrors the demo script in docs/demo-script.md,
 * so a presenter (or a curious visitor) can follow the story from the home page.
 */
const content = `
## Welcome to the Vandelay Developer Portal 👋

One place to **find** any service, **understand** how it fits together,
and **create** new software on a supported golden path.

### Find and understand

- **[Software Catalog](/catalog)**: every service, website, API and database,
  with an owning team. Try the [Checkout system](/catalog/default/system/checkout).
- **[APIs](/api-docs)**: browse the OpenAPI and AsyncAPI specs, and see who provides and consumes each one.
- **[Docs](/docs)**: docs-as-code for every component. Start with the
  [Platform Handbook](/docs/default/component/golden-path-docs).

### Create

- **[Golden paths](/create)**: a Node.js service, React app or docs site,
  with ownership, CI and docs set up in about 30 seconds.

### About this demo

Vandelay Industries is fictional, and everything runs locally.
See [how this portal is built](/docs/default/component/dev-portal).
`;

const gettingStartedWidget = HomePageWidgetBlueprint.make({
  name: 'getting-started',
  params: {
    name: 'GettingStarted',
    title: 'Getting Started',
    description: 'Where to start in the Vandelay Developer Portal',
    components: async () => ({
      Content: () => <MarkdownContent content={content} />,
    }),
  },
});

export const homeModule = createFrontendModule({
  pluginId: 'home',
  extensions: [gettingStartedWidget],
});
