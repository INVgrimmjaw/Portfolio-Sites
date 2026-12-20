# Credits

## The car

**"Car Concept"** by Eric Chadwick, Darmstadt Graphics Group (2024), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It is based on a CC0 model
by Unity Fan. Source: the Khronos glTF Sample Assets,
<https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept>.

Files: `public/models/car-concept/`, the KTX2 + Draco version, unchanged on disk.

Changes made when the page loads it (`public/js/three/garage.js`):

- The Khronos and 3D Commerce logos are not shown. Their texture is removed from the
  badges, rims, mirrors and other parts that glowed with it, and the licence plate is
  replaced with a plain plate reading "A·ANAND".
- The glass is drawn as tinted, see-through glass instead of using transmission.
- Four extra paint colours are added: Racing Yellow, Papaya Orange, Electric Blue and
  Acid Green. They are copies of the model's own Carmine Candy paint with a new colour.
- The two parked cars use darker copies of the materials.
- The wheels spin, the front wheels steer and the doors open.

The logo texture file (`Khronos_C.ktx2`) is still in the folder because the model file
refers to it, but it is never drawn. The Khronos and 3D Commerce logos are trademarks
of The Khronos Group Inc.

The page credits the car in its footer as well.

## Code

- **three.js** 0.187, MIT licence, © 2010–2026 three.js authors.
  `public/vendor/three/LICENSE`. This includes the GLTF, Draco and KTX2 loaders, the
  Reflector, the Draco decoder (Apache 2.0, © Google) and the Basis Universal
  transcoder (Apache 2.0, © Binomial LLC).
- **Lenis** 1.3.31, MIT licence, © darkroom.engineering. `public/vendor/lenis/LICENSE`.

## Fonts

- **Inter**, SIL Open Font License 1.1, © The Inter Project Authors.
  `public/fonts/LICENSE-Inter.txt`.
- **JetBrains Mono**, SIL Open Font License 1.1, © The JetBrains Mono Project Authors.
  `public/fonts/LICENSE-JetBrainsMono.txt`.
