# Tests

```sh
npm install
npm test          # one-shot run
npm run test:watch
```

The tests read the pages from disk: addresses and language pairs, menus, privacy text, links and
images, the interactive plan (`plan.js`), and that nothing is loaded from other domains.
