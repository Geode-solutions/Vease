# Demo videos

The videos of the feature cards. Each file of `features/` plays one feature the way a user would, in English and
French, in the light and dark themes. It has the id of the feature: `project_export.demo.ts` calls
`demo("project.export", ...)` and records `project.export.en.light.webm`.

`ffmpeg` is needed. The demos run the built app, like the e2e tests:

```bash
npm run build:browser
npm run demos                                                      # every video
npm run demos -- viewer_tools_clipping_planes                      # one feature, every language and theme
npm run demos -- viewer_tools_clipping_planes --project=fr-dark    # one video
```

The chat and the extensions are only shown to a signed in user: their demos fail without a session. As in the e2e tests,
`CI=1` makes the build require the login and the demos sign in, with a verified account allowed to use the chat:

```bash
CI=1 npm run build:browser
CI=1 GEODE_USER_EMAIL=<email> GEODE_USER_PASSWORD=<password> npm run demos -- --workers=4
```

The videos are public: use an account that only sees public extensions.

The data are in `data/`, see [its README](data/README.md) for their source and license. The model is prepared once, by
`model.setup.ts`, and saved as a project that every demo opens. Several demos are recorded at the same time: add
`-- --workers=2` on a machine with little memory.

The videos are written in `demo-results/`. To see them in the app, copy the `*.webm` without `.raw` in
`public/features/`, which is committed.

Every night, once the tests of `next` are green, `Schedule` runs the `Demo videos` workflow: it records them all, commits
on `next` the new ones and the ones that changed by more than 5%, and reports them on Slack. It can also be started by
hand, on any branch.

## A new feature

1. Its button: `<FeatureTooltip feature="project.export" icon="ph-upload-simple" />`. The build lists every
   `FeatureTooltip` of OpenGeodeWeb-Front and Vease, for the search, the chat and the cards. Write the id in full: the
   build fails when it is computed. It is `group.name`, and a feature behind the button of another one adds its name to
   it: `dataStyle.coloring.vertex` is behind `dataStyle.coloring`. It says what the feature is, not where it is: the
   build finds its page, its panel and its menu from `pages/` and `layouts/`. It also fails when a button of a bar or a
   menu has no tooltip: one that is not a feature takes an `InfoTooltip`.
2. Its texts in the `en.json` and `fr.json` of the repository of the button, under `features.project.export`: `name`,
   `summary`, `description` and `keywords`.
3. Its demo, here.
4. In a new place of the interface only: where it is in words, for the chat, under `featurePlaces` in the `en.json` and
   `fr.json` of Vease.

A feature without its texts or its demo is reported when the dev server starts, and fails
`tests/unit/utils/app_features.nuxt.test.ts`.
