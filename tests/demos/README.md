# Demo videos

The videos of the feature cards. Each file of `features/` plays one feature the way a user would, in the light and dark
themes, and is linked to the feature catalogue (`app/utils/app_features.ts`) by its name: `clipping_planes.demo.ts`
records `clippingPlanes`.

`ffmpeg` is needed. The demos run the built app, like the e2e tests:

```bash
npm run build:browser
npm run demos                                         # every video
npm run demos -- clipping_planes                      # one feature, both themes
npm run demos -- clipping_planes --project=dark       # one video
```

The videos are written in `demo-results/`. To see them in the app, copy them in `public/features/`.

The `Demo videos` workflow records them all, compares them with the previous set, reports the changes on Slack and
publishes them in the `demo-videos` release, where every build takes them.
