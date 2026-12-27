# Design notes: animals that interlock

**Subject.** Shapes that cover a floor without a gap. **Audience.** Curious people, on a phone or a computer. **Primary job.** Choose
an animal and see it become a floor.

The vernacular comes from marquetry: Brazilian timbers cut into pieces, and the green plastic template with holes that Brazilian
students use to draw shapes, called a _gabarito_. The typeface is also called Gabarito, and was drawn in Brazil.

## Tokens

| Name    | Hex       | Role                                             |
| ------- | --------- | ------------------------------------------------ |
| Plastic | `#065833` | the template and every panel, at 86%             |
| Deep    | `#04351F` | slots and round buttons in the plastic           |
| Rim     | `#6DFFA6` | light caught by the edge of the plastic          |
| Ink     | `#E9FFF5` | text on the plastic                              |
| Pencil  | `#FFFAF0` | the line around the chosen animal, status, focus |

The woods are in `floor/wood.ts`: ivorywood, purpleheart, satinwood, brazilwood, imbuia, rosewood, jatobá and peroba.

## Layout

```
+---------------+                     ( silhouette ---o fit )
| title         |                                  ( English )
| status        |
| one | two     |        the floor fills the window
| draw  upload  |
+---------------+
|1''''2''''3''''4''''5''''6''''7''''8''''9''''10'''11'''12''''|
|   (cat)   (hen)   (pig)   (goat)   (rabbit)   (duck)        |
```

## Principles

- **The floor is the page.** It fills the window, and any piece can be pulled out by hand, which leaves its hole.
- **The template is the menu.** Its holes show the floor below, so the choice and the result are the same material.
- The plastic is old and real: it has scratches, its edges gather the light, and they leave a shadow on the floor inside each hole.
- The slider explains the idea without words: at one end the bare silhouettes with gaps, at the other the pieces that fit.
- The pencil goes around the hole of the chosen animal. Pieces fall in a wave from the middle. Nothing else moves on its own, and
  nothing at all with `prefers-reduced-motion`.
- The wood is computed as a solid: the lines on the top and on the sides of a piece belong to the same tree.
