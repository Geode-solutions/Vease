# vease_scripting

Drive the [Vease](https://github.com/Geode-solutions/Vease) app from Python: load data, style it,
move the camera, apply filters and export screenshots or projects.

```bash
pip install ./python
```

## Start Vease or connect to a running one

```python
from vease_scripting import VeaseScripting

# Starts the Vease executable found on PATH, and closes it at the end of the block
with VeaseScripting() as vease:
    ...

# Or from its install folder (vease.exe, vease or vease_linux.AppImage)
with VeaseScripting(folder="/opt/vease") as vease:
    ...

# Or connect to a Vease already running: close() leaves it open
vease = VeaseScripting(url="http://127.0.0.1:3000")
```

A started Vease logs to a temporary file: `vease.process.log_path`.
`vease.mcp_url` is its MCP endpoint, for agents that drive Vease through tools.

## Keep one Vease open across scripts

```bash
python -m vease_scripting start [--folder /opt/vease]   # or: vease-scripting start
python -m vease_scripting status                        # exit code 1 when none runs
python -m vease_scripting stop
```

Each command prints JSON: `state`, and while Vease runs its `url`, `mcp_url`, `pid` and
`log_path`. `start` records them in `~/.vease/session.json` (or `$VEASE_SESSION_FILE`), and
`VeaseScripting()` without arguments then attaches to that Vease instead of starting one; its
`close()` leaves it open. `VeaseScripting(attach=False)` always starts a new Vease.

## Example

```python
with VeaseScripting() as vease:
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
collections = [c["geode_id"] for c in components if "items" in c]
legend = vease.style.color_collections(model_id, collections)
vease.style.color_collections(model_id, [faults_id], color="#d74242")

# An oblique snapshot: fit everything, turn and raise the camera, then save the view
vease.view.reset()
vease.view.camera(azimuth=30, elevation=30)
vease.export.screenshot("/abs/path/view.png")
```

Style calls on several ids style every id they can: check `"failed"` in the result.
`vease.data.details(model_id)["components"]` gives each mesh component's own style, to check
what a call changed.

## API

| Resource              | Methods                                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `vease.data`          | `list`, `details`, `load`, `create`, `rename`, `delete`                                                                                     |
| `vease.style`         | `image`, `mesh`, `model` trees mirroring the style routes, `colormaps`, and the helpers `attribute`, `distinct_colors`, `color_collections` |
| `vease.view`          | `reset`, `focus`, `orient`, `camera`, `save`, `restore`, `scene`                                                                            |
| `vease.filter`        | `shrink`, `explode`, `slice`, `clip`, `threshold`                                                                                           |
| `vease.viewer`        | `state`                                                                                                                                     |
| `vease.export`        | `screenshot`, `project`                                                                                                                     |
| `vease.horizon_stack` | `create`, `info`                                                                                                                            |

Every method calls one route under `/api/controller`. Use `help()` on any of them for its parameters
and what it returns. When Vease refuses a request, it raises `VeaseError`, with
`status_code`, `message` (the reason Vease gave) and `data`.

## Tests

```bash
pip install "./python[test]"
pytest python/tests
```
