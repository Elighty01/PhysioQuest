# Third-party material

## Anatomy

### Body, heart, lungs, brain and digestive organs

Adapted from **BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution 4.0 International**.

- Database and licence: <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html>,
  <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html>.
  (The licence page was updated on 27 February 2025. Copies made before that carry the earlier licence,
  CC Attribution-Share Alike 2.1 Japan.)
- Mitsuhashi N, Fujieda K, Tamura T, Kawamoto S, Takagi T, Okubo K. BodyParts3D: 3D structure database for anatomical
  concepts. *Nucleic Acids Research* 2009;37:D782–D785. <https://doi.org/10.1093/nar/gkn613>
- The meshes were taken from release 3.0 (copy kept by Kevin Mattheus Moerman,
  <https://github.com/Kevin-Mattheus-Moerman/BodyParts3D>) and release 4.0 (simplified copy in
  <https://github.com/ashemag/human-atlas>, MIT for its code).

Changes: release 4.0 vessels were bent to fit the bones and trunks of release 3.0; pieces were simplified, joined, cut
open, coloured, shaded and given fibre directions; the figure was smoothed. One label was corrected: the fold called
"accessory short gyrus" is the inferior frontal gyrus. Added by hand, following standard descriptions, and approximate:
the nerves of the trunk and limbs, the spinal cord and its roots, the thyroid and parathyroid glands, the cricoid
cartilage, the arteries and veins of the neck and face, the smell pathway, the heart's conduction system, the ridges
inside the heart, the fatty tags of the colon, and the finest surface vessels.

The same source supplied the outer ear and the eye muscles in the ear and eye models.

### Kidney, eye and uterus

Adapted from the **HuBMAP CCF 3D Reference Object Library (Human Reference Atlas)** by Kristen Browne, Heidi Schlehlein,
Bruce W. Herr II, Ellen Quardokus, Andreas Bueckle and Katy Börner, built from the Visible Human Project of the U.S.
National Library of Medicine. Licence: [CC Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
Source: <https://humanatlas.io/3d-reference-library>

Changes: parts were joined, simplified, cut open, recoloured and shaded. The vessels on the cut kidney, the filters, the
vessels of the retina and the vessels of the uterus were added and are approximate.

### Everything else

The cell, membrane, synapse, neuron, muscle, sarcomere, artery, air sacs, villi, nephron, skin, egg and sperm, pituitary
and the inner ear were modelled for PhysioQuest from standard descriptions. They are teaching models: sizes inside them
are not to scale. The pictures in `art/` were modelled and rendered in Blender for PhysioQuest as well.

The makers of the atlases named above have not endorsed this app. If you share or change the models, keep these credits.

## Software

| Library | Licence | File |
| --- | --- | --- |
| three.js r170 | MIT | `vendor/three/` |
| meshoptimizer decoder | MIT | `vendor/meshopt_decoder.module.js` (`meshoptimizer-LICENSE.txt`) |
| PeerJS | MIT | `vendor/peerjs.min.js` (`peerjs-LICENSE.txt`) |
| [Opus](https://opus-codec.org) 1.5.2, the voice codec for calls through the class server, © Xiph.Org, Skype Limited and others | BSD 3-clause | `vendor/voice/` (`LICENSE.txt`) |
| fflate | MIT | `vendor/fflate.module.js` (`fflate-LICENSE.txt`) |
| pdf.js 4.10 (Mozilla), unchanged | Apache-2.0 | `vendor/pdfjs/` (`LICENSE.txt`); loaded only when somebody shows a PDF |

## Typefaces

Gabarito, and Atkinson Hyperlegible Next and Mono (Braille Institute of America). SIL Open Font License 1.1.
