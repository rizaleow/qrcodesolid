# Glossary

- **Options**: the `QRCodeOptions` a caller passes. One type for components, primitives and export.
- **Stage**: one step of options → matrix → geometry → scene. `toMatrix`, `toGeometry` and `paintScene` are the stages.
- **Matrix**: the encoded modules, finders and regions (`QRMatrix`).
- **Design**: the paint-free part of the options, with defaults applied (`toGeometryDesign`).
- **Paints**: the colours of the options, with defaults applied (`toPaints`).
- **Geometry**: path data, texts, layout and warnings. A colour change does not rebuild it.
- **Scene**: geometry with paints placed. Renderers draw a scene.
- **Warning**: a scan or layout risk. `Geometry.warnings` carries layout risks (caption, frames). `devWarnings` covers colour, margin and logo risks. `createQRCode` logs both in dev builds.
