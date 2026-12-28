# Demo videos

The videos of the feature cards. Each file of `features/` plays one feature the way a user would, in English and
French, in the light and dark themes, and is linked to the feature catalogue (`app/utils/app_features.ts`) by its name: `clipping_planes.demo.ts`
records `clippingPlanes`.

`ffmpeg` is needed. The demos run the built app, like the e2e tests:

```bash
npm run build:browser
npm run demos                                         # every video
npm run demos -- clipping_planes                      # one feature, every language and theme
npm run demos -- clipping_planes --project=fr-dark    # one video
```

The chat and the extensions are only shown to a signed in user: their demos fail without a session. As in the e2e tests,
`CI=1` makes the build require the login and the demos sign in, with a verified account allowed to use the chat:

```bash
CI=1 npm run build:browser
CI=1 GEODE_USER_EMAIL=<email> GEODE_USER_PASSWORD=<password> npm run demos -- --workers=4
```

The videos are public: use an account that only sees public extensions.

The model is prepared once, by `model.setup.ts`, and saved as a project that every demo opens. Several demos are recorded
at the same time: add `-- --workers=2` on a machine with little memory.

The videos are written in `demo-results/`. To see them in the app, copy the `*.webm` without `.raw` in
`public/features/`, which is committed.

Before each release, `Prepare deploy` runs the `Demo videos` workflow on `master`: it records them all, commits the new
ones and the ones that changed by more than 5%, and reports them on Slack. It can also be started by hand, on any branch.

A feature without a demo fails `tests/unit/utils/app_features.nuxt.test.ts`, unless it is excluded there.
