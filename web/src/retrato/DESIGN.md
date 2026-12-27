# Design notes: typewritten portrait

**Subject.** A photo written with the words of a book. **Audience.** Curious people and readers, on a phone or a computer.
**Primary job.** Choose a photo and a book, watch the sheet being typed, and read it up close.

The page is a writer's desk of the 1960s: a glossy red portable typewriter, a blue plaster wall, a lamp and a plant. Whatever can be
clicked is a thing of that desk.

## Materials

| Thing                      | Made of                                                                                            |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| Machine, wall and desk     | pictures made with an image model, in `public/materiais`                                           |
| Paper in front of the roll | the picture of the machine cut in two layers: the bar, the guide and the spools are over the sheet |
| Titles and buttons         | label tape with pressed letters (`../shared/tape.css`), in the typeface M PLUS Rounded 1c          |
| Books                      | cloth of the colours in `books.ts`, with titles in Old Standard TT                                 |
| Notes and the sheet        | paper, typed in Courier Prime                                                                      |
| The chosen photo           | a circle of red wax pencil                                                                         |

All positions on the machine are pixels of its picture times `--u`, so that everything keeps its place at any size.

## Layout

```
[title tape]        +-----------+         (lamp and plant, if
 (typed card)       |   sheet   |          there is room)
[photos]            |           |        [words from]
 [ ][ ]          o==|===========|==o      ( Dom Casmurro )
 [ ][ ]           (dial)  ^  (dial)       ( Brás Cubas   )
[my own photo]     status, tape keys      ( loose sheets )
```

On a phone, the whole machine stands on the desk, and the keys, the photos and the books follow it on the wood.

## Principles

- The sheet comes out of the machine as it is typed, over the roller and under the bar. A click finishes it at once.
- While it types, the keyboard is in sight and its keys move. When the sheet is ready, the view rises to it. Nothing else moves on its
  own, and nothing at all with `prefers-reduced-motion`.
- The glass shows the words. Without it, the page would be only another picture made of letters.
- Sound is off until someone asks for it.
