# vease

Drive the [Vease](https://github.com/Geode-solutions/Vease) app from Python: install it, launch
it, load data, style it, move the camera, apply filters and export screenshots or projects.

```bash
pip install vease
```

## Install Vease

```bash
python -m vease install                   # the release this package drives, into ~/.vease/app/<version>
python -m vease install --latest
python -m vease install --version 3.2.0
```

It downloads the portable zip of the GitHub release for Linux or Windows, checks it against the
sha256 digest GitHub publishes, extracts it, and removes the other installed versions
(`--keep-others` keeps them). `$VEASE_HOME` replaces `~/.vease`; `$GITHUB_TOKEN`, if set, lifts
GitHub's limit on anonymous API calls.

## Versions

The `vease` package X.Y.Z drives Vease X.Y.Z, released from the same commit: only that pair is
tested together, and only the latest release is supported. The portable zip never updates
itself, so update both together:

```bash
pip install -U vease
python -m vease install
```

`Vease.launch()` and `Vease.connect()` check the Vease they reach and raise
`VersionMismatchError` for another version, saying which side to update
(`check_version=False` skips the check). They also log a warning when a newer release is out,
asking GitHub at most once a day; `$VEASE_NO_UPDATE_CHECK` turns that off. A package or a
Vease built from a checkout (version 0.0.0) is never checked, nor is a cloud Vease of version
`latest` or `next`.

## Launch Vease or connect to a running one

```python
from vease import Vease

# Starts Vease, and closes it at the end of the block
with Vease.launch() as vease:
    ...

# From its install folder (vease.exe, vease or vease_linux.AppImage)
with Vease.launch("/opt/vease") as vease:
    ...

# Installs the release this package drives first, if needed
with Vease.launch(install=True) as vease:
    ...

# Connect to a running Vease: close() leaves it open
vease = Vease.connect("http://127.0.0.1:3000")
```

`Vease.launch()` without a folder runs the installed Vease this package drives, else the one on
`PATH`, else the newest installed one. A started Vease logs to a temporary file:
`vease.process.log_path`. `vease.mcp_url` is its MCP endpoint, for agents that drive Vease
through tools.

## Connect to a cloud Vease

A cloud Vease refuses any request without its token. Connecting takes two values, which its
Infos page shows under "Connect a script or an agent":

- its URL, `https://<host>/server`;
- its token.

If you start the instance yourself, they are the `url` and `token` its start returns, the URL
being `https://<url>/server`.

```python
vease = Vease.connect("https://<host>/server", token="...")
```

To keep them out of the script, set both in the environment, and call `Vease.connect()` without
arguments:

```bash
export VEASE_URL="https://<host>/server"
export VEASE_TOKEN="..."
```

`$VEASE_URL` goes before the Vease `python -m vease start` started, and `$VEASE_TOKEN` is only
sent to `$VEASE_URL`, never to a URL passed to `Vease.connect()`. A missing or wrong token raises
a `VeaseError` with `status_code` 401 at once.

An agent connects to the MCP endpoint, `https://<host>/server/mcp` (`vease.mcp_url`), with the
header `Authorization: Bearer <token>`. A script in any other language sends the same header to
`https://<host>/server/api/controller/...`.

Treat the token as a password: whoever has it controls this Vease.

`vease.export` writes on the machine that runs Vease: with a cloud Vease, the file is not saved
on yours.

## Log in

Vease starts only once logged in to a Vease account with a verified email. `Vease.launch()`
logs it in with, in this order:

1. `email=` and `password=`, given together;
2. `$VEASE_EMAIL` and `$VEASE_PASSWORD`, when both are set (`python -m vease start` too);
3. the account last logged in on this machine, in the app or by one of the above.

```python
import os

with Vease.launch(email="me@example.com", password=os.environ["MY_VEASE_PASSWORD"]) as vease:
    ...
```

The credentials reach Vease through its environment, never its command line, and Vease removes
them from its environment before starting anything else. Like a login in the app, they are
remembered, encrypted, for the next launches. Without any login, `Vease.launch()` raises a
`TimeoutError` after `ready_timeout` seconds.

## Keep one Vease open across scripts

```bash
python -m vease start [--folder /opt/vease] [--install] [--skip-version-check]
python -m vease status                        # exit code 1 when none runs
python -m vease stop
```

Each command prints JSON: `state`, and while Vease runs its `url`, `mcp_url`, `pid` and
`log_path`. `start` records them in `~/.vease/session.json` (or `$VEASE_SESSION_FILE`), and
`Vease.connect()` without arguments then connects to that Vease; its `close()` leaves it open.

## Leave several Vease open

```python
for path in datasets:
    with Vease.launch(keep_open=True) as vease:
        vease.data.load(path)
        ...  # an exception here stops this Vease
```

Each Vease stays open at the end of its block, and its URL, pid and log path are logged as a
warning. `Vease.connect(url)` connects to it again; close it from its window. An
exception in the `with` block stops Vease, `sys.exit()` and Ctrl+C included; without a `with`
block, a script that fails leaves it open.

From a terminal, give each Vease its own `$VEASE_SESSION_FILE`:

```bash
VEASE_SESSION_FILE=a.json python -m vease start
VEASE_SESSION_FILE=b.json python -m vease start
VEASE_SESSION_FILE=a.json python -m vease stop
```

`Vease.connect()` without arguments connects to the one `$VEASE_SESSION_FILE` records.

## Example

```python
with Vease.launch() as vease:
    loaded = vease.data.load("model.og_brep")["data"]
    model_id = loaded[0]["id"]

    details = vease.data.details(model_id)  # targets, components, attributes, style
    vease.style.model.surfaces.coloring(model_id, "random")
    vease.style.model.blocks.visibility(model_id, False)

    vease.view.orient("zminus")
    vease.view.scene(z_scaling=2, background_color="#ffffff")
    vease.export.screenshot("model.png")
```

## Recipes

Start from `vease.data.details(id)`: it lists the targets, components and attributes of a
data, which the style calls below rely on. A model's components are its mesh components
(Corner, Line, Surface, Block), each with its `style`, then its collection components, each
with the geode ids of the components it holds as `items`.

```python
# Color by an attribute, wherever each data stores it (polygon before vertex, ...)
vease.style.attribute([mesh_id, model_id], "depth", colormap="batlow")

# Tell data apart: one color per mesh, random component colors for a model
colors = vease.style.distinct_colors(ids)["colors"]

# Color a model by collection: a distinct color each, or one color for all.
# Blocks are drawn over the surfaces that bound them: hide them to see those surfaces
vease.style.model.blocks.visibility(model_id, False)
components = vease.data.details(model_id)["components"]
collections = [c["geodeId"] for c in components if "items" in c]
legend = vease.style.color_collections(model_id, collections)
vease.style.color_collections(model_id, [faults_id], color="#d74242")

# An oblique snapshot: fit everything, turn and raise the camera, then save the view
vease.view.reset()
vease.view.camera(azimuth=30, elevation=30)
vease.export.screenshot("/abs/path/view.png")

# Exports refuse an existing file: pass overwrite=True to replace it
# (the directory must exist; a directory or symlink at the path is still refused)
vease.export.screenshot("/abs/path/view.png", overwrite=True)
vease.export.project("/abs/path/session.vease", overwrite=True)

# Face a surface: center, direction and view_up are data coordinates, as data.details()
# reports them. direction is a surface normal: the camera looks face-on at the plane it is
# normal to, from the side it points to. With z scaling, the camera is not exactly on the
# data-space ray center + t * direction. The returned camera is in scene coordinates
# (z multiplied by the z scaling), like vease.viewer.state() and vease.view.camera()
vease.view.look_at(direction=[0, 0, 1], center=[1000, 2000, -500], view_up=[0, 1, 0])
surface_id = next(c["geodeId"] for c in components if c["type"] == "Surface")
vease.view.look_at(direction=[1, 0, 0], id=model_id, component_ids=[surface_id])
```

Several viewers (up to 4) show the same data, each with its own camera, z scaling, styles
and filters. `vease.viewers` opens, closes and links them; `vease.in_viewer(id)` scripts one
(`style`, `view`, `filter`, `viewer`, `details`, `screenshot`). Without it, calls target the
first viewer.

```python
second = vease.viewers.create()["id"]  # e.g. "viewer_2"
vease.in_viewer(second).style.mesh.polygons.color(mesh_id, "#ff0000")
# Linking copies the camera of the first id to the second: link before orienting
vease.viewers.sync(True, ["viewer_1", second])
vease.in_viewer(second).view.orient("zplus")  # both viewers follow
vease.in_viewer(second).screenshot("/abs/path/second.png")
```

Style calls on several ids style every id they can: check `"failed"` in the result.
`vease.data.details(model_id)["components"]` gives each mesh component's own style, to check
what a call changed.

## API

| Resource              | Methods                                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `vease.data`          | `list`, `details`, `load`, `create`, `rename`, `delete`                                                                                     |
| `vease.style`         | `image`, `mesh`, `model` trees mirroring the style routes, `colormaps`, and the helpers `attribute`, `distinct_colors`, `color_collections` |
| `vease.view`          | `reset`, `focus`, `orient`, `look_at`, `camera`, `save`, `restore`, `scene`                                                                 |
| `vease.filter`        | `shrink`, `explode`, `slice`, `clip`, `threshold`                                                                                           |
| `vease.viewer`        | `state`                                                                                                                                     |
| `vease.export`        | `screenshot`, `project`                                                                                                                     |
| `vease.horizon_stack` | `create`, `info`                                                                                                                            |
| `vease.viewers`       | `list`, `create`, `close`, `count`, `sync`                                                                                                  |

Every method calls one route under `/api/controller`. Use `help()` on any of them for its parameters
and what it returns. When Vease refuses a request, it raises `VeaseError`, with
`status_code`, `message` (the reason Vease gave) and `data`.

## Tests

```bash
pip install "./python[test]"   # from a Vease checkout
pytest python/tests
```

`python/e2e` drives a real Vease desktop app: the unpacked app `npm run build:desktop:unpacked`
makes, given in `$VEASE_FOLDER` (on Linux without a display, under `xvfb-run`), logged in with
`$GEODE_USER_EMAIL` and `$GEODE_USER_PASSWORD`. CI runs it on the app built from the commit it
tests.

```bash
VEASE_FOLDER=release/0.0.0/linux-unpacked GEODE_USER_EMAIL=... GEODE_USER_PASSWORD=... pytest python/e2e
```
