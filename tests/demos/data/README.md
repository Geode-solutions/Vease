# Data of the demos

The geology under Pukekohe, New Zealand: 32 km by 25 km, from 1500 m below the sea to the topography, in NZTM2000 meters
(EPSG:2193).

- `pukekohe.og_strm`: the structural model, with its faults, its horizons and its 7 units
- `topography.og_tsf3d`: the top of the model, and `geological_map.png`, its texture
- `faults.og_edc3d`: the traces of the faults
- `waipapa.og_tso3d`: the volume of a unit, the Waipapa Group
- `grid.og_rgd3d`: a grid on the west of the model

## What is measured, and what is not

- `depth` and `volcanic_thickness`, in meters, are computed from the model.
- `drawdown`, in meters, is a **simplified simulation**: the drop of the water level around an invented well, over 20
  years of pumping.
- `porosity` is an **order of magnitude** for each unit, lower in depth.

Do not use the last two for anything but a demo.

## License

The model is made by Geode-solutions from a model of GNS Science, under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). © GNS Science 2022:

> Jones KE, Strogen DP, Hill MP. 2022. 3D geological model of the Pukekohe area [digital data]. Lower Hutt (NZ): GNS
> Science. (GNS Science geological map; 12a). https://doi.org/10.21420/PDRP-WS09
