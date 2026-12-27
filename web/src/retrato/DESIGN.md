# Design notes: typewritten portrait

**Subject.** A photo written with the words of a book. **Audience.** Curious people and readers, on a phone or a computer.
**Primary job.** Choose a photo and a book, watch the sheet being typed, and read it up close.

The vernacular comes from the red portable typewriters of 1969 and their advertisements: a saturated red body, orange caps on the
ribbon spools, black keys, and a flat lilac blue behind. The rounded typeface (M PLUS Rounded 1c) belongs to that time; the sheet is
typed in Courier Prime.

## Tokens

| Name   | Hex       | Role                            |
| ------ | --------- | ------------------------------- |
| Desk   | `#A9B8EA` | the page                        |
| Ink    | `#1C1B33` | text on the desk                |
| Red    | `#D8231B` | the machine, and what is chosen |
| Orange | `#FF8A1F` | the two dials                   |
| Key    | `#1B1A1F` | keys, roller, rim of the glass  |
| Paper  | `#FBFAF3` | the sheet                       |

Each book has the colour of its cloth, in `books.ts`.

## Layout

```
| title          |      +---------+      | Words from       |
| text           |      |  sheet  |      | [ Dom Casmurro ] |
| Photos         |      |         |      | [ Brás Cubas   ] |
| [ ][ ][ ][ ]   |  o===============o    | [ Iracema    ]   |
| (my own photo) |  | (o)  status (o) |  | [ ...          ] |
|                |  | [key][key][key] |  | [ loose pages  ] |
```

On a phone, the machine comes first and the photos and books follow it.

## Principles

- **Every control is a part of the machine or a thing on the desk**: contact prints, a pile of books, dials on the spools, keys.
- The sheet comes out of the machine as it is typed, and the whole of it fits above the roller. A click finishes it at once.
- The glass shows the words. Without it, the page would be only another picture made of letters.
- Sound is off until someone asks for it.
